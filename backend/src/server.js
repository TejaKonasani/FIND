import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import profileRoutes from './routes/profiles.js';
import jobRoutes from './routes/jobs.js';
import searchRoutes from './routes/search.js';
import chatRoutes from './routes/chat.js';
import notificationRoutes from './routes/notifications.js';
import dailySearchRoutes from './routes/dailySearch.js';
import { supabase } from './services/supabase.js';
import { requireAuth } from './middleware/auth.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:3001'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: { error: 'Too many requests, please try again later' }
});
app.use('/api/', limiter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'FIND Backend', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/profiles', requireAuth, profileRoutes);
app.use('/api/jobs', requireAuth, jobRoutes);
app.use('/api/search', requireAuth, searchRoutes);
app.use('/api/chat', requireAuth, chatRoutes);
app.use('/api/notifications', requireAuth, notificationRoutes);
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
