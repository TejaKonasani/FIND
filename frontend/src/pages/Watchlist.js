import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../App';
import { ArrowLeft, Heart, ExternalLink, Clock, Building2, Calendar } from 'lucide-react';

export default function Watchlist() {
  const navigate = useNavigate();
  const api = useApi();
  const [stats, setStats] = useState({ total: 0, byMonth: {} });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/jobs?filter=watchlist&limit=100'),
      api.get('/jobs/watchlist/stats')
    ]).then(([j, s]) => {
      setJobs(j.jobs || []);
      setStats(s);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <span className="navbar-brand" style={{ fontSize: '22px' }}>
            <Heart size={22} style={{ color: '#ef4444', marginRight: '8px' }} fill="#ef4444" />
            Watchlist
          </span>
        </div>
      </nav>

      <div className="container" style={{ paddingTop: '96px', maxWidth: '900px' }}>
        {/* Stats */}
        <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '16px',
              background: 'linear-gradient(135deg, #ef4444, #f87171)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Heart size={28} color="white" fill="white" />
            </div>
            <div>
              <h2 className="heading-2" style={{ fontSize: '28px' }}>{stats.total}</h2>
              <p className="text-2" style={{ color: '#64748b' }}>Saved opportunities</p>
            </div>
          </div>
        </div>

        {/* By month breakdown */}
        {Object.keys(stats.byMonth || {}).length > 0 && (
          <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
            <h3 className="heading-3" style={{ marginBottom: '16px' }}>Saved by Month</h3>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              {Object.entries(stats.byMonth).map(([month, monthJobs]) => (
                <div key={month} className="glass-sm" style={{ padding: '12px 20px' }}>
                  <p style={{ fontWeight: 700, fontSize: '15px' }}>{month}</p>
                  <p className="text-2" style={{ fontSize: '13px', color: '#6366f1' }}>{monthJobs.length} saved</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Job list */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
            <div className="spinner" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '60px 40px' }}>
            <Heart size={64} color="#cbd5e1" style={{ margin: '0 auto 16px' }} />
            <h3 className="heading-3" style={{ marginBottom: '8px' }}>Your watchlist is empty</h3>
            <p className="text-2" style={{ color: '#94a3b8', maxWidth: '400px', margin: '0 auto 20px' }}>
              Browse jobs and click the ❤️ icon to save opportunities you're interested in.
            </p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              Browse Jobs
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {jobs.map(job => (
              <div key={job.id} className="job-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontWeight: 700, fontSize: '17px', marginBottom: '4px' }}>{job.job_title}</h4>
                    <p style={{ fontWeight: 600, fontSize: '14px', color: '#6366f1' }}>
                      <Building2 size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                      {job.company_name}
                    </p>
                    <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
                      {job.location && (
                        <span className="badge badge-outline">
                          <Clock size={12} style={{ marginRight: '4px' }} /> {job.location}
                        </span>
                      )}
                      <span className="badge badge-outline" style={{ display: 'flex', alignItems: 'center' }}>
                        <Calendar size={12} style={{ marginRight: '4px' }} />
                        {new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                  <Heart size={24} color="#ef4444" fill="#ef4444" style={{ marginLeft: '12px' }} />
                </div>
                <a
                  href={job.apply_url?.startsWith('http') ? job.apply_url : `https://${job.apply_url}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const url = job.apply_url?.startsWith('http') ? job.apply_url : `https://${job.apply_url}`;
                    const win = window.open(url, '_blank', 'noopener,noreferrer');
                    if (!win || win.closed || typeof win.closed === 'undefined') {
                      window.location.assign(url);
                    }
                  }}
                  className="btn btn-primary" style={{ marginTop: '16px', width: '100%' }}>
                  <ExternalLink size={16} /> Apply Now
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
