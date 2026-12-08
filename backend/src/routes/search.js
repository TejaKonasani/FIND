import express from 'express';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';
import { jobSearchEngine } from '../services/jobSearch.js';

const router = express.Router();

// Main search endpoint - triggers AI-powered job search
router.post('/jobs', async (req, res) => {
  try {
    const userId = req.userId;

    const { roles, location, filters = {} } = req.body;

    if (!roles || !Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({ error: 'At least one role is required' });
    }

    // Get user profile, parsed resume, and preferences
    const [{ data: profile }, { data: prefs }] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, course_name, department_name, college_name, graduation_year, graduation_status, cgpa, experience_level, skills, certifications, projects, soft_skills, languages, resume_parsed, ai_preferences, api_keys')
        .eq('id', userId)
        .single(),
      supabase
        .from('search_preferences')
        .select('*')
        .eq('user_id', userId)
        .single()
    ]);

    if (!profile) {
      return res.status(400).json({ error: 'Profile not found. Please complete your profile first.' });
    }

    const keys = profile.api_keys || {};
    const geminiKey = keys.gemini || process.env.GEMINI_API_KEY;
    const groqKey = keys.groq || process.env.GROQ_API_KEY;
    if (!geminiKey && !groqKey) {
      return res.status(500).json({ 
        error: 'Server AI API keys are not configured.' 
      });
    }

    // Set API keys on AI service
    aiService.setKeys(geminiKey, groqKey);

    // Collect all jobs across selected roles
    const allJobs = [];
    const effectiveLocation = location || prefs?.preferred_locations?.[0] || 'India';
    const searchPromises = roles.map(async (role) => {
      const results = await jobSearchEngine.unifiedSearch(role, effectiveLocation, filters);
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
      profile,
      profile.resume_parsed || {},
      prefs || {}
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

    const finalJobs = [...rankedJobs, ...remainingJobs].sort((a, b) => {
      if (a.closing_date && b.closing_date) {
        const diff = new Date(a.closing_date) - new Date(b.closing_date);
        if (diff !== 0) return diff;
      } else if (a.closing_date) return -1;
      else if (b.closing_date) return 1;
      return (b.match_score || 0) - (a.match_score || 0);
    });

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
    const userId = req.userId;

    const [{ data: profile }, { data: prefs }] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, course_name, department_name, college_name, graduation_year, graduation_status, cgpa, experience_level, skills, certifications, projects, soft_skills, languages, resume_parsed, api_keys')
        .eq('id', userId)
        .single(),
      supabase
        .from('search_preferences')
        .select('*')
        .eq('user_id', userId)
        .single()
    ]);

    if (!profile) {
      return res.status(400).json({ error: 'Profile not found' });
    }

    const keys = profile.api_keys || {};
    const geminiKey = keys.gemini || process.env.GEMINI_API_KEY;
    const groqKey = keys.groq || process.env.GROQ_API_KEY;
    if (!geminiKey && !groqKey) {
      return res.status(500).json({ error: 'Server AI API keys are not configured.' });
    }

    aiService.setKeys(geminiKey, groqKey);

    const roles = await aiService.suggestRoles(
      profile.resume_parsed || {},
      profile,
      prefs || {}
    );

    res.json({ roles: Array.isArray(roles) ? roles : [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save search preferences
router.post('/preferences', async (req, res) => {
  try {
    const userId = req.userId;

    const { min_salary, max_salary, preferred_locations, preferred_roles, 
            exclude_keywords, job_types, modes, preferred_industries, joining_availability, custom_instructions } = req.body;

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
        preferred_industries: preferred_industries || [],
        joining_availability: joining_availability || 'Immediate',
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
    const userId = req.userId;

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
