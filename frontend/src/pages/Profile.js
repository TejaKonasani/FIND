import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import {
  ArrowLeft, GraduationCap, Save, Edit2, X, Key, FileText,
  Wrench, TrendingUp, Plus
} from 'lucide-react';
import {
  COURSES, BRANCHES_BY_STREAM, GRADUATION_YEARS, GRADUATION_STATUSES,
  EXPERIENCE_LEVELS, SKILLS_BY_CATEGORY, CERTIFICATIONS, SOFT_SKILLS,
  LANGUAGES, TARGET_ROLES_BY_STREAM, LOCATIONS, JOB_TYPES, WORK_MODES,
  INDUSTRIES, SALARY_PRESETS, JOINING_OPTIONS
} from '../data/careerCatalog';

export default function Profile() {
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [keyStatus, setKeyStatus] = useState({ gemini: false, groq: false });
  const [geminiKey, setGeminiKey] = useState('');
  const [groqKey, setGroqKey] = useState('');
  const [savingKeys, setSavingKeys] = useState(false);
  const [skillCategory, setSkillCategory] = useState('Software & Web');
  const [customSkill, setCustomSkill] = useState('');
  const [customRole, setCustomRole] = useState('');
  const [customLocation, setCustomLocation] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    user_type: 'engineering',
    course_name: '',
    department_name: '',
    college_name: '',
    graduation_year: '2026',
    graduation_status: 'Current Student',
    cgpa: '',
    experience_level: 'Fresher (0 Years)',
    skills: [],
    certifications: [],
    soft_skills: [],
    languages: []
  });

  const [prefs, setPrefs] = useState({
    preferred_roles: [],
    preferred_locations: [],
    job_types: [],
    modes: [],
    preferred_industries: [],
    min_salary: 'Any / Market Standard',
    joining_availability: 'Immediate'
  });

  useEffect(() => {
    api.get('/profiles/me').then(p => {
      setProfile(p);
      setForm({
        full_name: p.full_name || '',
        user_type: p.user_type || 'engineering',
        course_name: p.course_name || '',
        department_name: p.department_name || '',
        college_name: p.college_name || '',
        graduation_year: p.graduation_year || '2026',
        graduation_status: p.graduation_status || 'Current Student',
        cgpa: p.cgpa || '',
        experience_level: p.experience_level || 'Fresher (0 Years)',
        skills: p.skills || [],
        certifications: p.certifications || [],
        soft_skills: p.soft_skills || [],
        languages: p.languages || []
      });
    }).catch(() => {});

    api.get('/search/preferences').then(pr => {
      if (pr && Object.keys(pr).length > 0) {
        setPrefs({
          preferred_roles: pr.preferred_roles || [],
          preferred_locations: pr.preferred_locations || [],
          job_types: pr.job_types || [],
          modes: pr.modes || [],
          preferred_industries: pr.preferred_industries || [],
          min_salary: pr.min_salary || 'Any / Market Standard',
          joining_availability: pr.joining_availability || 'Immediate'
        });
      }
    }).catch(() => {});

    api.get('/profiles/api-keys/status').then(setKeyStatus).catch(() => {});
  }, []);

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }));
  const updatePref = (field, value) => setPrefs(p => ({ ...p, [field]: value }));

  const toggleFormArray = (field, item) => {
    setForm(f => ({
      ...f,
      [field]: f[field].includes(item) ? f[field].filter(x => x !== item) : [...f[field], item]
    }));
  };

  const togglePrefArray = (field, item) => {
    setPrefs(p => ({
      ...p,
      [field]: p[field].includes(item) ? p[field].filter(x => x !== item) : [...p[field], item]
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const headline = `${form.course_name || 'Student'} ${form.department_name || ''} (${form.graduation_status}) | ${form.skills.slice(0, 4).join(', ')}`.trim();
      const updated = await api.put('/profiles/me', { ...form, headline });
      await api.post('/search/preferences', prefs);
      setProfile(updated);
      setEditing(false);
      alert('Profile & preferences updated! AI will now use your latest details.');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveKeys = async () => {
    if (!geminiKey && !groqKey) return;
    setSavingKeys(true);
    try {
      await api.post('/profiles/api-keys', {
        ...(geminiKey ? { gemini_key: geminiKey } : {}),
        ...(groqKey ? { groq_key: groqKey } : {})
      });
      const status = await api.get('/profiles/api-keys/status');
      setKeyStatus(status);
      setGeminiKey('');
      setGroqKey('');
      alert('API keys updated!');
    } catch (err) {
      alert('Error updating keys: ' + err.message);
    } finally {
      setSavingKeys(false);
    }
  };

  const branches = BRANCHES_BY_STREAM[form.user_type] || BRANCHES_BY_STREAM.other;
  const rolePresets = TARGET_ROLES_BY_STREAM[form.user_type] || TARGET_ROLES_BY_STREAM.other;

  const renderBadgeList = (items, emptyText = 'Not set') => (
    items && items.length > 0 ? (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {items.map(item => (
          <span key={item} className="badge badge-primary" style={{ padding: '6px 12px' }}>{item}</span>
        ))}
      </div>
    ) : (
      <p className="text-3" style={{ color: '#94a3b8' }}>{emptyText}</p>
    )
  );

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <span className="navbar-brand" style={{ fontSize: '22px' }}>My Profile</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {editing ? (
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(false)}><X size={18} /></button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Save All'}
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Edit2 size={16} /> Edit Profile
            </button>
          )}
        </div>
      </nav>

      <div className="container" style={{ paddingTop: '96px', maxWidth: '780px' }}>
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
          {profile?.headline && <p className="text-3" style={{ marginTop: '6px', color: '#6366f1' }}>{profile.headline}</p>}
        </div>

        {/* Education */}
        <div className="card" style={{ padding: '32px' }}>
          <h3 className="heading-3" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GraduationCap size={20} style={{ color: '#6366f1' }} /> Education & Academic Background
          </h3>

          {editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label className="label">Full Name</label>
                <input className="input" value={form.full_name} onChange={e => update('full_name', e.target.value)} />
              </div>

              <div>
                <label className="label">Course / Degree</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {COURSES.map(c => (
                    <button key={c.label} type="button"
                      className={`filter-chip ${form.course_name === c.label ? 'active' : ''}`}
                      onClick={() => { update('course_name', c.label); update('user_type', c.stream); }}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Branch / Specialization</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {branches.map(b => (
                    <button key={b} type="button"
                      className={`filter-chip ${form.department_name === b ? 'active' : ''}`}
                      onClick={() => update('department_name', b)}>
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label className="label">Graduation Year</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {GRADUATION_YEARS.map(y => (
                      <button key={y} type="button"
                        className={`filter-chip ${form.graduation_year === y ? 'active' : ''}`}
                        onClick={() => update('graduation_year', y)}>
                        {y}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label">Status</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {GRADUATION_STATUSES.map(s => (
                      <button key={s} type="button"
                        className={`filter-chip ${form.graduation_status === s ? 'active' : ''}`}
                        onClick={() => update('graduation_status', s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label className="label">College / University</label>
                  <input className="input" value={form.college_name} onChange={e => update('college_name', e.target.value)} />
                </div>
                <div>
                  <label className="label">CGPA / Percentage</label>
                  <input className="input" value={form.cgpa} onChange={e => update('cgpa', e.target.value)} />
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div><label className="label">Course</label><p>{form.course_name || 'Not set'}</p></div>
              <div><label className="label">Branch</label><p>{form.department_name || 'Not set'}</p></div>
              <div><label className="label">Graduation</label><p>{form.graduation_year} ({form.graduation_status})</p></div>
              <div><label className="label">College</label><p>{form.college_name || 'Not set'}</p></div>
              <div><label className="label">CGPA / Score</label><p>{form.cgpa || 'Not set'}</p></div>
              <div><label className="label">Experience</label><p>{form.experience_level}</p></div>
            </div>
          )}
        </div>

        {/* Skills & Practical Knowledge */}
        <div className="card" style={{ padding: '32px', marginTop: '24px' }}>
          <h3 className="heading-3" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Wrench size={20} style={{ color: '#6366f1' }} /> Skills, Certifications & Languages
          </h3>

          {editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label className="label">Experience Level</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {EXPERIENCE_LEVELS.map(exp => (
                    <button key={exp} type="button"
                      className={`filter-chip ${form.experience_level === exp ? 'active' : ''}`}
                      onClick={() => update('experience_level', exp)}>
                      {exp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Technical Skills ({form.skills.length})</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {Object.keys(SKILLS_BY_CATEGORY).map(cat => (
                    <button key={cat} type="button"
                      className={`badge ${skillCategory === cat ? 'badge-primary' : 'badge-outline'}`}
                      style={{ cursor: 'pointer', border: '1px solid rgba(99,102,241,0.3)' }}
                      onClick={() => setSkillCategory(cat)}>
                      {cat}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {SKILLS_BY_CATEGORY[skillCategory].map(sk => (
                    <button key={sk} type="button"
                      className={`filter-chip ${form.skills.includes(sk) ? 'active' : ''}`}
                      onClick={() => toggleFormArray('skills', sk)}>
                      {sk}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className="input" placeholder="Add custom skill..." value={customSkill}
                    onChange={e => setCustomSkill(e.target.value)} />
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    if (customSkill.trim() && !form.skills.includes(customSkill.trim())) {
                      update('skills', [...form.skills, customSkill.trim()]);
                      setCustomSkill('');
                    }
                  }}><Plus size={16} /></button>
                </div>
              </div>

              <div>
                <label className="label">Certifications</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {CERTIFICATIONS.map(c => (
                    <button key={c} type="button"
                      className={`filter-chip ${form.certifications.includes(c) ? 'active' : ''}`}
                      onClick={() => toggleFormArray('certifications', c)}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Soft Skills</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {SOFT_SKILLS.map(s => (
                    <button key={s} type="button"
                      className={`filter-chip ${form.soft_skills.includes(s) ? 'active' : ''}`}
                      onClick={() => toggleFormArray('soft_skills', s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Languages</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {LANGUAGES.map(l => (
                    <button key={l} type="button"
                      className={`filter-chip ${form.languages.includes(l) ? 'active' : ''}`}
                      onClick={() => toggleFormArray('languages', l)}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div><label className="label">Technical Skills</label>{renderBadgeList(form.skills)}</div>
              <div><label className="label">Certifications</label>{renderBadgeList(form.certifications)}</div>
              <div><label className="label">Soft Skills</label>{renderBadgeList(form.soft_skills)}</div>
              <div><label className="label">Languages</label>{renderBadgeList(form.languages)}</div>
            </div>
          )}
        </div>

        {/* Career Preferences */}
        <div className="card" style={{ padding: '32px', marginTop: '24px' }}>
          <h3 className="heading-3" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={20} style={{ color: '#6366f1' }} /> Job & Career Preferences
          </h3>

          {editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label className="label">Target Roles</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {rolePresets.map(r => (
                    <button key={r} type="button"
                      className={`filter-chip ${prefs.preferred_roles.includes(r) ? 'active' : ''}`}
                      onClick={() => togglePrefArray('preferred_roles', r)}>
                      {r}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className="input" placeholder="Add custom role..." value={customRole}
                    onChange={e => setCustomRole(e.target.value)} />
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    if (customRole.trim() && !prefs.preferred_roles.includes(customRole.trim())) {
                      updatePref('preferred_roles', [...prefs.preferred_roles, customRole.trim()]);
                      setCustomRole('');
                    }
                  }}><Plus size={16} /></button>
                </div>
              </div>

              <div>
                <label className="label">Preferred Locations</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {LOCATIONS.map(loc => (
                    <button key={loc} type="button"
                      className={`filter-chip ${prefs.preferred_locations.includes(loc) ? 'active' : ''}`}
                      onClick={() => togglePrefArray('preferred_locations', loc)}>
                      {loc}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className="input" placeholder="Add city..." value={customLocation}
                    onChange={e => setCustomLocation(e.target.value)} />
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    if (customLocation.trim() && !prefs.preferred_locations.includes(customLocation.trim())) {
                      updatePref('preferred_locations', [...prefs.preferred_locations, customLocation.trim()]);
                      setCustomLocation('');
                    }
                  }}><Plus size={16} /></button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label className="label">Job Types</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {JOB_TYPES.map(t => (
                      <button key={t} type="button"
                        className={`filter-chip ${prefs.job_types.includes(t) ? 'active' : ''}`}
                        onClick={() => togglePrefArray('job_types', t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label">Work Modes</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {WORK_MODES.map(m => (
                      <button key={m} type="button"
                        className={`filter-chip ${prefs.modes.includes(m) ? 'active' : ''}`}
                        onClick={() => togglePrefArray('modes', m)}>
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="label">Preferred Industries</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {INDUSTRIES.map(ind => (
                    <button key={ind} type="button"
                      className={`filter-chip ${prefs.preferred_industries.includes(ind) ? 'active' : ''}`}
                      onClick={() => togglePrefArray('preferred_industries', ind)}>
                      {ind}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label className="label">Expected Salary</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {SALARY_PRESETS.map(s => (
                      <button key={s} type="button"
                        className={`filter-chip ${prefs.min_salary === s ? 'active' : ''}`}
                        onClick={() => updatePref('min_salary', s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label">Joining Availability</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {JOINING_OPTIONS.map(j => (
                      <button key={j} type="button"
                        className={`filter-chip ${prefs.joining_availability === j ? 'active' : ''}`}
                        onClick={() => updatePref('joining_availability', j)}>
                        {j}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div><label className="label">Target Roles</label>{renderBadgeList(prefs.preferred_roles)}</div>
              <div><label className="label">Preferred Locations</label>{renderBadgeList(prefs.preferred_locations)}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div><label className="label">Job Types</label>{renderBadgeList(prefs.job_types)}</div>
                <div><label className="label">Work Modes</label>{renderBadgeList(prefs.modes)}</div>
                <div><label className="label">Expected Salary</label><p>{prefs.min_salary}</p></div>
                <div><label className="label">Joining</label><p>{prefs.joining_availability}</p></div>
              </div>
            </div>
          )}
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
            <button className="btn btn-secondary" onClick={() => navigate('/resume')}>
              Upload Resume
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
