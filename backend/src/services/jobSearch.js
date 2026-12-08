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
    if (!this.googleSearchApiKey || !this.googleSearchCx) {
      console.warn('Google Search API not configured, using curated board search only');
      return this.searchCuratedBoards(query, numResults);
    }

    try {
      const url = 'https://www.googleapis.com/customsearch/v1';
      const params = {
        key: this.googleSearchApiKey,
        cx: this.googleSearchCx,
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
      return this.searchCuratedBoards(query, numResults);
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

  // Extract job listings from HTML (simplified parser)
  extractJobsFromHTML(html, sourceName) {
    const jobs = [];
    // Simple regex-based extraction for common patterns
    const jobPattern = /<a[^>]*href=["']([^"']*)["'][^>]*>([^<]*(?:internship|job|hiring)[^<]*)<\/a>/gi;
    let match;
    let count = 0;

    while ((match = jobPattern.exec(html)) && count < 5) {
      let url = match[1];
      if (url.startsWith('/')) {
        const domain = new URL(sourceName === 'Internshala' ? 'https://internshala.com' : 
                               sourceName === 'Naukri' ? 'https://www.naukri.com' : 'https://www.google.com').origin;
        url = domain + url;
      }
      jobs.push({
        title: match[2].trim().substring(0, 150),
        url: url,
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
    
    // 1. Google Search for broad coverage
    const googleQuery = filters.jobType === 'internship'
      ? `${role} internship ${location} 2026 hiring`
      : `${role} job ${location} 2026 fresher hiring`;
    
    const googleResults = await this.googleSearch(googleQuery, 15);
    allResults.push(...googleResults);

    // 2. Direct job board searches
    const boardResults = await this.searchCuratedBoards(role, location, 20);
    allResults.push(...boardResults);

    // 3. Deduplicate by URL
    const seen = new Set();
    const unique = allResults.filter(job => {
      if (seen.has(job.url)) return false;
      seen.add(job.url);
      return true;
    });

    // 4. Apply filters
    let filtered = unique;
    if (filters.minSalary) {
      filtered = filtered.filter(j => {
        const salaryText = (j.description || '').toLowerCase();
        return salaryText.includes('₹') || salaryText.includes('rs') || salaryText.includes('lpa') || salaryText.includes('per month');
      });
    }

    // 5. Enrich with details by fetching individual job pages (limited to top results)
    const enriched = await Promise.all(
      filtered.slice(0, 25).map(job => this.enrichJob(job))
    );

    return enriched.filter(j => j);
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
      /₹\s*[\d.,]+\s*(?:per month|/month|pcm)/i,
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
    const patterns = [
      /(\d{1,2})\s*(?:day|week)s?\s*ago/i,
      /posted\s*(?:on|at)?\s*([A-Z][a-z]+ \d{1,2},? \d{4})/i,
      /(\d{4}-\d{2}-\d{2})/
    ];
    for (const p of patterns) {
      const m = html.match(p);
      if (m) return m[1];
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
