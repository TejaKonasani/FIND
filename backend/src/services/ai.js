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
    const gKey = geminiKey || process.env.GEMINI_API_KEY;
    const qKey = groqKey || process.env.GROQ_API_KEY;
    if (gKey) {
      this.providers.gemini = new GoogleGenerativeAI(gKey);
      this.providerHealth.gemini = true;
    }
    if (qKey) {
      this.providers.groq = new Groq({ apiKey: qKey });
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
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-3.8-flash' });
        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.text();
        this.tokenUsage.gemini += (response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'openai/gpt-oss-120b',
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
  async suggestRoles(parsedResume, userProfile, preferences = {}) {
    const provider = this.getProvider();
    const combinedSkills = Array.from(new Set([...(userProfile.skills || []), ...(parsedResume.skills || [])]));
    const certifications = Array.from(new Set([...(userProfile.certifications || []), ...(parsedResume.certifications || [])]));
    const projects = (userProfile.projects && userProfile.projects.length > 0) ? userProfile.projects : (parsedResume.projects || []);

    const prompt = `Based on this candidate profile, suggest the BEST job and internship roles they should pursue.

Profile:
- Name: ${userProfile.full_name || 'Candidate'}
- Course / Degree: ${userProfile.course_name || 'N/A'}
- Branch / Specialization: ${userProfile.department_name || 'N/A'}
- College: ${userProfile.college_name || 'N/A'}
- Graduation Year & Status: ${userProfile.graduation_year || 'N/A'} (${userProfile.graduation_status || 'Student/Fresher'})
- Experience Level: ${userProfile.experience_level || parsedResume.careerLevel || 'Fresher'}
- CGPA / Score: ${userProfile.cgpa || 'N/A'}
- Core & Technical Skills: ${combinedSkills.join(', ') || 'Not specified'}
- Certifications: ${certifications.join(', ') || 'None'}
- Projects / Internships: ${JSON.stringify(projects).substring(0, 800)}
- Soft Skills: ${(userProfile.soft_skills || []).join(', ')}
- Languages: ${(userProfile.languages || []).join(', ')}
- Preferred Job Types: ${(preferences.job_types || []).join(', ') || 'Internship, Full-time'}
- Preferred Industries: ${(preferences.preferred_industries || []).join(', ') || 'Any'}
- Suggested Roles from resume: ${(parsedResume.suggestedRoles || []).join(', ')}

Return ONLY a JSON array of role objects:
[
  {
    "role": "Job/Internship title",
    "category": "Software|Data|Core Engineering|Finance|Marketing|Design|Healthcare|Legal|Operations|Other",
    "demand": "high|medium|low",
    "reason": "why this role fits this candidate",
    "typicalSalary": "typical salary range in India",
    "skillsNeeded": ["additional skills to develop"]
  }
]

Return 10-15 diverse roles across different categories tailored to their exact degree, branch, and skills.`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-3.8-flash' });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'openai/gpt-oss-120b',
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
  async rankJobs(jobs, userProfile, parsedResume, preferences = {}) {
    const provider = this.getProvider();
    const combinedSkills = Array.from(new Set([...(userProfile.skills || []), ...(parsedResume.skills || [])]));
    const prompt = `Rank these job/internship opportunities against the candidate's profile and preferences. Score each 0-100 based on fit.

Candidate:
- Education: ${userProfile.course_name || ''} - ${userProfile.department_name || ''} (${userProfile.graduation_status || 'Fresher'}, ${userProfile.graduation_year || ''})
- Experience Level: ${userProfile.experience_level || 'Fresher'}
- Skills: ${combinedSkills.join(', ')}
- Certifications: ${(userProfile.certifications || []).join(', ')}
- CGPA: ${userProfile.cgpa || 'N/A'}
- Preferred Locations: ${(preferences.preferred_locations || []).join(', ') || 'Any'}
- Preferred Job Types: ${(preferences.job_types || []).join(', ') || 'Any'}
- Preferred Modes: ${(preferences.modes || []).join(', ') || 'Any'}
- Expected Salary: ${preferences.min_salary || 'Any'}
- Joining Availability: ${preferences.joining_availability || 'Immediate'}
- Custom Instructions: ${preferences.custom_instructions || 'None'}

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
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-3.8-flash' });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'openai/gpt-oss-120b',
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
          model: 'gemini-3.8-flash',
          systemInstruction: systemPrompt
        });
        const result = await model.generateContent(message);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return text;
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'openai/gpt-oss-120b',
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

  // Analyze a single job posting into structured candidate-ready sections
  async analyzeJob(job) {
    const provider = this.getProvider();
    const prompt = `Extract structured information from this job posting so a candidate can quickly decide whether to apply.
CRITICAL RULE: ONLY include facts explicitly present in the job posting below. If a field or section is NOT mentioned, set it to null (or [] for arrays). NEVER invent, guess, or write "Not specified".

Job Posting:
- Title: ${job.job_title}
- Company: ${job.company_name}
- Location: ${job.location || ''}
- Mode: ${job.mode || ''}
- Job Type: ${job.job_type || ''}
- Salary: ${job.salary || ''}
- Posted Date: ${job.posted_date || ''}
- Closing Date: ${job.closing_date || ''}
- Description: ${(job.description || '').substring(0, 4000)}
- Requirements: ${(job.requirements || '').substring(0, 1500)}

Return ONLY a valid JSON object (no markdown) with this exact structure:
{
  "metadata": {
    "standard_title": "clean searchable title or null",
    "employment_type": "e.g. Full-time / Internship or null",
    "work_mode_location": "e.g. Remote / Bengaluru (Hybrid) or null",
    "experience_level": "e.g. 0-3 years / Fresher or null",
    "openings_and_joining": "vacancies or joining timeline if mentioned, else null"
  },
  "company_overview": "2-4 lines about what the company does, industry/stage, and why join, or null",
  "role_summary": "2-3 sentence summary of the primary purpose and team, or null",
  "responsibilities": ["key duty 1", "key duty 2"],
  "qualifications": {
    "must_have": ["required skill, tool, degree, or experience"],
    "good_to_have": ["preferred/bonus skill or portfolio"]
  },
  "compensation": {
    "salary_range": "salary/CTC/stipend if mentioned, else null",
    "perks": ["benefit or perk if mentioned"]
  },
  "hiring_process": {
    "selection_rounds": ["round 1", "round 2"],
    "application_instructions": "what to submit / how to apply if mentioned, else null",
    "deadline": "application deadline if mentioned, else null"
  }
}`;

    try {
      if (provider === 'gemini') {
        const model = this.providers.gemini.getGenerativeModel({ model: 'gemini-3.8-flash' });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        this.tokenUsage.gemini += (result.response.usageMetadata?.totalTokenCount || 0);
        return this.cleanJsonResponse(text);
      } else {
        const completion = await this.providers.groq.chat.completions.create({
          model: 'openai/gpt-oss-120b',
          messages: [
            { role: 'system', content: 'You extract structured job details. Return ONLY valid JSON. Omit missing info as null or [].' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.1,
          max_tokens: 2000
        });
        this.tokenUsage.groq += (completion.usage?.total_tokens || 0);
        return this.cleanJsonResponse(completion.choices[0].message.content);
      }
    } catch (err) {
      this.markProviderDown(provider, err);
      const fallback = provider === 'gemini' ? 'groq' : 'gemini';
      if (this.providerHealth[fallback] && this.providers[fallback]) {
        this.activeProvider = fallback;
        return this.analyzeJob(job);
      }
      return null;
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
      let cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      const objStart = cleaned.indexOf('{');
      const arrStart = cleaned.indexOf('[');

      let start = -1;
      let end = -1;

      if (arrStart !== -1 && (objStart === -1 || arrStart < objStart)) {
        start = arrStart;
        end = cleaned.lastIndexOf(']');
      } else if (objStart !== -1) {
        start = objStart;
        end = cleaned.lastIndexOf('}');
      }

      if (start !== -1 && end !== -1 && end >= start) {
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
