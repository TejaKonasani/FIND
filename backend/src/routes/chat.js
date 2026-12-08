import express from 'express';
import { supabase } from '../services/supabase.js';
import { aiService } from '../services/ai.js';

const router = express.Router();

// Send a chat message to AI
router.post('/message', async (req, res) => {
  try {
    const userId = req.userId;

    const { message, jobContext } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Get user context
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, course_name, department_name, college_name, graduation_year, graduation_status, cgpa, experience_level, skills, certifications, projects, soft_skills, languages, resume_parsed, ai_preferences')
      .eq('id', userId)
      .single();

    const { data: prefs } = await supabase
      .from('search_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();

    const context = {
      name: profile?.full_name,
      education: `${profile?.course_name || ''} - ${profile?.department_name || ''} (${profile?.graduation_status || ''}, ${profile?.graduation_year || ''})`,
      college: profile?.college_name,
      cgpa: profile?.cgpa,
      experienceLevel: profile?.experience_level,
      skills: Array.from(new Set([...(profile?.skills || []), ...(profile?.resume_parsed?.skills || [])])),
      certifications: profile?.certifications || [],
      projects: profile?.projects || [],
      softSkills: profile?.soft_skills || [],
      languages: profile?.languages || [],
      preferences: prefs || {},
      ...(jobContext ? { currentJobBeingViewed: jobContext } : {})
    };

    // Get API keys
    const { data: profileFull } = await supabase
      .from('profiles')
      .select('api_keys')
      .eq('id', userId)
      .single();

    const keys = profileFull?.api_keys || {};
    aiService.setKeys(keys.gemini, keys.groq);

    // Get recent chat history
    const { data: history } = await supabase
      .from('chat_history')
      .select('role, content')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    // Call AI
    const response = await aiService.chat(message, {
      ...context,
      recentChat: (history || []).reverse()
    });

    // Save user message
    await supabase.from('chat_history').insert({
      user_id: userId,
      role: 'user',
      content: message
    });

    // Save AI response
    await supabase.from('chat_history').insert({
      user_id: userId,
      role: 'assistant',
      content: response
    });

    // Check for preference saves in response
    const prefMatch = response.match(/\[PREFERENCE_SAVED:\s*([^\]]+)\]/);
    if (prefMatch) {
      console.log('Preference to save:', prefMatch[1]);
      // Could parse and save to preferences table
    }

    res.json({ response, usage: aiService.getUsageStats() });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get chat history
router.get('/history', async (req, res) => {
  try {
    const userId = req.userId;

    const { data } = await supabase
      .from('chat_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(50);

    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Clear chat history
router.delete('/history', async (req, res) => {
  try {
    const userId = req.userId;

    const { error } = await supabase
      .from('chat_history')
      .delete()
      .eq('user_id', userId);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
