import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import { Sparkles, Upload, Check, ChevronRight, ChevronLeft, Key, FileText, User, GraduationCap, Building, TrendingUp } from 'lucide-react';

const STEPS = [
  { id: 'personal', title: 'Personal Info', icon: User },
  { id: 'education', title: 'Education', icon: GraduationCap },
  { id: 'resume', title: 'Resume', icon: FileText },
  { id: 'api', title: 'AI Keys', icon: Key },
  { id: 'preferences', title: 'Preferences', icon: TrendingUp }
];

export default function Onboarding() {
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    user_type: 'engineering',
    course_name: '',
    department_name: '',
    college_name: '',
    cgpa: '',
    gemini_key: '',
    groq_key: '',
    min_salary: '',
    preferred_locations: [],
    preferred_roles: [],
    custom_instructions: ''
  });

  const [locationInput, setLocationInput] = useState('');
  const [roleInput, setRoleInput] = useState('');

  useEffect(() => {
    if (user) {
      setForm(f => ({ ...f, email: user.email }));
      // Check if already onboarded
      api.get('/profiles/me').then(profile => {
        if (profile.full_name) {
          setForm(f => ({ ...f, ...profile }));
          navigate('/');
        }
      }).catch(() => {});
    }
  }, [user]);

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const addLocation = () => {
    if (locationInput.trim()) {
      update('preferred_locations', [...form.preferred_locations, locationInput.trim()]);
      setLocationInput('');
    }
  };

  const addRole = () => {
    if (roleInput.trim()) {
      update('preferred_roles', [...form.preferred_roles, roleInput.trim()]);
      setRoleInput('');
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('resume', file);

    try {
      await api.post('/profiles/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert('Resume uploaded and analyzed successfully!');
    } catch (err) {
      alert('Error uploading resume: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      // Save profile
      await api.put('/profiles/me', {
        full_name: form.full_name,
        phone: form.phone,
        user_type: form.user_type,
        course_name: form.course_name,
        department_name: form.department_name,
        college_name: form.college_name,
        cgpa: form.cgpa
      });

      // Save API keys
      if (form.gemini_key || form.groq_key) {
        await api.post('/profiles/api-keys', {
          gemini_key: form.gemini_key,
          groq_key: form.groq_key
        });
      }

      // Save preferences
      await api.post('/search/preferences', {
        min_salary: form.min_salary,
        preferred_locations: form.preferred_locations,
        preferred_roles: form.preferred_roles,
        custom_instructions: form.custom_instructions
      });

      navigate('/');
    } catch (err) {
      alert('Error saving profile: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return form.full_name && form.phone;
    if (step === 1) return form.course_name && form.department_name && form.college_name;
    if (step === 2) return true; // Resume optional
    if (step === 3) return form.gemini_key || form.groq_key;
    return true;
  };

  const renderStep = () => {
    switch (STEPS[step].id) {
      case 'personal':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>Let's get to know you</h2>
            <p className="text-2" style={{ marginBottom: '24px' }}>This helps AI find the best opportunities for you.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label className="label">Full Name</label>
                <input className="input" placeholder="e.g. Teja Konasani" value={form.full_name}
                  onChange={e => update('full_name', e.target.value)} />
              </div>
              <div>
                <label className="label">Phone Number</label>
                <input className="input" placeholder="+91 98765 43210" value={form.phone}
                  onChange={e => update('phone', e.target.value)} />
              </div>
              <div>
                <label className="label">I am a(n)</label>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {['engineering', 'doctor', 'law', 'other'].map(type => (
                    <button key={type}
                      className={`filter-chip ${form.user_type === type ? 'active' : ''}`}
                      onClick={() => update('user_type', type)}
                      style={{ textTransform: 'capitalize' }}>
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 'education':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>Your Education</h2>
            <p className="text-2" style={{ marginBottom: '24px' }}>Tell us about your academic background.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label className="label">Course / Degree</label>
                <input className="input" placeholder="e.g. B.Tech, B.E, M.Tech, MBBS, LLB" value={form.course_name}
                  onChange={e => update('course_name', e.target.value)} />
              </div>
              <div>
                <label className="label">Department / Specialization</label>
                <input className="input" placeholder="e.g. CSE, ECE, Mechanical, IT" value={form.department_name}
                  onChange={e => update('department_name', e.target.value)} />
              </div>
              <div>
                <label className="label">College / University</label>
                <input className="input" placeholder="e.g. IIT Delhi, NIT Trichy" value={form.college_name}
                  onChange={e => update('college_name', e.target.value)} />
              </div>
              <div>
                <label className="label">CGPA / Percentage</label>
                <input className="input" placeholder="e.g. 8.5/10 or 85%" value={form.cgpa}
                  onChange={e => update('cgpa', e.target.value)} />
              </div>
            </div>
          </div>
        );

      case 'resume':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>Upload Your Resume</h2>
            <p className="text-2" style={{ marginBottom: '24px' }}>AI will analyze it to suggest the best roles.</p>
            
            <div className="glass-sm" style={{
              border: '2px dashed rgba(99, 102, 241, 0.3)',
              padding: '48px 24px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s ease'
            }}
              onClick={() => document.getElementById('resume-upload').click()}>
              <input id="resume-upload" type="file" accept=".pdf,.docx,.txt" style={{ display: 'none' }}
                onChange={handleResumeUpload} />
              {loading ? (
                <div className="spinner" style={{ margin: '0 auto 16px' }} />
              ) : (
                <>
                  <Upload size={48} color="#6366f1" style={{ margin: '0 auto 16px', display: 'block' }} />
                  <p style={{ fontWeight: 600, color: '#1e293b', marginBottom: '8px' }}>
                    Click to upload your resume
                  </p>
                  <p style={{ fontSize: '13px', color: '#94a3b8' }}>
                    PDF, DOCX, or TXT (max 10MB)
                  </p>
                </>
              )}
            </div>
            <p className="text-3" style={{ marginTop: '16px', textAlign: 'center' }}>
              Resume analysis helps AI understand your skills and suggest relevant opportunities.
            </p>
          </div>
        );

      case 'api':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>AI API Keys</h2>
            <p className="text-2" style={{ marginBottom: '24px' }}>
              Add your Gemini and/or Groq API keys. AI uses these to search and analyze opportunities.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label className="label">Google Gemini API Key</label>
                <input className="input" type="password" placeholder="AIza..." value={form.gemini_key}
                  onChange={e => update('gemini_key', e.target.value)} />
                <p className="text-3" style={{ marginTop: '6px' }}>
                  Get free key at{' '}
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer"
                    style={{ color: '#6366f1' }}>aistudio.google.com/apikey</a>
                </p>
              </div>
              <div>
                <label className="label">Groq API Key</label>
                <input className="input" type="password" placeholder="gsk_..." value={form.groq_key}
                  onChange={e => update('groq_key', e.target.value)} />
                <p className="text-3" style={{ marginTop: '6px' }}>
                  Get free key at{' '}
                  <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer"
                    style={{ color: '#6366f1' }}>console.groq.com/keys</a>
                </p>
              </div>
            </div>
            
            <div style={{
              marginTop: '20px',
              padding: '16px',
              background: 'rgba(245, 158, 11, 0.08)',
              borderRadius: '12px',
              border: '1px solid rgba(245, 158, 11, 0.2)',
              fontSize: '13px',
              color: '#92400e'
            }}>
              <strong>💡 Token-saving tip:</strong> Add both keys. FIND automatically switches to the other when one hits its free limit.
            </div>
          </div>
        );

      case 'preferences':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>Search Preferences</h2>
            <p className="text-2" style={{ marginBottom: '24px' }}>
              Tell AI what you're looking for. You can change these anytime.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label className="label">Minimum Salary (optional)</label>
                <input className="input" placeholder="e.g. 3 LPA, 20000/month" value={form.min_salary}
                  onChange={e => update('min_salary', e.target.value)} />
              </div>
              
              <div>
                <label className="label">Preferred Locations</label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                  <input className="input" placeholder="e.g. Bangalore, Remote" value={locationInput}
                    onChange={e => setLocationInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addLocation())} />
                  <button className="btn btn-primary btn-sm" onClick={addLocation}>Add</button>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {form.preferred_locations.map((loc, i) => (
                    <span key={i} className="badge badge-primary" style={{ cursor: 'pointer' }}
                      onClick={() => update('preferred_locations', form.preferred_locations.filter((_, j) => j !== i))}>
                      {loc} ✕
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Preferred Roles</label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                  <input className="input" placeholder="e.g. Data Analyst, Frontend Developer" value={roleInput}
                    onChange={e => setRoleInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addRole())} />
                  <button className="btn btn-primary btn-sm" onClick={addRole}>Add</button>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {form.preferred_roles.map((role, i) => (
                    <span key={i} className="badge badge-accent" style={{ cursor: 'pointer' }}
                      onClick={() => update('preferred_roles', form.preferred_roles.filter((_, j) => j !== i))}>
                      {role} ✕
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Custom Instructions for AI</label>
                <textarea className="input" rows={3} placeholder="e.g. Only show paid internships, prefer remote work, avoid sales roles..."
                  value={form.custom_instructions}
                  onChange={e => update('custom_instructions', e.target.value)}
                  style={{ resize: 'vertical' }} />
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 20px 40px' }}>
      <div className="glass" style={{ maxWidth: '600px', width: '100%', padding: '40px' }}>
        {/* Progress */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '32px', position: 'relative' }}>
          <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '2px', background: 'rgba(99, 102, 241, 0.15)', transform: 'translateY(-50%)' }} />
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = i === step;
            const done = i < step;
            return (
              <div key={s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', zIndex: 1, flex: 1 }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: done ? 'linear-gradient(135deg, #10b981, #059669)' :
                    active ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(148, 163, 184, 0.2)',
                  color: 'white',
                  transition: 'all 0.3s ease'
                }}>
                  {done ? <Check size={18} /> : <Icon size={18} />}
                </div>
                <span style={{ fontSize: '11px', fontWeight: 600, color: active ? '#6366f1' : '#94a3b8' }}>
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Step content */}
        <div style={{ minHeight: '280px' }}>
          {renderStep()}
        </div>

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '32px', paddingTop: '24px', borderTop: '1px solid rgba(148, 163, 184, 0.2)' }}>
          <button className="btn btn-ghost" onClick={() => setStep(s => s - 1)} disabled={step === 0}>
            <ChevronLeft size={18} /> Back
          </button>
          
          {step < STEPS.length - 1 ? (
            <button className="btn btn-primary" onClick={() => setStep(s => s + 1)} disabled={!canProceed()}>
              Next <ChevronRight size={18} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={saveProfile} disabled={saving}>
              {saving ? <div className="spinner" style={{ width: '20px', height: '20px' }} /> : (
                <>Finish <Check size={18} /></>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
