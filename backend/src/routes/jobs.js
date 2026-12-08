import express from 'express';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';

const router = express.Router();
const jobAnalysisCache = new Map();

// Get all jobs for user with filters
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;

    // Immediately remove non-watchlisted jobs older than 3 days to keep DB lean
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from('jobs')
      .delete()
      .eq('user_id', userId)
      .eq('is_watchlisted', false)
      .lt('created_at', threeDaysAgo);

    const {
      filter = 'all',
      search = '',
      role = '',
      location = '',
      locations = '',
      mode = '',
      modes = '',
      jobType = '',
      jobTypes = '',
      minScore = '',
      postedWithin = '',
      hasSalary = '',
      sortBy = 'deadline_match',
      page = 1,
      limit = 50
    } = req.query;

    let query = supabase
      .from('jobs')
      .select('*', { count: 'exact' })
      .eq('user_id', userId);

    if (sortBy === 'match_score') {
      query = query
        .order('match_score', { ascending: false })
        .order('created_at', { ascending: false });
    } else if (sortBy === 'newest') {
      query = query.order('created_at', { ascending: false });
    } else {
      query = query
        .order('closing_date', { ascending: true, nullsFirst: false })
        .order('match_score', { ascending: false })
        .order('created_at', { ascending: false });
    }

    // Apply tab filters
    if (filter === 'new') {
      query = query.eq('is_new', true);
    } else if (filter === 'watchlist') {
      query = query.eq('is_watchlisted', true);
    }

    if (role) {
      query = query.ilike('job_title', `%${role}%`);
    }

    // Multi-select or single location filter
    const locList = locations ? locations.split(',').map(s => s.trim()).filter(Boolean) : (location ? [location] : []);
    if (locList.length > 0) {
      const orClauses = locList.map(l => `location.ilike.%${l}%`).join(',');
      query = query.or(orClauses);
    }

    // Multi-select or single mode filter
    const modeList = modes ? modes.split(',').map(s => s.trim()).filter(Boolean) : (mode ? [mode] : []);
    if (modeList.length > 0) {
      query = query.in('mode', modeList);
    }

    // Multi-select or single jobType filter
    const typeList = jobTypes ? jobTypes.split(',').map(s => s.trim()).filter(Boolean) : (jobType ? [jobType] : []);
    if (typeList.length > 0) {
      query = query.in('job_type', typeList);
    }

    if (minScore) {
      query = query.gte('match_score', Number(minScore));
    }

    if (postedWithin) {
      const since = new Date(Date.now() - Number(postedWithin) * 24 * 60 * 60 * 1000).toISOString();
      query = query.gte('created_at', since);
    }

    if (hasSalary === 'true') {
      query = query.not('salary', 'is', null).neq('salary', '');
    }

    if (search) {
      query = query.or(`job_title.ilike.%${search}%,company_name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    // Pagination
    const start = (page - 1) * limit;
    const end = start + Number(limit) - 1;
    query = query.range(start, end);

    const { data, error, count } = await query;

    if (error) return res.status(500).json({ error: error.message });

    res.json({ jobs: data || [], total: count || 0, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single job
router.get('/:id', async (req, res) => {
  try {
    const userId = req.userId;

    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', userId)
      .single();

    if (error) return res.status(404).json({ error: 'Job not found' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI-structured breakdown of a single job posting
router.post('/:id/analyze', async (req, res) => {
  try {
    const userId = req.userId;
    const jobId = req.params.id;

    if (jobAnalysisCache.has(jobId)) {
      return res.json({ analysis: jobAnalysisCache.get(jobId), cached: true });
    }

    const [{ data: job, error }, { data: profile }] = await Promise.all([
      supabase.from('jobs').select('*').eq('id', jobId).eq('user_id', userId).single(),
      supabase.from('profiles').select('api_keys').eq('id', userId).single()
    ]);

    if (error || !job) return res.status(404).json({ error: 'Job not found' });

    const keys = profile?.api_keys || {};
    aiService.setKeys(keys.gemini || process.env.GEMINI_API_KEY, keys.groq || process.env.GROQ_API_KEY);

    const analysis = await aiService.analyzeJob(job);
    if (analysis && typeof analysis === 'object') {
      jobAnalysisCache.set(jobId, analysis);
    }

    res.json({ analysis: analysis && typeof analysis === 'object' ? analysis : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle watchlist
router.post('/:id/watchlist', async (req, res) => {
  try {
    const userId = req.userId;

    const { data: job } = await supabase
      .from('jobs')
      .select('is_watchlisted')
      .eq('id', req.params.id)
      .eq('user_id', userId)
      .single();

    if (!job) return res.status(404).json({ error: 'Job not found' });

    const newStatus = !job.is_watchlisted;
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        is_watchlisted: newStatus,
        watched_at: newStatus ? new Date().toISOString() : null
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true, isWatchlisted: newStatus, job: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark job as seen (no longer new)
router.post('/:id/seen', async (req, res) => {
  try {
    const userId = req.userId;

    const { error } = await supabase
      .from('jobs')
      .update({ is_new: false })
      .eq('id', req.params.id)
      .eq('user_id', userId);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete old jobs (older than 3 days, not in watchlist)
router.delete('/cleanup', async (req, res) => {
  try {
    const userId = req.userId;

    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

    const { count, error } = await supabase
      .from('jobs')
      .delete()
      .eq('user_id', userId)
      .eq('is_watchlisted', false)
      .lt('created_at', threeDaysAgo);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true, deleted: count || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get watchlist stats
router.get('/watchlist/stats', async (req, res) => {
  try {
    const userId = req.userId;

    const { data } = await supabase
      .from('jobs')
      .select('created_at, company_name, job_title')
      .eq('user_id', userId)
      .eq('is_watchlisted', true)
      .order('watched_at', { ascending: false });

    // Group by month
    const byMonth = {};
    (data || []).forEach(job => {
      const month = new Date(job.created_at).toLocaleString('en-US', { month: 'long', year: 'numeric' });
      if (!byMonth[month]) byMonth[month] = [];
      byMonth[month].push(job);
    });

    res.json({ total: (data || []).length, byMonth });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
