import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import profileRoutes from './routes/profiles.js';
import jobRoutes from './routes/jobs.js';
import searchRoutes from './routes/search.js';
import chatRoutes from './routes/chat.js';
import notificationRoutes from './routes/notifications.js';
import dailySearchRoutes from './routes/dailySearch.js';
import { supabase } from './services/supabase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later' }
});
app.use('/api/', limiter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'FIND Backend', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/profiles', profileRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/daily-search', dailySearchRoutes);

// Verify Supabase connection on startup
async function verifySupabase() {
  try {
    const { data, error } = await supabase.from('profiles').select('count', { count: 'exact', head: true });
    if (error) throw error;
    console.log('✅ Supabase connected successfully');
  } catch (err) {
    console.error('⚠️ Supabase connection issue:', err.message);
  }
}

app.listen(PORT, () => {
  console.log(`🚀 FIND Backend running on port ${PORT}`);
  verifySupabase();
});

export default app;
