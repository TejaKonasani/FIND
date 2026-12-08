import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import { ArrowLeft, Upload, FileText, RefreshCw, Check, X as XIcon } from 'lucide-react';

export default function ResumeView() {
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [parsed, setParsed] = useState(null);

  useEffect(() => {
    api.get('/profiles/me').then(p => {
      setProfile(p);
      setParsed(p.resume_parsed || null);
    }).catch(() => {});
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append('resume', file);
    try {
      const result = await api.post('/profiles/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setParsed(result.parsed);
      alert('Resume uploaded and analyzed successfully!');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderSection = (title, data, type = 'list') => {
    if (!data || (Array.isArray(data) && data.length === 0)) return null;
    return (
      <div style={{ marginBottom: '24px' }}>
        <h4 style={{ fontWeight: 700, fontSize: '15px', color: '#6366f1', marginBottom: '12px',
          textTransform: 'uppercase', letterSpacing: '0.5px' }}>{title}</h4>
        {type === 'list' ? (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {data.map((item, i) => (
              <span key={i} className="badge badge-primary" style={{ padding: '6px 14px' }}>
                {typeof item === 'object' ? JSON.stringify(item) : item}
              </span>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.map((item, i) => (
              <div key={i} className="glass-sm" style={{ padding: '14px 18px' }}>
                {item.title && <p style={{ fontWeight: 700, fontSize: '15px' }}>{item.title}</p>}
                {item.name && <p style={{ fontWeight: 700, fontSize: '15px' }}>{item.name}</p>}
                {item.company && <p className="text-2" style={{ color: '#6366f1' }}>{item.company}</p>}
                {item.institution && <p className="text-2" style={{ color: '#6366f1' }}>{item.institution}</p>}
                {item.duration && <p className="text-3" style={{ marginTop: '4px' }}>{item.duration}</p>}
                {item.year && <p className="text-3" style={{ marginTop: '4px' }}>{item.year}</p>}
                {item.description && <p className="text-2" style={{ marginTop: '6px' }}>{item.description}</p>}
                {item.technologies && (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {item.technologies.map((t, j) => (
                      <span key={j} className="badge badge-outline" style={{ fontSize: '11px' }}>{t}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <span className="navbar-brand" style={{ fontSize: '22px' }}>My Resume</span>
        </div>
        <button className="btn btn-secondary" onClick={() => document.getElementById('resume-upload2').click()}>
          <Upload size={16} style={{ marginRight: '6px' }} />
          {profile?.resume_text ? 'Replace' : 'Upload'}
          <input id="resume-upload2" type="file" accept=".pdf,.docx,.txt" style={{ display: 'none' }}
            onChange={handleUpload} />
        </button>
      </nav>

      <div className="container" style={{ paddingTop: '96px', maxWidth: '800px' }}>
        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '80px' }}>
            <div className="spinner" style={{ margin: '0 auto 16px' }} />
            <p className="text-2">Analyzing your resume with AI...</p>
          </div>
        ) : !profile?.resume_text ? (
          <div className="card" style={{ textAlign: 'center', padding: '80px 40px' }}>
            <FileText size={64} color="#cbd5e1" style={{ margin: '0 auto 16px' }} />
            <h3 className="heading-3" style={{ marginBottom: '8px' }}>No resume uploaded</h3>
            <p className="text-2" style={{ color: '#94a3b8', maxWidth: '400px', margin: '0 auto 24px' }}>
              Upload your resume (PDF, DOCX, or TXT) so AI can analyze your skills and suggest relevant opportunities.
            </p>
            <button className="btn btn-primary" onClick={() => document.getElementById('resume-upload2').click()}>
              <Upload size={18} style={{ marginRight: '8px' }} /> Upload Resume
            </button>
          </div>
        ) : (
          <>
            {/* Status */}
            <div className="card" style={{
              padding: '20px 24px', marginBottom: '24px',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0.04) 100%)',
              border: '1px solid rgba(16, 185, 129, 0.2)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Check size={24} color="#10b981" />
                <div>
                  <p style={{ fontWeight: 700, color: '#065f46' }}>Resume analyzed successfully</p>
                  <p className="text-2" style={{ fontSize: '13px', color: '#047857' }}>
                    AI has extracted your skills, experience, and suggested roles.
                  </p>
                </div>
              </div>
            </div>

            {/* Parsed data */}
            {parsed && (
              <div className="card" style={{ padding: '32px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                  <h2 className="heading-2">AI-Extracted Profile</h2>
                  <button className="btn btn-ghost" onClick={() => document.getElementById('resume-upload2').click()}>
                    <RefreshCw size={16} style={{ marginRight: '6px' }} /> Re-analyze
                  </button>
                </div>

                {renderSection('Skills', parsed.skills)}
                {renderSection('Strengths', parsed.strengths)}
                {renderSection('Education', parsed.education, 'detailed')}
                {renderSection('Experience', parsed.experience, 'detailed')}
                {renderSection('Projects', parsed.projects, 'detailed')}
                {renderSection('Certifications', parsed.certifications)}
                {renderSection('Suggested Roles', parsed.suggestedRoles)}

                {parsed.careerLevel && (
                  <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(99, 102, 241, 0.06)',
                    borderRadius: '12px' }}>
                    <p className="label" style={{ marginBottom: '4px' }}>Career Level</p>
                    <p style={{ fontWeight: 600, textTransform: 'capitalize' }}>{parsed.careerLevel}</p>
                  </div>
                )}

                {parsed.salaryExpectation && (
                  <div style={{ marginTop: '16px', padding: '16px', background: 'rgba(245, 158, 11, 0.06)',
                    borderRadius: '12px' }}>
                    <p className="label" style={{ marginBottom: '4px' }}>Salary Expectation</p>
                    <p style={{ fontWeight: 600 }}>{parsed.salaryExpectation}</p>
                  </div>
                )}
              </div>
            )}

            {/* Raw text toggle */}
            <details className="card" style={{ padding: '24px', marginTop: '24px' }}>
              <summary style={{ fontWeight: 600, cursor: 'pointer', color: '#6366f1' }}>
                View Raw Resume Text
              </summary>
              <pre style={{
                marginTop: '16px', padding: '16px', background: 'rgba(15, 23, 42, 0.03)',
                borderRadius: '12px', fontSize: '13px', whiteSpace: 'pre-wrap',
                maxHeight: '400px', overflow: 'auto', color: '#475569'
              }}>
                {profile.resume_text}
              </pre>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
