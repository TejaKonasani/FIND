import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('⚠️ Supabase credentials not set. Set SUPABASE_URL and SUPABASE_SERVICE_KEY env vars.');
}

export const supabase = createClient(supabaseUrl, supabaseKey);
