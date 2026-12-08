import { supabase } from '../services/supabase.js';

/**
 * Verifies the Supabase JWT from Authorization: Bearer <token>
 * and attaches req.userId.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: missing access token' });
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Unauthorized: invalid or expired session' });
    }

    req.userId = data.user.id;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Unauthorized' });
  }
}
