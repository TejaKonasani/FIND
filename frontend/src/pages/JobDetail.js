import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApi } from '../App';
import {
  ArrowLeft, ExternalLink, Heart, MapPin, Briefcase, Building2,
  IndianRupee, Clock, Sparkles, Send, CheckCircle2, Award, Layers
} from 'lucide-react';

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const api = useApi();

  const [job, setJob] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    api.get(`/jobs/${id}`)
      .then(data => {
        setJob(data);
        if (data?.is_new) {
          api.post(`/jobs/${id}/seen`).catch(() => {});
        }
        setAnalyzing(true);
        api.post(`/jobs/${id}/analyze`)
          .then(res => setAnalysis(res?.analysis || null))
          .catch(() => setAnalysis(null))
          .finally(() => setAnalyzing(false));
      })
      .catch(() => setJob(null))
      .finally(() => setLoading(false));
  }, [id, api]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const getApplyUrl = (url) => {
    if (!url) return null;
    return url.startsWith('http') ? url : `https://${url}`;
  };

  const handleApplyClick = (e, url) => {
    e.preventDefault();
    const targetUrl = getApplyUrl(url);
    if (!targetUrl) return;
    const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
    if (!win || win.closed || typeof win.closed === 'undefined') {
      window.location.assign(targetUrl);
    }
  };

  const toggleWatchlist = async () => {
    if (!job) return;
    try {
      const { isWatchlisted } = await api.post(`/jobs/${job.id}/watchlist`);
      setJob(prev => ({ ...prev, is_watchlisted: isWatchlisted }));
    } catch (e) { /* ignore */ }
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride || input).trim();
    if (!text || !job) return;
    if (!textOverride) setInput('');

    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setSending(true);

    try {
      const { response } = await api.post('/chat/message', {
        message: text,
        jobContext: {
          job_title: job.job_title,
          company_name: job.company_name,
          location: job.location,
          mode: job.mode,
          job_type: job.job_type,
          salary: job.salary,
          match_score: job.match_score,
          match_reason: job.match_reason,
          analysis,
          description: (job.description || '').substring(0, 1200)
        }
      });
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Error: ' + err.message }]);
    } finally {
      setSending(false);
    }
  };

  const matchClass = (score) => {
    if (score >= 75) return 'match-high';
    if (score >= 50) return 'match-medium';
    return 'match-low';
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="container" style={{ paddingTop: '100px', textAlign: 'center' }}>
        <h2 className="heading-3">Job not found</h2>
        <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => navigate('/')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  const applyUrl = getApplyUrl(job.apply_url);
  const meta = analysis?.metadata || {};
  const quals = analysis?.qualifications || {};
  const comp = analysis?.compensation || {};
  const hiring = analysis?.hiring_process || {};
  const quickQuestions = [
    'Am I a good fit for this role?',
    'What skills am I missing for this job?',
    'How should I prepare for this interview?',
    'Write a short cover note for this role'
  ];

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '48px' }}>
      {/* Navbar with top Apply link */}
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <span className="navbar-brand" style={{ fontSize: '20px' }}>Job Details</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button className="btn btn-secondary btn-sm" onClick={toggleWatchlist}>
            <Heart size={16} fill={job.is_watchlisted ? '#ef4444' : 'none'} color={job.is_watchlisted ? '#ef4444' : '#475569'} />
            {job.is_watchlisted ? 'Saved' : 'Save'}
          </button>
          {applyUrl && (
            <a
              href={applyUrl}
              onClick={(e) => handleApplyClick(e, applyUrl)}
              className="btn btn-primary btn-sm"
            >
              <ExternalLink size={14} /> Apply Now
            </a>
          )}
        </div>
      </nav>

      {/* Main 2-column layout: Left = Structured AI Job Breakdown, Right = AI Chat */}
      <div
        className="container"
        style={{
          paddingTop: '92px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '24px',
          alignItems: 'start'
        }}
      >
        {/* Left: Structured Job Details */}
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '16px' }}>
            <div>
              <h1 className="heading-2" style={{ fontSize: '26px', marginBottom: '6px' }}>
                {meta.standard_title || job.job_title}
              </h1>
              <p style={{ fontWeight: 600, fontSize: '16px', color: '#6366f1' }}>
                <Building2 size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                {job.company_name}
              </p>
            </div>
            <div className={`match-score ${matchClass(job.match_score)}`} style={{ flexShrink: 0 }}>
              {job.match_score}
            </div>
          </div>

          {/* 1. Basic Job Metadata */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            {(meta.work_mode_location || job.location) && (
              <span className="badge badge-outline">
                <MapPin size={12} style={{ marginRight: '4px' }} /> {meta.work_mode_location || job.location}
              </span>
            )}
            {(meta.employment_type || job.job_type) && (
              <span className="badge badge-outline">
                <Briefcase size={12} style={{ marginRight: '4px' }} /> {meta.employment_type || job.job_type}
              </span>
            )}
            {meta.experience_level && (
              <span className="badge badge-primary">Exp: {meta.experience_level}</span>
            )}
            {meta.openings_and_joining && (
              <span className="badge badge-outline">Joining: {meta.openings_and_joining}</span>
            )}
            {(comp.salary_range || job.salary) && (
              <span className="badge badge-success">
                <IndianRupee size={12} style={{ marginRight: '4px' }} /> {comp.salary_range || job.salary}
              </span>
            )}
            {job.source && (
              <span className="badge badge-outline">Source: {job.source}</span>
            )}
          </div>

          {/* Opening & Closing Dates */}
          <div className="glass-sm" style={{ padding: '12px 16px', marginBottom: '20px', display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '13px' }}>
            <span>
              <Clock size={14} style={{ verticalAlign: 'middle', marginRight: '6px', color: '#6366f1' }} />
              <strong>Opened:</strong>{' '}
              {job.posted_date
                ? new Date(job.posted_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                : new Date(job.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            {(hiring.deadline || job.closing_date) && (
              <span style={{ color: '#dc2626', fontWeight: 600 }}>
                <strong>Closes:</strong>{' '}
                {job.closing_date
                  ? new Date(job.closing_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : hiring.deadline}
              </span>
            )}
          </div>

          {/* AI Match Reason */}
          {job.match_reason && (
            <div style={{ fontSize: '13px', color: '#92400e', background: 'rgba(245, 158, 11, 0.08)', padding: '12px 16px', borderRadius: '10px', marginBottom: '20px' }}>
              <strong>💡 AI Match Analysis:</strong> {job.match_reason}
            </div>
          )}

          {analyzing && (
            <div className="glass-sm" style={{ padding: '14px 16px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="spinner" style={{ width: '18px', height: '18px' }} />
              <span className="text-2">AI is extracting structured role details...</span>
            </div>
          )}

          {/* 2. Company Overview */}
          {analysis?.company_overview && (
            <div style={{ marginBottom: '20px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#4f46e5' }}>Company Overview</h3>
              <p style={{ fontSize: '14px', lineHeight: 1.7, color: '#334155' }}>{analysis.company_overview}</p>
            </div>
          )}

          {/* 3. Role Summary */}
          {analysis?.role_summary && (
            <div style={{ marginBottom: '20px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#4f46e5' }}>Role Summary</h3>
              <p style={{ fontSize: '14px', lineHeight: 1.7, color: '#334155' }}>{analysis.role_summary}</p>
            </div>
          )}

          {/* 4. Key Responsibilities */}
          {analysis?.responsibilities?.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#4f46e5' }}>Key Responsibilities</h3>
              <ul style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: '#334155', lineHeight: 1.6 }}>
                {analysis.responsibilities.map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            </div>
          )}

          {/* 5. Qualifications & Skills (Must-Have vs Good-to-Have) */}
          {(quals.must_have?.length > 0 || quals.good_to_have?.length > 0) && (
            <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', color: '#4f46e5' }}>Qualifications & Skills</h3>
              {quals.must_have?.length > 0 && (
                <div className="glass-sm" style={{ padding: '14px 16px' }}>
                  <p style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={15} style={{ color: '#10b981' }} /> Must-Have (Required)
                  </p>
                  <ul style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px', color: '#334155' }}>
                    {quals.must_have.map((m, idx) => <li key={idx}>{m}</li>)}
                  </ul>
                </div>
              )}
              {quals.good_to_have?.length > 0 && (
                <div className="glass-sm" style={{ padding: '14px 16px' }}>
                  <p style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Award size={15} style={{ color: '#6366f1' }} /> Good-to-Have (Preferred)
                  </p>
                  <ul style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px', color: '#334155' }}>
                    {quals.good_to_have.map((g, idx) => <li key={idx}>{g}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* 6. Compensation & Benefits */}
          {(comp.salary_range || comp.perks?.length > 0) && (
            <div style={{ marginBottom: '20px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#4f46e5' }}>Compensation & Benefits</h3>
              {comp.salary_range && (
                <p style={{ fontSize: '14px', fontWeight: 600, color: '#047857', marginBottom: '6px' }}>
                  Salary / CTC: {comp.salary_range}
                </p>
              )}
              {comp.perks?.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {comp.perks.map((p, idx) => <span key={idx} className="badge badge-success">{p}</span>)}
                </div>
              )}
            </div>
          )}

          {/* 7. Hiring Process & How to Apply */}
          {(hiring.selection_rounds?.length > 0 || hiring.application_instructions) && (
            <div style={{ marginBottom: '20px' }}>
              <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={16} /> Hiring Process & How to Apply
              </h3>
              {hiring.selection_rounds?.length > 0 && (
                <p style={{ fontSize: '14px', color: '#334155', marginBottom: '6px' }}>
                  <strong>Rounds:</strong> {hiring.selection_rounds.join(' → ')}
                </p>
              )}
              {hiring.application_instructions && (
                <p style={{ fontSize: '14px', color: '#334155' }}>{hiring.application_instructions}</p>
              )}
            </div>
          )}

          {/* Full Original Description */}
          <div style={{ marginBottom: '24px' }}>
            <h3 className="heading-3" style={{ fontSize: '16px', marginBottom: '8px', color: '#64748b' }}>Full Posting Text</h3>
            <p style={{ fontSize: '13px', lineHeight: 1.7, color: '#475569', whiteSpace: 'pre-wrap' }}>
              {job.description || 'No detailed description provided by the source.'}
            </p>
          </div>

          {/* Bottom Apply link */}
          <div style={{ display: 'flex', gap: '12px', paddingTop: '20px', borderTop: '1px solid rgba(148, 163, 184, 0.2)' }}>
            {applyUrl && (
              <a
                href={applyUrl}
                onClick={(e) => handleApplyClick(e, applyUrl)}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                <ExternalLink size={16} /> Apply for this Role
              </a>
            )}
            <button className="btn btn-secondary" onClick={toggleWatchlist}>
              <Heart size={16} fill={job.is_watchlisted ? '#ef4444' : 'none'} color={job.is_watchlisted ? '#ef4444' : '#475569'} />
              {job.is_watchlisted ? 'Saved' : 'Watchlist'}
            </button>
          </div>
        </div>

        {/* Right: AI Career Assistant for this Job */}
        <div className="card" style={{ padding: '24px', position: 'sticky', top: '88px', display: 'flex', flexDirection: 'column', height: '78vh' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Sparkles size={18} color="white" />
            </div>
            <div>
              <h3 style={{ fontWeight: 700, fontSize: '16px' }}>Ask AI About This Role</h3>
              <p className="text-3">Compare with your resume & clarify any doubts</p>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px', marginBottom: '14px' }}>
            {messages.length === 0 ? (
              <div style={{ padding: '12px 0' }}>
                <p className="text-2" style={{ marginBottom: '12px', color: '#64748b' }}>
                  Have questions about <strong>{job.job_title}</strong>? Tap a quick question or ask anything:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {quickQuestions.map(q => (
                    <button
                      key={q}
                      type="button"
                      className="filter-chip"
                      style={{ textAlign: 'left' }}
                      onClick={() => sendMessage(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={`chat-message ${m.role}`} style={{ marginBottom: '10px' }}>
                  <div className="chat-bubble" style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                </div>
              ))
            )}
            {sending && (
              <div className="chat-message assistant">
                <div className="chat-bubble">Thinking...</div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              className="input"
              placeholder="Ask AI about this job..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => sendMessage()}
              disabled={sending || !input.trim()}
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
