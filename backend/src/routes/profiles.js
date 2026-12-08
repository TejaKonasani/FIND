import express from 'express';
import multer from 'multer';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Get user profile
router.get('/me', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) return res.status(404).json({ error: 'Profile not found' });
    
    // Don't send API keys back
    const { api_keys, ...profile } = data;
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update profile
router.put('/me', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { api_keys, ...updateData } = req.body;
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', userId)
      .select()
      .single();

    if (error) return res.status(500).json({ error: err.message });
    
    const { api_keys: _, ...profile } = data;
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload and parse resume
router.post('/resume', upload.single('resume'), async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    let text = '';
    const fileName = req.file.originalname.toLowerCase();

    if (fileName.endsWith('.pdf')) {
      const pdfData = await pdf(req.file.buffer);
      text = pdfData.text;
    } else if (fileName.endsWith('.docx')) {
      const result = await mammoth.extractRawText({ buffer: req.file.buffer });
      text = result.value;
    } else if (fileName.endsWith('.txt')) {
      text = req.file.buffer.toString('utf-8');
    } else {
      return res.status(400).json({ error: 'Unsupported file format. Use PDF, DOCX, or TXT.' });
    }

    if (text.trim().length < 50) {
      return res.status(400).json({ error: 'Could not extract enough text from the resume' });
    }

    // Get user context for better parsing
    const { data: profile } = await supabase
      .from('profiles')
      .select('course_name, department_name, college_name, cgpa')
      .eq('id', userId)
      .single();

    // Parse resume with AI
    const parsed = await aiService.parseResume(text, profile || {});

    // Save to profile
    const { data, error } = await supabase
      .from('profiles')
      .update({
        resume_text: text,
        resume_parsed: parsed,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });

    res.json({ 
      success: true, 
      parsed,
      textLength: text.length 
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update API keys
router.post('/api-keys', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { gemini_key, groq_key } = req.body;
    if (!gemini_key && !groq_key) {
      return res.status(400).json({ error: 'At least one API key is required' });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('api_keys')
      .eq('id', userId)
      .single();

    const currentKeys = profile?.api_keys || {};
    const newKeys = {
      ...currentKeys,
      ...(gemini_key && { gemini: gemini_key }),
      ...(groq_key && { groq: groq_key })
    };

    const { error } = await supabase
      .from('profiles')
      .update({ api_keys: newKeys, updated_at: new Date().toISOString() })
      .eq('id', userId);

    if (error) return res.status(500).json({ error: error.message });

    // Update AI service with new keys
    aiService.setKeys(newKeys.gemini, newKeys.groq);

    res.json({ success: true, providers: Object.keys(newKeys) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get API key status
router.get('/api-keys/status', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { data } = await supabase
      .from('profiles')
      .select('api_keys')
      .eq('id', userId)
      .single();

    const keys = data?.api_keys || {};
    res.json({
      gemini: !!keys.gemini,
      groq: !!keys.groq,
      activeProvider: aiService.activeProvider,
      usage: aiService.getUsageStats()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
