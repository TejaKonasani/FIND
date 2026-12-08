import axios from 'axios';

// Job search engine using Google Custom Search + curated job boards
class JobSearchEngine {
  constructor() {
    this.googleSearchApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    this.googleSearchCx = process.env.GOOGLE_SEARCH_CX;
    this.jobBoards = [
      { name: 'Internshala', baseUrl: 'https://internshala.com/internships' },
      { name: 'Naukri', baseUrl: 'https://www.naukri.com' },
      { name: 'LinkedIn Jobs', baseUrl: 'https://www.linkedin.com/jobs' },
      { name: 'Indeed India', baseUrl: 'https://in.indeed.com' },
      { name: 'Freshersworld', baseUrl: 'https://www.freshersworld.com' },
      { name: 'Hirist', baseUrl: 'https://www.hirist.com' },
      { name: 'AngelList', baseUrl: 'https://angel.co/jobs' },
      { name: 'Cutshort', baseUrl: 'https://cutshort.io' },
      { name: 'Instahyre', baseUrl: 'https://www.instahyre.com' },
      { name: 'Unstop', baseUrl: 'https://unstop.com/internships' }
    ];
  }

  // Search jobs using Google Custom Search API
  async googleSearch(query, numResults = 10) {
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY || this.googleSearchApiKey;
    const cx = process.env.GOOGLE_SEARCH_CX || this.googleSearchCx;

    if (!apiKey || !cx) {
      console.warn('Google Search API not configured, using curated board search only');
      return this.searchCuratedBoards(query, 'India', numResults);
    }

    try {
      const url = 'https://www.googleapis.com/customsearch/v1';
      const params = {
        key: apiKey,
        cx,
        q: query,
        num: Math.min(numResults, 10),
        dateRestrict: 'w2' // Last 2 weeks
      };

      const response = await axios.get(url, { params, timeout: 15000 });
      return (response.data.items || []).map(item => ({
        title: item.title,
        description: item.snippet,
        url: item.link,
        source: 'Google Search'
      }));
    } catch (err) {
      console.error('Google Search failed:', err.message);
      return this.searchCuratedBoards(query, 'India', numResults);
    }
  }

  // Search curated job boards directly
  async searchCuratedBoards(role, location, numResults = 10) {
    const results = [];
    const searchQueries = this.buildSearchQueries(role, location);

    for (const board of this.jobBoards) {
      try {
        const query = searchQueries[Math.floor(Math.random() * searchQueries.length)];
        const searchUrl = `${board.baseUrl}/?q=${encodeURIComponent(query)}`;
        
        // Try direct search (many boards allow this)
        const response = await axios.get(searchUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          timeout: 10000
        });

        // Parse job listings from the HTML (simplified extraction)
        const parsed = this.extractJobsFromHTML(response.data, board.name);
        results.push(...parsed);
      } catch (err) {
        // Board might block scraping, continue with others
        console.log(`Board ${board.name} not accessible, skipping`);
      }
    }

    return results.slice(0, numResults);
  }

  // Build smart search queries based on role and location
  buildSearchQueries(role, location) {
    const queries = [
      `${role} internship ${location} 2026 site:internshala.com`,
      `${role} internship ${location} site:unstop.com`,
      `${role} fresher job ${location} 2026 site:naukri.com`,
      `${role} internship hiring ${location} site:linkedin.com/jobs`,
      `hiring ${role} intern ${location} 2026`,
      `${role} internship remote paid 2026`,
      `new ${role} internship ${location} this week`
    ];
    return queries;
  }

  // Search free public JSON job APIs (Remotive, Arbeitnow, Jobicy)
  async searchPublicJobAPIs(role, location = 'India') {
    const results = [];
    const roleLower = role.toLowerCase();
    const keywords = roleLower.split(/\s+/).filter(w => w.length > 2 && !['intern', 'internship', 'junior', 'fresher'].includes(w));

    // 1. Remotive public API
    try {
      const remotiveRes = await axios.get('https://remotive.com/api/remote-jobs', {
        params: { search: keywords.slice(0, 2).join(' ') || role, limit: 15 },
        timeout: 10000
      });
      const jobs = remotiveRes.data?.jobs || [];
      jobs.forEach(j => {
        results.push({
          job_title: j.title,
          company_name: j.company_name || 'Company',
          location: j.candidate_required_location || 'Remote',
          mode: 'remote',
          job_type: this.detectJobType(j.title, j.job_type || ''),
          salary: j.salary || null,
          posted_date: j.publication_date ? j.publication_date.split('T')[0] : null,
          closing_date: null,
          apply_url: j.url,
          source: 'Remotive',
          description: this.stripHtml(j.description || '').substring(0, 1500),
          requirements: null,
          tags: (j.tags || []).slice(0, 8)
        });
      });
    } catch (err) {
      console.log('Remotive API skipped:', err.message);
    }

    // 2. Arbeitnow public API
    try {
      const arbRes = await axios.get('https://www.arbeitnow.com/api/job-board-api', { timeout: 10000 });
      const jobs = arbRes.data?.data || [];
      const matched = jobs.filter(j => {
        const hay = `${j.title} ${(j.tags || []).join(' ')} ${j.description || ''}`.toLowerCase();
        return keywords.length === 0 || keywords.some(k => hay.includes(k));
      });
      matched.slice(0, 10).forEach(j => {
        results.push({
          job_title: j.title,
          company_name: j.company_name || 'Company',
          location: j.location || (j.remote ? 'Remote' : location),
          mode: j.remote ? 'remote' : 'offline',
          job_type: this.detectJobType(j.title, (j.job_types || []).join(' ')),
          salary: null,
          posted_date: j.created_at ? new Date(j.created_at * 1000).toISOString().split('T')[0] : null,
          closing_date: null,
          apply_url: j.url,
          source: 'Arbeitnow',
          description: this.stripHtml(j.description || '').substring(0, 1500),
          requirements: null,
          tags: (j.tags || []).slice(0, 8)
        });
      });
    } catch (err) {
      console.log('Arbeitnow API skipped:', err.message);
    }

    return results;
  }

  stripHtml(html) {
    return (html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Extract job listings from HTML (simplified parser)
  extractJobsFromHTML(html, sourceName) {
    const jobs = [];
    const jobPattern = /<a[^>]*href=["']([^"']*)["'][^>]*>([^<]*(?:internship|job|hiring|developer|engineer|analyst|intern)[^<]*)<\/a>/gi;
    let match;
    let count = 0;

    while ((match = jobPattern.exec(html)) && count < 8) {
      let url = match[1];
      const title = match[2].trim();
      // Skip navigation/menu links
      if (!url || url.startsWith('#') || url.includes('utm_source=is_menu_dropdown') || title.length < 6) {
        continue;
      }
      if (sourceName === 'Internshala' && !url.includes('/internship/detail/') && !url.includes('/job/detail/')) {
        continue;
      }
      if (url.startsWith('/')) {
        const domain = sourceName === 'Internshala' ? 'https://internshala.com' :
                       sourceName === 'Naukri' ? 'https://www.naukri.com' :
                       sourceName === 'Unstop' ? 'https://unstop.com' : 'https://www.google.com';
        url = domain + url;
      }
      jobs.push({
        title: title.substring(0, 150),
        url,
        source: sourceName,
        description: `Found on ${sourceName}`
      });
      count++;
    }

    return jobs;
  }

  // Unified search across all sources
  async unifiedSearch(role, location, filters = {}) {
    const allResults = [];

    // 1. Public JSON Job APIs (clean, structured, reliable)
    const publicResults = await this.searchPublicJobAPIs(role, location);

    // 2. Google Search (if enabled)
    const googleQuery = filters.jobType === 'internship'
      ? `${role} internship ${location} 2026 hiring`
      : `${role} job ${location} 2026 fresher hiring`;
    const googleResults = await this.googleSearch(googleQuery, 10);

    // 3. Enrich HTML/Google results
    const rawWeb = [...googleResults].filter(j => j.url && !j.url.includes('utm_source=is_menu_dropdown'));
    const enrichedWeb = await Promise.all(
      rawWeb.slice(0, 10).map(job => this.enrichJob(job))
    );

    allResults.push(...publicResults, ...enrichedWeb.filter(Boolean));

    // 4. Deduplicate by apply_url
    const seen = new Set();
    const unique = allResults.filter(job => {
      if (!job.apply_url || seen.has(job.apply_url)) return false;
      seen.add(job.apply_url);
      return true;
    });

    // 5. Apply filters
    let filtered = unique;
    if (filters.minSalary) {
      const hasSalaryMatch = filtered.filter(j => {
        const salaryText = `${j.salary || ''} ${j.description || ''}`.toLowerCase();
        return salaryText.includes('₹') || salaryText.includes('$') || salaryText.includes('rs') || salaryText.includes('lpa') || salaryText.includes('per month');
      });
      if (hasSalaryMatch.length > 0) filtered = hasSalaryMatch;
    }

    return filtered.slice(0, 25);
  }

  // Enrich a job listing with more details
  async enrichJob(job) {
    try {
      const response = await axios.get(job.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 10000
      });

      const html = response.data;
      
      // Extract details from the page
      const company = this.extractMeta(html, 'company') || this.extractFromTitle(job.title);
      const location = this.extractMeta(html, 'location') || this.guessLocation(job.url);
      const salary = this.extractSalary(html);
      const postedDate = this.extractDate(html);
      const description = this.extractDescription(html);

      return {
        job_title: job.title,
        company_name: company,
        location: location,
        mode: this.detectMode(description),
        job_type: this.detectJobType(job.title, description),
        salary: salary,
        posted_date: postedDate,
        closing_date: null,
        apply_url: job.url,
        source: job.source,
        description: description,
        requirements: this.extractRequirements(html),
        tags: this.extractTags(job.title, description)
      };
    } catch (err) {
      // If enrichment fails, return basic info
      return {
        job_title: job.title,
        company_name: this.extractFromTitle(job.title),
        location: null,
        mode: null,
        job_type: this.detectJobType(job.title, ''),
        salary: null,
        posted_date: null,
        closing_date: null,
        apply_url: job.url,
        source: job.source,
        description: job.description,
        requirements: null,
        tags: []
      };
    }
  }

  // Helper extraction functions
  extractMeta(html, field) {
    const patterns = [
      new RegExp(`${field}["']?\\s*[:–-]\\s*([^<\\n]{1,100})`, 'i'),
      new RegExp(`itemprop=["']${field}["']\\s+content=["']([^"']+)`, 'i')
    ];
    for (const p of patterns) {
      const m = html.match(p);
      if (m) return m[1].trim().substring(0, 100);
    }
    return null;
  }

  extractFromTitle(title) {
    const parts = title.split('-');
    return parts.length > 1 ? parts[1].trim() : 'Unknown Company';
  }

  guessLocation(url) {
    const locationWords = ['bangalore', 'mumbai', 'delhi', 'hyderabad', 'pune', 'chennai', 'kolkata', 'noida', 'gurgaon', 'remote', 'india'];
    const urlLower = url.toLowerCase();
    for (const loc of locationWords) {
      if (urlLower.includes(loc)) return loc.charAt(0).toUpperCase() + loc.slice(1);
    }
    return 'India';
  }

  extractSalary(html) {
    const patterns = [
      /₹\s*[\d.,]+\s*(?:L|lpa|LPA|per annum|per year)/i,
      /₹\s*[\d.,]+\s*(?:per month|\/month|pcm)/i,
      /Rs\.?\s*[\d.,]+\s*(?:L|lpa|LPA)?/i,
      /(\d+\.\d+)\s*lpa/i,
      /(\d+)-(\d+)\s*lpa/i
    ];
    for (const p of patterns) {
      const m = html.match(p);
      if (m) return m[0].trim().substring(0, 50);
    }
    return null;
  }

  extractDate(html) {
    const isoMatch = html.match(/(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) {
      const parsed = new Date(isoMatch[1]);
      if (!Number.isNaN(parsed.getTime())) return isoMatch[1];
    }
    const textMatch = html.match(/posted\s*(?:on|at)?\s*([A-Z][a-z]+ \d{1,2},? \d{4})/i);
    if (textMatch) {
      const parsed = new Date(textMatch[1]);
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
    }
    return null;
  }

  extractDescription(html) {
    // Extract main content, strip scripts and styles
    let text = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return text.substring(0, 2000);
  }

  extractRequirements(html) {
    const desc = this.extractDescription(html);
    const reqKeywords = ['skills', 'requirements', 'eligibility', 'qualifications', 'must have', 'should have'];
    for (const kw of reqKeywords) {
      const idx = desc.toLowerCase().indexOf(kw);
      if (idx !== -1) {
        return desc.substring(idx, idx + 500).trim();
      }
    }
    return desc.substring(0, 500);
  }

  extractTags(title, description) {
    const techKeywords = ['python', 'java', 'javascript', 'react', 'node', 'ml', 'ai', 'data', 'android', 'ios', 'flutter', 'sql', 'mongodb', 'aws', 'docker', 'figma', 'marketing', 'content', 'design', 'ux', 'ui'];
    const text = (title + ' ' + description).toLowerCase();
    return techKeywords.filter(kw => text.includes(kw)).slice(0, 8);
  }

  detectMode(description) {
    const d = description.toLowerCase();
    if (d.includes('remote') || d.includes('work from home') || d.includes('wfh')) return 'remote';
    if (d.includes('hybrid')) return 'hybrid';
    if (d.includes('office') || d.includes('onsite')) return 'offline';
    return 'remote'; // Default to remote for internships
  }

  detectJobType(title, description) {
    const t = (title + ' ' + description).toLowerCase();
    if (t.includes('internship') || t.includes('intern')) return 'internship';
    if (t.includes('part time') || t.includes('part-time')) return 'part-time';
    if (t.includes('contract') || t.includes('freelance')) return 'contract';
    return 'full-time';
  }
}

export const jobSearchEngine = new JobSearchEngine();
