import { GoogleGenerativeAI } from '@google/generative-ai';
import Groq from 'groq-sdk';

// AI provider manager with automatic failover
class AIService {
  constructor() {
    this.providers = {};
    this.activeProvider = 'gemini';
    this.providerHealth = { gemini: true, groq: true };
    this.tokenUsage = { gemini: 0, groq: 0 };
    this.dailyLimits = { gemini: 1500, groq: 5000 }; // Free tier conservative estimates
  }

  setKeys(geminiKey, groqKey) {
    if (geminiKey) {
      this.providers.gemini = new GoogleGenerativeAI(geminiKey);
      this.providerHealth.gemini = true;
    }
    if (groqKey) {
      this.providers.groq = new Groq({ apiKey: groqKey });
      this.providerHealth.groq = true;
    }
  }

  // Get the best available provider (failover logic)
  getProvider() {
    if (this.activeProvider === 'gemini' && this.providerHealth.gemini) return 'gemini';
    if (this.activeProvider === 'groq' && this.providerHealth.groq) return 'groq';
    if (this.providerHealth.gemini) { this.activeProvider = 'gemini'; return 'gemini'; }
    if (this.providerHealth.groq) { this.activeProvider = 'groq'; return 'groq'; }
    throw new Error('No AI providers available');
  }

  // Parse resume text into structured data
  async parseResume(resumeText, userContext) {
    const provider = this.getProvider();
    const prompt = `You are an expert resume parser. Extract structured information from this resume.

User context: ${JSON.stringify(userContext)}

Resume text:
${resumeText.substring(0, 8000)}

Extract and return ONLY a JSON object (no markdown) with these fields:
{
  "skills": ["list of technical and soft skills"],
  "education": [{"degree": "", "institution": "", "year": "", "score": ""}],
  "experience": [{"title": "", "company": "", "duration": "", "description": ""}],
  "projects": [{"name": "", "description": "", "technologies": []}],
  "certifications": ["list"],
  "strengths": ["key strengths based on resume"],
  "suggestedRoles": ["realistic job/internship roles this person qualifies for"],
  "careerLevel": "fresher|entry|mid|senior",
  "preferredLocations": ["cities mentioned or implied"],
  "salaryExpectation": "if mentioned"
}`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.text();
        this.tokenUsage.gemini += (response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'system', content: 'You extract structured data from resumes. Return ONLY valid JSON.' },
                     { role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 2000
        });
        this.tokenUsage.groq += (completion.usage?.total_tokens || 0);
        return this.cleanJsonResponse(completion.choices[0].message.content);
      }
    } catch (err) {
      this.markProviderDown(provider, err);
      // Try fallback
      const fallback = provider === 'gemini' ? 'groq' : 'gemini';
      if (this.providerHealth[fallback] && this.providers[fallback]) {
        this.activeProvider = fallback;
        return this.parseResume(resumeText, userContext);
      }
      throw err;
    }
  }

  // Analyze profile and suggest roles
  async suggestRoles(parsedResume, userProfile) {
    const provider = this.getProvider();
    const prompt = `Based on this candidate profile, suggest the BEST job and internship roles they should pursue.

Profile:
- Name: ${userProfile.full_name}
- Education: ${userProfile.course_name} - ${userProfile.department_name}
- College: ${userProfile.college_name}
- CGPA: ${userProfile.cgpa}
- Career Level: ${parsedResume.careerLevel}
- Skills: ${(parsedResume.skills || []).join(', ')}
- Strengths: ${(parsedResume.strengths || []).join(', ')}
- Suggested Roles from resume: ${(parsedResume.suggestedRoles || []).join(', ')}

The candidate is completing their 3rd year of engineering (2026-2027 placement season).

Return ONLY a JSON array of role objects:
[
  {
    "role": "Job/Internship title",
    "category": "Software|Data|Design|Marketing|Finance|Legal|Other",
    "demand": "high|medium|low",
    "reason": "why this role fits this candidate",
    "typicalSalary": "typical salary range in India",
    "skillsNeeded": ["additional skills to develop"]
  }
]

Return 10-15 diverse roles across different categories.`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'You suggest career roles. Return ONLY valid JSON array.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,
          max_tokens: 3000
        });
        this.tokenUsage.groq += (completion.usage?.total_tokens || 0);
        return this.cleanJsonResponse(completion.choices[0].message.content);
      }
    } catch (err) {
      this.markProviderDown(provider, err);
      const fallback = provider === 'gemini' ? 'groq' : 'gemini';
      if (this.providerHealth[fallback] && this.providers[fallback]) {
        this.activeProvider = fallback;
        return this.suggestRoles(parsedResume, userProfile);
      }
      throw err;
    }
  }

  // Rank jobs against candidate profile
  async rankJobs(jobs, userProfile, parsedResume) {
    const provider = this.getProvider();
    const prompt = `Rank these job/internship opportunities against the candidate's profile. Score each 0-100 based on fit.

Candidate:
- Skills: ${(parsedResume.skills || []).join(', ')}
- Education: ${userProfile.course_name} - ${userProfile.department_name}
- CGPA: ${userProfile.cgpa}
- Strengths: ${(parsedResume.strengths || []).join(', ')}

Jobs to rank:
${JSON.stringify(jobs.map(j => ({ title: j.job_title, company: j.company_name, description: (j.description || '').substring(0, 500), requirements: (j.requirements || '').substring(0, 300) })), null, 2)}

Return ONLY a JSON array with the same jobs but each having:
{
  "match_score": 0-100,
  "match_reason": "brief reason for the score"
}
Return ALL jobs with their scores.`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'You rank jobs against candidate profiles. Return ONLY valid JSON array.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 4000
        });
        this.tokenUsage.groq += (completion.usage?.total_tokens || 0);
        return this.cleanJsonResponse(completion.choices[0].message.content);
      }
    } catch (err) {
      this.markProviderDown(provider, err);
      const fallback = provider === 'gemini' ? 'groq' : 'gemini';
      if (this.providerHealth[fallback] && this.providers[fallback]) {
        this.activeProvider = fallback;
        return this.rankJobs(jobs, userProfile, parsedResume);
      }
      // Default scores if AI fails
      return jobs.map(j => ({ match_score: 50, match_reason: 'Auto-scored (AI unavailable)' }));
    }
  }

  // AI chat assistant
  async chat(message, context) {
    const provider = this.getProvider();
    const systemPrompt = `You are FIND, an AI career assistant helping students find internships and jobs in India.

Context about the user:
${JSON.stringify(context, null, 2)}

Your goals:
1. Help the user discover relevant opportunities
2. Suggest search refinements based on their profile
3. Answer questions about job market, skills, applications
4. Store important preferences the user mentions (like salary range, location, role type) for future searches
5. Be encouraging, professional, and practical

Keep responses concise (under 200 words) to save tokens. Use bullet points when listing things.

If the user mentions a preference (e.g., "only show paid internships above 20k"), note it in your response as [PREFERENCE_SAVED: description] so the system can store it.`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({
          model: 'gemini-2.0-flash',
          systemInstruction: systemPrompt
        });
        const result = await model.generateContent(message);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return text;
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: message }
          ],
          temperature: 0.5,
          max_tokens: 1000
        });
        this.tokenUsage.groq += (completion.usage?.total_tokens || 0);
        return completion.choices[0].message.content;
      }
    } catch (err) {
      this.markProviderDown(provider, err);
      const fallback = provider === 'gemini' ? 'groq' : 'gemini';
      if (this.providerHealth[fallback] && this.providers[fallback]) {
        this.activeProvider = fallback;
        return this.chat(message, context);
      }
      return "I'm temporarily unavailable. Please check your API keys and try again.";
    }
  }

  // Mark a provider as down and try to recover next time
  markProviderDown(provider, err) {
    console.error(`Provider ${provider} failed:`, err.message);
    this.providerHealth[provider] = false;
    // Auto-recover after a delay (in production, use a timer)
    setTimeout(() => {
      this.providerHealth[provider] = true;
      console.log(`Provider ${provider} marked as healthy again`);
    }, 60000); // 1 min cooldown
  }

  // Clean JSON from AI response (remove markdown code blocks)
  cleanJsonResponse(text) {
    try {
      // Remove markdown code fences
      let cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
      // Find the JSON object/array
      const start = cleaned.indexOf('{') !== -1 ? cleaned.indexOf('{') : cleaned.indexOf('[');
      const end = cleaned.lastIndexOf('}');
      if (end === -1) end = cleaned.lastIndexOf(']');
      if (start !== -1 && end !== -1) {
        cleaned = cleaned.substring(start, end + 1);
      }
      return JSON.parse(cleaned);
    } catch (e) {
      console.error('Failed to parse AI JSON response:', e);
      return text;
    }
  }

  // Get token usage stats
  getUsageStats() {
    return { ...this.tokenUsage, activeProvider: this.activeProvider };
  }
}

export const aiService = new AIService();
