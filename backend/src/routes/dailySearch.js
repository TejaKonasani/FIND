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

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('course_name, department_name, resume_parsed, ai_preferences, api_keys, preferred_roles, preferred_locations')
      .eq('id', userId)
      .single();

    if (!profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Set API keys
    const keys = profile.api_keys || {};
    aiService.setKeys(keys.gemini, keys.groq);

    if (!keys.gemini && !keys.groq) {
      console.log('[Daily Search] No API keys found, skipping');
      return res.json({ skipped: true, reason: 'No API keys' });
    }

    // Determine roles to search
    let roles = profile.preferred_roles || [];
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

    const location = (profile.preferred_locations && profile.preferred_locations[0]) || 'India';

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

    // Deduplicate by URL against existing jobs
    const { data: existing } = await supabase
      .from('jobs')
      .select('apply_url');
    const existingUrls = new Set((existing || []).map(j => j.apply_url));

    const newJobs = allJobs.filter(j => !existingUrls.has(j.apply_url));

    if (newJobs.length === 0) {
      return res.json({ jobs: 0, message: 'No new jobs (all already saved)' });
    }

    // Save new jobs
    const jobsToInsert = newJobs.slice(0, 30).map(job => ({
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
      match_score: 60,
      match_reason: 'Found via daily search',
      is_new: true,
      expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    }));

    const { error } = await supabase.from('jobs').insert(jobsToInsert);
    if (error) console.error('Insert error:', error.message);

    // Create notification
    await supabase.from('notifications').insert({
      user_id: userId,
      title: `🎉 ${newJobs.length} New Opportunities Found!`,
      message: `FIND discovered ${newJobs.length} new jobs/internships matching your profile. Check the dashboard to explore them!`,
      is_read: false
    });

    // Cleanup old non-watchlisted jobs (older than 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from('jobs')
      .delete()
      .eq('user_id', userId)
      .eq('is_watchlisted', false)
      .lt('created_at', sevenDaysAgo);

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
