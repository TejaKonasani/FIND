import express from 'express';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';
import { jobSearchEngine } from '../services/jobSearch.js';

const router = express.Router();

// Daily automated search endpoint (called by GitHub Actions cron)
router.post('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    const cronSecret = req.headers['x-cron-secret'];

    // Verify cron secret if set
    if (process.env.CRON_SECRET && cronSecret !== process.env.CRON_SECRET) {
      return res.status(401).json({ error: 'Invalid cron secret' });
    }

    if (!userId) {
      return res.status(400).json({ error: 'User ID required' });
    }

    console.log(`[Daily Search] Running for user ${userId} at ${new Date().toISOString()}`);

    // Get user profile & preferences
    const [{ data: profile }, { data: prefs }] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, course_name, department_name, college_name, graduation_year, graduation_status, cgpa, experience_level, skills, certifications, projects, resume_parsed, ai_preferences, api_keys')
        .eq('id', userId)
        .single(),
      supabase
        .from('search_preferences')
        .select('*')
        .eq('user_id', userId)
        .single()
    ]);

    if (!profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Set API keys (user keys or server-side env keys)
    const keys = profile.api_keys || {};
    const geminiKey = keys.gemini || process.env.GEMINI_API_KEY;
    const groqKey = keys.groq || process.env.GROQ_API_KEY;
    aiService.setKeys(geminiKey, groqKey);

    if (!geminiKey && !groqKey) {
      console.log('[Daily Search] No API keys found, skipping');
      return res.json({ skipped: true, reason: 'No API keys' });
    }

    // Determine roles to search
    let roles = prefs?.preferred_roles || [];
    if (roles.length === 0 && profile.resume_parsed?.suggestedRoles) {
      roles = profile.resume_parsed.suggestedRoles.slice(0, 5);
    }
    if (roles.length === 0) {
      roles = [
        `${profile.department_name || 'Software'} Developer`,
        'Frontend Developer',
        'Backend Developer',
        'Data Analyst',
        'Full Stack Developer'
      ];
    }

    const location = (prefs?.preferred_locations && prefs.preferred_locations[0]) || 'India';

    // Run search
    const allJobs = [];
    for (const role of roles.slice(0, 5)) {
      try {
        const results = await jobSearchEngine.unifiedSearch(role, location, {});
        allJobs.push(...results.map(j => ({ ...j, role_searched: role })));
      } catch (err) {
        console.error(`Search failed for role ${role}:`, err.message);
      }
    }

    if (allJobs.length === 0) {
      return res.json({ jobs: 0, message: 'No new jobs found' });
    }

    // Deduplicate by URL against existing jobs for this user
    const { data: existing } = await supabase
      .from('jobs')
      .select('apply_url')
      .eq('user_id', userId);
    const existingUrls = new Set((existing || []).map(j => j.apply_url));

    const newJobs = allJobs.filter(j => !existingUrls.has(j.apply_url));

    if (newJobs.length === 0) {
      return res.json({ jobs: 0, message: 'No new jobs (all already saved)' });
    }

    // Rank top 20 new jobs with AI using latest user profile & preferences
    const candidates = newJobs.slice(0, 20);
    const rankings = await aiService.rankJobs(candidates, profile, profile.resume_parsed || {}, prefs || {});

    const jobsToInsert = candidates.map((job, idx) => {
      const rank = Array.isArray(rankings) ? rankings[idx] : null;
      return {
        user_id: userId,
        job_title: job.job_title,
        company_name: job.company_name,
        location: job.location,
        mode: job.mode,
        job_type: job.job_type,
        salary: job.salary,
        posted_date: job.posted_date,
        apply_url: job.apply_url,
        source: job.source,
        description: job.description,
        requirements: job.requirements,
        tags: job.tags || [],
        match_score: rank?.match_score || 60,
        match_reason: rank?.match_reason || 'Matched via daily search',
        is_new: true,
        expires_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
      };
    });

    const { error } = await supabase.from('jobs').insert(jobsToInsert);
    if (error) console.error('Insert error:', error.message);

    // Create notification
    await supabase.from('notifications').insert({
      user_id: userId,
      title: `🎉 ${newJobs.length} New Opportunities Found!`,
      message: `FIND discovered ${newJobs.length} new jobs/internships matching your profile. Check the dashboard to explore them!`,
      is_read: false
    });

    // Cleanup old non-watchlisted jobs (older than 3 days)
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from('jobs')
      .delete()
      .eq('user_id', userId)
      .eq('is_watchlisted', false)
      .lt('created_at', threeDaysAgo);

    console.log(`[Daily Search] Completed. Found ${newJobs.length} new jobs.`);

    res.json({
      success: true,
      newJobs: newJobs.length,
      total: allJobs.length,
      roles: roles,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('[Daily Search] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
