import express from 'express';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';
import { jobSearchEngine } from '../services/jobSearch.js';

const router = express.Router();

// Main search endpoint - triggers AI-powered job search
router.post('/jobs', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { roles, location, filters = {} } = req.body;

    if (!roles || !Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({ error: 'At least one role is required' });
    }

    // Get user profile and parsed resume
    const { data: profile } = await supabase
      .from('profiles')
      .select('course_name, department_name, college_name, cgpa, resume_parsed, ai_preferences')
      .eq('id', userId)
      .single();

    if (!profile) {
      return res.status(400).json({ error: 'Profile not found. Please complete your profile first.' });
    }

    // Get API keys
    const { data: profileFull } = await supabase
      .from('profiles')
      .select('api_keys')
      .eq('id', userId)
      .single();

    const keys = profileFull?.api_keys || {};
    if (!keys.gemini && !keys.groq) {
      return res.status(400).json({ 
        error: 'Please add at least one AI API key (Gemini or Groq) before searching.' 
      });
    }

    // Set API keys on AI service
    aiService.setKeys(keys.gemini, keys.groq);

    // Collect all jobs across selected roles
    const allJobs = [];
    const searchPromises = roles.map(async (role) => {
      const results = await jobSearchEngine.unifiedSearch(role, location || 'India', filters);
      return results.map(j => ({ ...j, role_searched: role }));
    });

    const results = await Promise.allSettled(searchPromises);
    results.forEach(r => {
      if (r.status === 'fulfilled') {
        allJobs.push(...r.value);
      }
    });

    if (allJobs.length === 0) {
      return res.json({ jobs: [], message: 'No jobs found. Try different roles or location.' });
    }

    // Rank jobs with AI (only top 25 to save tokens)
    const topJobs = allJobs.slice(0, 25);
    const rankings = await aiService.rankJobs(
      topJobs, 
      { full_name: profile.course_name, course_name: profile.course_name, department_name: profile.department_name, cgpa: profile.cgpa },
      profile.resume_parsed || {}
    );

    // Merge rankings with jobs
    const rankedJobs = topJobs.map((job, i) => {
      const rank = Array.isArray(rankings) ? rankings[i] : null;
      return {
        ...job,
        match_score: rank?.match_score || 50,
        match_reason: rank?.match_reason || 'Auto-scored'
      };
    });

    // Add lower-ranked jobs without AI scoring
    const remainingJobs = allJobs.slice(25).map(j => ({
      ...j,
      match_score: 40,
      match_reason: 'Found via search'
    }));

    const finalJobs = [...rankedJobs, ...remainingJobs];

    // Save to database
    const jobsToInsert = finalJobs.map(job => ({
      user_id: userId,
      job_title: job.job_title,
      company_name: job.company_name,
      location: job.location,
      mode: job.mode,
      job_type: job.job_type,
      salary: job.salary,
      posted_date: job.posted_date,
      closing_date: job.closing_date,
      apply_url: job.apply_url,
      source: job.source,
      description: job.description,
      requirements: job.requirements,
      tags: job.tags || [],
      match_score: job.match_score,
      match_reason: job.match_reason,
      is_new: true,
      expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    }));

    // Insert in batches
    const batchSize = 50;
    for (let i = 0; i < jobsToInsert.length; i += batchSize) {
      const batch = jobsToInsert.slice(i, i + batchSize);
      const { error } = await supabase.from('jobs').insert(batch);
      if (error) console.error('Batch insert error:', error.message);
    }

    // Log search
    await supabase.from('search_logs').insert({
      user_id: userId,
      query: roles.join(', '),
      filters,
      results_count: finalJobs.length,
      api_provider: aiService.activeProvider,
      tokens_used: aiService.getUsageStats()[aiService.activeProvider]
    });

    res.json({ 
      jobs: finalJobs, 
      total: finalJobs.length,
      provider: aiService.activeProvider,
      usage: aiService.getUsageStats()
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get role suggestions based on profile
router.get('/suggestions/roles', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { data: profile } = await supabase
      .from('profiles')
      .select('course_name, department_name, college_name, cgpa, resume_parsed, api_keys')
      .eq('id', userId)
      .single();

    if (!profile) {
      return res.status(400).json({ error: 'Profile not found' });
    }

    const keys = profile.api_keys || {};
    if (!keys.gemini && !keys.groq) {
      return res.status(400).json({ error: 'Please add an AI API key first' });
    }

    aiService.setKeys(keys.gemini, keys.groq);

    const roles = await aiService.suggestRoles(
      profile.resume_parsed || {},
      { full_name: 'User', course_name: profile.course_name, department_name: profile.department_name, cgpa: profile.cgpa }
    );

    res.json({ roles: Array.isArray(roles) ? roles : [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save search preferences
router.post('/preferences', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { min_salary, max_salary, preferred_locations, preferred_roles, 
            exclude_keywords, job_types, modes, custom_instructions } = req.body;

    const { error } = await supabase
      .from('search_preferences')
      .upsert({
        user_id: userId,
        min_salary,
        max_salary,
        preferred_locations: preferred_locations || [],
        preferred_roles: preferred_roles || [],
        exclude_keywords: exclude_keywords || [],
        job_types: job_types || [],
        modes: modes || [],
        custom_instructions,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get search preferences
router.get('/preferences', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { data } = await supabase
      .from('search_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();

    res.json(data || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
