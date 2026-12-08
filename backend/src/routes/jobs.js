import express from 'express';
import { supabase } from '../services/supabase.js';

const router = express.Router();

// Get all jobs for user with filters
router.get('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { 
      filter = 'all', 
      search = '', 
      role = '', 
      location = '',
      mode = '',
      jobType = '',
      page = 1,
      limit = 20
    } = req.query;

    let query = supabase
      .from('jobs')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    // Apply filters
    if (filter === 'new') {
      query = query.eq('is_new', true);
    } else if (filter === 'watchlist') {
      query = query.eq('is_watchlisted', true);
    }

    if (role) {
      query = query.ilike('job_title', `%${role}%`);
    }
    if (location) {
      query = query.ilike('location', `%${location}%`);
    }
    if (mode) {
      query = query.eq('mode', mode);
    }
    if (jobType) {
      query = query.eq('job_type', jobType);
    }
    if (search) {
      query = query.or(`job_title.ilike.%${search}%,company_name.ilike.%${search}%`);
    }

    // Pagination
    const start = (page - 1) * limit;
    const end = start + limit - 1;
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
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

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

// Toggle watchlist
router.post('/:id/watchlist', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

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
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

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

// Delete old jobs (older than 7 days, not in watchlist)
router.delete('/cleanup', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { count, error } = await supabase
      .from('jobs')
      .delete()
      .eq('user_id', userId)
      .eq('is_watchlisted', false)
      .lt('created_at', sevenDaysAgo);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true, deleted: count || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get watchlist stats
router.get('/watchlist/stats', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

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
