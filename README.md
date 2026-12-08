# 🎯 FIND - AI-Powered Job & Internship Discovery Platform

**FIND** is a full-stack web application that uses AI (Gemini + Groq) to discover relevant job and internship opportunities for students. It searches across multiple job boards, analyzes your resume, ranks opportunities by fit, and notifies you of new matches daily.

![FIND](https://img.shields.io/badge/Status-Building-6366f1)
![License](https://img.shields.io/badge/License-MIT-green)

---

## ✨ Features

### 🤖 AI-Powered Discovery
- **Resume Analysis** — Upload PDF/DOCX, AI extracts skills, experience, and suggests roles
- **Smart Job Matching** — AI ranks each opportunity against your profile (0-100 score)
- **Dual AI Providers** — Gemini + Groq with automatic failover when one hits free limits
- **Token Optimization** — Smart batching, caching, AI only for top candidates

### 🔍 Job Search Engine
- **Multi-Source Search** — Google Custom Search + 10 curated job boards (Internshala, Naukri, LinkedIn, Indeed, Freshersworld, etc.)
- **Daily Auto-Check** — GitHub Actions cron triggers search every morning
- **Filter & Search** — By role, location, mode (remote/hybrid/onsite), type (internship/full-time)
- **Auto-Cleanup** — Old non-watchlisted jobs removed after 7 days

### 💎 Premium Glass UI
- **Light Theme** — Clean, elegant glassmorphism design
- **Responsive** — Works on desktop, tablet, and mobile
- **Animations** — Smooth transitions, floating background, hover effects
- **Notifications** — Bell icon with unread count, daily digests

### 📱 Dashboard
- Time-based greeting (Morning/Afternoon/Evening)
- Emoji interaction bar
- Quick resume access
- Role selection chips (AI-suggested)
- Search bar with filters
- Job cards with match scores, apply links, watchlist toggle
- Watchlist panel with monthly breakdown

### 🛠️ Additional Pages
- **Onboarding** — 5-step wizard (Personal → Education → Resume → API Keys → Preferences)
- **Profile** — View/edit all details, resume, API key status
- **Resume View** — AI-extracted skills, experience, projects, suggested roles
- **AI Chat** — Conversational assistant that remembers preferences
- **Watchlist** — Saved jobs organized by month

---

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Frontend   │────▶│    Backend       │────▶│    Supabase     │
│  (Vercel)   │     │   (Render)       │     │   (Database)    │
│  React      │     │   Express        │     │   Postgres      │
└─────────────┘     └────────┬─────────┘     └─────────────────┘
                             │
                    ┌────────▼─────────┐
                    │   AI Providers   │
                    │  Gemini + Groq   │
                    └──────────────────┘
                             │
                    ┌────────▼─────────┐
                    │ Job Boards +     │
                    │ Google Search    │
                    └──────────────────┘
```

---

## 🚀 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router, Lucide Icons, Framer Motion |
| Styling | Custom CSS (Glassmorphism) |
| Backend | Node.js, Express |
| Database | Supabase (PostgreSQL + Auth + RLS) |
| AI | Google Gemini, Groq (Llama 3.3) |
| Search | Google Custom Search API, direct job board scraping |
| Auth | Supabase Auth |
| Hosting | Frontend → Vercel, Backend → Render |
| Cron | GitHub Actions (daily job search) |

---

## 📋 Prerequisites

- Node.js 18+
- Supabase account (free tier)
- Google Gemini API key (free) — [Get here](https://aistudio.google.com/apikey)
- Groq API key (free) — [Get here](https://console.groq.com/keys)
- Google Custom Search API key + CX (optional, recommended) — [Setup guide](https://developers.google.com/custom-search/v1/overview)
- GitHub account
- Vercel account (free)
- Render account (free)

---

## 🛠️ Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/TejaKonasani/FIND.git
cd FIND
```

### 2. Set Up Supabase Database

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run the contents of `backend/schema.sql`
3. Get your project URL and Service Role Key from **Settings → API**

### 3. Configure Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your values:

```env
PORT=5000
FRONTEND_URL=http://localhost:3000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
CRON_SECRET=your_random_secret_string
GOOGLE_SEARCH_API_KEY=your_google_key
GOOGLE_SEARCH_CX=your_google_cx
```

### 4. Install Backend Dependencies

```bash
cd backend
npm install
```

### 5. Run Backend Locally

```bash
npm start
# Runs on http://localhost:5000
```

### 6. Configure Frontend

```bash
cd frontend
cp .env.example .env 2>/dev/null || true
```

Create `.env` in frontend:

```env
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your_supabase_anon_key
REACT_APP_BACKEND_URL=http://localhost:5000
```

### 7. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 8. Run Frontend Locally

```bash
npm start
# Runs on http://localhost:3000
```

---

## 🌐 Deployment

### Deploy Backend to Render

1. Push code to GitHub
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Configure:
   - **Build Command:** `cd backend && npm install`
   - **Start Command:** `cd backend && npm start`
   - **Environment Variables:** Add all from `.env` (except PORT — Render sets it)
5. Deploy

### Deploy Frontend to Vercel

1. Go to [vercel.com](https://vercel.com) → New Project
2. Import your GitHub repo
3. Configure:
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `build`
   - **Environment Variables:** Add `REACT_APP_SUPABASE_URL`, `REACT_APP_SUPABASE_ANON_KEY`, `REACT_APP_BACKEND_URL` (point to your Render URL)
4. Deploy

### Set Up Daily Auto-Check

1. In your GitHub repo, go to **Settings → Secrets and variables → Actions**
2. Add secrets:
   - `FIND_BACKEND_URL` = your Render backend URL
   - `FIND_USER_ID` = your Supabase user ID (UUID)
   - `FIND_CRON_SECRET` = same as backend's `CRON_SECRET`
3. The workflow at `.github/workflows/daily-search.yml` runs daily at 12:00 PM IST

---

## 📁 Project Structure

```
FIND/
├── backend/
│   ├── schema.sql              # Supabase database schema
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js           # Express server entry
│       ├── services/
│       │   ├── supabase.js     # Supabase client
│       │   ├── ai.js           # AI service (Gemini + Groq failover)
│       │   └── jobSearch.js    # Job search engine
│       └── routes/
│           ├── profiles.js     # User profile + resume + API keys
│           ├── jobs.js         # Job CRUD + watchlist
│           ├── search.js       # AI-powered search + suggestions
│           ├── chat.js         # AI chat
│           ├── notifications.js
│           └── dailySearch.js  # Cron-triggered daily search
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── package.json
│   ├── vercel.json
│   └── src/
│       ├── index.js
│       ├── App.js              # Router + Auth context
│       ├── styles/
│       │   └── index.css       # Glass UI styles
│       └── pages/
│           ├── Login.js
│           ├── Onboarding.js
│           ├── Dashboard.js
│           ├── Profile.js
│           ├── Watchlist.js
│           ├── ResumeView.js
│           └── Chat.js
└── .github/
    └── workflows/
        └── daily-search.yml    # Daily cron job
```

---

## 🔐 Security

- **Row Level Security (RLS)** on all Supabase tables — users only see their own data
- **API keys stored encrypted** in database, never sent to frontend
- **Rate limiting** on all API endpoints
- **Cron secret** protects daily search endpoint
- **HTTPS only** in production (Vercel + Render both enforce)

---

## 💡 AI Token Optimization

FIND uses several strategies to minimize AI token usage on free tiers:

1. **Smart Batching** — Jobs are batched; AI only ranks top 25 candidates
2. **Google Search First** — Raw data comes from Google (cheap), AI only for matching
3. **Provider Failover** — Automatically switches to Groq when Gemini hits limits
4. **Caching** — Resume parsed once, reused across searches
5. **Token Tracking** — Usage logged per search for monitoring

---

## 🐛 Troubleshooting

**"No API keys found"** — Add Gemini or Groq key in onboarding/profile.

**Search returns 0 jobs** — Check Google Custom Search API is enabled, or try different roles.

**Backend won't start** — Ensure `.env` has valid Supabase credentials.

**Frontend can't connect** — Check `REACT_APP_BACKEND_URL` points to running backend.

**Daily search not running** — Verify GitHub Actions secrets are set correctly.

---

## 📄 License

MIT License — feel free to use and modify.

---

## 👨‍💻 Author

**Teja Konasani** — [GitHub](https://github.com/TejaKonasani)

---

*Built with ❤️ using React, Express, Supabase, Gemini, and Groq*
