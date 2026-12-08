import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import { ArrowLeft, User, Mail, Phone, GraduationCap, Building, Save, Edit2, X, Key, FileText } from 'lucide-react';

export default function Profile() {
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);

  const [form, setForm] = useState({
    full_name: '', phone: '', user_type: 'engineering',
    course_name: '', department_name: '', college_name: '', cgpa: ''
  });

  useEffect(() => {
    api.get('/profiles/me').then(p => {
      setProfile(p);
      setForm({
        full_name: p.full_name || '',
        phone: p.phone || '',
        user_type: p.user_type || 'engineering',
        course_name: p.course_name || '',
        department_name: p.department_name || '',
        college_name: p.college_name || '',
        cgpa: p.cgpa || ''
      });
    }).catch(() => {});
  }, []);

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.put('/profiles/me', form);
      setProfile(updated);
      setEditing(false);
      alert('Profile updated successfully!');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { key: 'full_name', label: 'Full Name', icon: User, placeholder: 'Your full name' },
    { key: 'phone', label: 'Phone Number', icon: Phone, placeholder: '+91 98765 43210' },
    { key: 'user_type', label: 'I am a(n)', icon: User, type: 'select', options: ['engineering', 'doctor', 'law', 'other'] },
    { key: 'course_name', label: 'Course / Degree', icon: GraduationCap, placeholder: 'B.Tech, MBBS, LLB...' },
    { key: 'department_name', label: 'Department', icon: GraduationCap, placeholder: 'CSE, ECE, Mechanical...' },
    { key: 'college_name', label: 'College / University', icon: Building, placeholder: 'IIT, NIT, University...' },
    { key: 'cgpa', label: 'CGPA / Percentage', icon: GraduationCap, placeholder: '8.5/10 or 85%' }
  ];

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <span className="navbar-brand" style={{ fontSize: '22px' }}>My Profile</span>
        </div>
        <div>
          {editing ? (
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(false)}><X size={18} /></button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Edit2 size={16} /> Edit
            </button>
          )}
        </div>
      </nav>

      <div className="container" style={{ paddingTop: '96px', maxWidth: '720px' }}>
        {/* Avatar */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '96px', height: '96px', borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px', fontSize: '36px', fontWeight: 700, color: 'white',
            boxShadow: '0 8px 32px rgba(99, 102, 241, 0.3)'
          }}>
            {form.full_name?.[0] || user?.email?.[0] || 'U'}
          </div>
          <h2 className="heading-3">{form.full_name || 'Your Name'}</h2>
          <p className="text-2" style={{ color: '#64748b' }}>{user?.email}</p>
        </div>

        {/* Profile fields */}
        <div className="card" style={{ padding: '32px' }}>
          <h3 className="heading-3" style={{ marginBottom: '24px' }}>Personal & Education Details</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {fields.map(f => {
              const Icon = f.icon;
              return (
                <div key={f.key}>
                  <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Icon size={14} /> {f.label}
                  </label>
                  {editing ? (
                    f.type === 'select' ? (
                      <select className="input" value={form[f.key]}
                        onChange={e => update(f.key, e.target.value)}>
                        {f.options.map(o => <option key={o} value={o} style={{ textTransform: 'capitalize' }}>{o}</option>)}
                      </select>
                    ) : (
                      <input className="input" value={form[f.key]}
                        onChange={e => update(f.key, e.target.value)}
                        placeholder={f.placeholder}
                        style={{ textTransform: f.key === 'full_name' ? 'none' : 'none' }} />
                    )
                  ) : (
                    <p style={{
                      padding: '12px 16px', background: 'rgba(148, 163, 184, 0.08)',
                      borderRadius: '10px', fontSize: '15px', color: form[f.key] ? '#1e293b' : '#94a3b8'
                    }}>
                      {form[f.key] || 'Not set'}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Resume section */}
        <div className="card" style={{ padding: '32px', marginTop: '24px' }}>
          <h3 className="heading-3" style={{ marginBottom: '16px' }}>
            <FileText size={20} style={{ color: '#6366f1', marginRight: '8px', verticalAlign: 'middle' }} />
            Resume
          </h3>
          {profile?.resume_text ? (
            <div>
              <p className="text-2" style={{ marginBottom: '12px' }}>
                ✓ Resume uploaded and analyzed. AI has extracted your skills and experience.
              </p>
              <button className="btn btn-secondary" onClick={() => navigate('/resume')}>
                View Full Resume
              </button>
            </div>
          ) : (
            <p className="text-2" style={{ color: '#94a3b8' }}>
              No resume uploaded. Upload one during onboarding or in the dashboard.
            </p>
          )}
        </div>

        {/* AI Keys status */}
        <div className="card" style={{ padding: '32px', marginTop: '24px' }}>
          <h3 className="heading-3" style={{ marginBottom: '16px' }}>
            <Key size={20} style={{ color: '#f59e0b', marginRight: '8px', verticalAlign: 'middle' }} />
            AI API Keys
          </h3>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <span className={`badge ${profile?.api_keys?.gemini ? 'badge-success' : 'badge-outline'}`}>
              Gemini: {profile?.api_keys?.gemini ? 'Connected ✓' : 'Not set'}
            </span>
            <span className={`badge ${profile?.api_keys?.groq ? 'badge-success' : 'badge-outline'}`}>
              Groq: {profile?.api_keys?.groq ? 'Connected ✓' : 'Not set'}
            </span>
          </div>
          <p className="text-3" style={{ marginTop: '12px' }}>
            Update your API keys in the onboarding flow or contact support.
          </p>
        </div>
      </div>
    </div>
  );
}
