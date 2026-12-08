import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import {
  Sparkles, Upload, Check, ChevronRight, ChevronLeft, Key,
  FileText, GraduationCap, Wrench, TrendingUp, Plus, X
} from 'lucide-react';
import {
  COURSES, BRANCHES_BY_STREAM, GRADUATION_YEARS, GRADUATION_STATUSES,
  GAP_YEARS, SCORE_PRESETS, EXPERIENCE_LEVELS, SKILLS_BY_CATEGORY,
  CERTIFICATIONS, SOFT_SKILLS, LANGUAGES, TARGET_ROLES_BY_STREAM,
  LOCATIONS, JOB_TYPES, WORK_MODES, INDUSTRIES, SALARY_PRESETS, JOINING_OPTIONS
} from '../data/careerCatalog';

const STEPS = [
  { id: 'education', title: 'Education', icon: GraduationCap },
  { id: 'skills', title: 'Skills & Exp', icon: Wrench },
  { id: 'resume', title: 'Resume', icon: FileText },
  { id: 'preferences', title: 'Preferences', icon: TrendingUp }
];

export default function Onboarding() {
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadedResume, setUploadedResume] = useState(null);

  const [form, setForm] = useState({
    full_name: user?.user_metadata?.full_name || '',
    user_type: 'engineering',
    course_name: '',
    department_name: '',
    college_name: '',
    graduation_year: '2026',
    graduation_status: 'Current Student',
    gap_years: 'None',
    cgpa: '',
    experience_level: 'Fresher (0 Years)',
    skills: [],
    certifications: [],
    projects: [],
    soft_skills: [],
    languages: ['English'],
    gemini_key: '',
    groq_key: '',
    preferred_roles: [],
    preferred_locations: ['Remote / WFH'],
    job_types: ['internship', 'full-time'],
    modes: ['remote', 'hybrid'],
    preferred_industries: [],
    min_salary: 'Any / Market Standard',
    joining_availability: 'Immediate',
    custom_instructions: ''
  });

  const [skillCategory, setSkillCategory] = useState('Software & Web');
  const [customSkill, setCustomSkill] = useState('');
  const [customBranch, setCustomBranch] = useState('');
  const [customCert, setCustomCert] = useState('');
  const [customRole, setCustomRole] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [projectDraft, setProjectDraft] = useState({ title: '', technologies: '', description: '' });

  useEffect(() => {
    if (user) {
      api.get('/profiles/me').then(profile => {
        if (profile.course_name && profile.department_name) {
          navigate('/');
        } else if (profile.full_name) {
          setForm(f => ({ ...f, full_name: profile.full_name }));
        }
      }).catch(() => {});
    }
  }, [user]);

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const toggleArrayItem = (field, item) => {
    setForm(f => {
      const list = f[field] || [];
      return {
        ...f,
        [field]: list.includes(item) ? list.filter(x => x !== item) : [...list, item]
      };
    });
  };

  const addCustomItem = (field, value, clearFn) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!form[field].includes(trimmed)) {
      update(field, [...form[field], trimmed]);
    }
    clearFn('');
  };

  const addProject = () => {
    if (!projectDraft.title.trim()) return;
    update('projects', [
      ...form.projects,
      {
        title: projectDraft.title.trim(),
        technologies: projectDraft.technologies.split(',').map(s => s.trim()).filter(Boolean),
        description: projectDraft.description.trim()
      }
    ]);
    setProjectDraft({ title: '', technologies: '', description: '' });
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(true);
    setUploadedResume(null);
    const formData = new FormData();
    formData.append('resume', file);

    try {
      const res = await api.post('/profiles/resume', formData);
      if (res.parsed?.skills?.length) {
        update('skills', Array.from(new Set([...form.skills, ...res.parsed.skills.slice(0, 12)])));
      }
      if (res.parsed?.suggestedRoles?.length) {
        update('preferred_roles', Array.from(new Set([...form.preferred_roles, ...res.parsed.suggestedRoles.slice(0, 5)])));
      }
      setUploadedResume({
        fileName: file.name,
        parsed: res.parsed || {},
        aiParsed: res.aiParsed
      });
    } catch (err) {
      alert('Error uploading resume: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    setStep(s => s + 1);
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const headline = `${form.course_name || 'Student'} ${form.department_name || ''} (${form.graduation_status}) | ${form.skills.slice(0, 4).join(', ')}`.trim();

      await api.put('/profiles/me', {
        full_name: form.full_name || user?.user_metadata?.full_name || 'FIND User',
        user_type: form.user_type,
        course_name: form.course_name,
        department_name: form.department_name,
        college_name: form.college_name,
        graduation_year: form.graduation_year,
        graduation_status: form.graduation_status,
        gap_years: form.gap_years,
        cgpa: form.cgpa,
        headline,
        experience_level: form.experience_level,
        skills: form.skills,
        certifications: form.certifications,
        projects: form.projects,
        soft_skills: form.soft_skills,
        languages: form.languages
      });

      if (form.gemini_key || form.groq_key) {
        await api.post('/profiles/api-keys', {
          gemini_key: form.gemini_key,
          groq_key: form.groq_key
        });
      }

      await api.post('/search/preferences', {
        min_salary: form.min_salary,
        preferred_locations: form.preferred_locations,
        preferred_roles: form.preferred_roles,
        job_types: form.job_types,
        modes: form.modes,
        preferred_industries: form.preferred_industries,
        joining_availability: form.joining_availability,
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
    if (loading) return false;
    if (step === 0) return Boolean(form.course_name && form.department_name);
    if (step === 1) return form.skills.length > 0;
    if (step === 2) return true; // Resume optional (disabled while loading)
    return true;
  };

  const branches = BRANCHES_BY_STREAM[form.user_type] || BRANCHES_BY_STREAM.other;
  const suggestedRoles = TARGET_ROLES_BY_STREAM[form.user_type] || TARGET_ROLES_BY_STREAM.other;

  const renderStep = () => {
    switch (STEPS[step].id) {
      case 'education':
        return (
          <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 className="heading-3" style={{ marginBottom: '6px' }}>Education & Academic Background</h2>
              <p className="text-2">Just tap to select — minimal typing needed.</p>
            </div>

            <div>
              <label className="label">Course / Degree *</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {COURSES.map(c => (
                  <button
                    key={c.label}
                    type="button"
                    className={`filter-chip ${form.course_name === c.label ? 'active' : ''}`}
                    onClick={() => {
                      update('course_name', c.label);
                      update('user_type', c.stream);
                      update('department_name', '');
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {form.course_name && (
              <div>
                <label className="label">Branch / Specialization *</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  {branches.map(b => (
                    <button
                      key={b}
                      type="button"
                      className={`filter-chip ${form.department_name === b ? 'active' : ''}`}
                      onClick={() => update('department_name', b)}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    className="input"
                    placeholder="Or type custom branch..."
                    value={customBranch}
                    onChange={e => setCustomBranch(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && customBranch.trim()) {
                        e.preventDefault();
                        update('department_name', customBranch.trim());
                        setCustomBranch('');
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      if (customBranch.trim()) {
                        update('department_name', customBranch.trim());
                        setCustomBranch('');
                      }
                    }}
                  >
                    Set
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label className="label">Graduation Year</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {GRADUATION_YEARS.map(y => (
                    <button
                      key={y}
                      type="button"
                      className={`filter-chip ${form.graduation_year === y ? 'active' : ''}`}
                      onClick={() => update('graduation_year', y)}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Current Status</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {GRADUATION_STATUSES.map(st => (
                    <button
                      key={st}
                      type="button"
                      className={`filter-chip ${form.graduation_status === st ? 'active' : ''}`}
                      onClick={() => update('graduation_status', st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(form.graduation_status === 'Graduated Earlier' || form.graduation_status === 'Gap Year') && (
              <div>
                <label className="label">Gap Years (if any)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {GAP_YEARS.map(g => (
                    <button
                      key={g}
                      type="button"
                      className={`filter-chip ${form.gap_years === g ? 'active' : ''}`}
                      onClick={() => update('gap_years', g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="label">Academic Score / CGPA (Optional)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                {SCORE_PRESETS.map(s => (
                  <button
                    key={s}
                    type="button"
                    className={`filter-chip ${form.cgpa === s ? 'active' : ''}`}
                    onClick={() => update('cgpa', s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <input
                className="input"
                placeholder="Or enter exact score (e.g. 8.5 CGPA or 85%)"
                value={form.cgpa}
                onChange={e => update('cgpa', e.target.value)}
              />
            </div>

            <div>
              <label className="label">College / University (Optional)</label>
              <input
                className="input"
                placeholder="e.g. JNTU Hyderabad, IIT, NIT, Delhi University..."
                value={form.college_name}
                onChange={e => update('college_name', e.target.value)}
              />
            </div>
          </div>
        );

      case 'skills':
        return (
          <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 className="heading-3" style={{ marginBottom: '6px' }}>Skills & Practical Knowledge</h2>
              <p className="text-2">Select at least 1 skill so AI can match your exact strengths.</p>
            </div>

            <div>
              <label className="label">Experience Level</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {EXPERIENCE_LEVELS.map(exp => (
                  <button
                    key={exp}
                    type="button"
                    className={`filter-chip ${form.experience_level === exp ? 'active' : ''}`}
                    onClick={() => update('experience_level', exp)}
                  >
                    {exp}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Core & Technical Skills * ({form.skills.length} selected)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {Object.keys(SKILLS_BY_CATEGORY).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    className={`badge ${skillCategory === cat ? 'badge-primary' : 'badge-outline'}`}
                    style={{ cursor: 'pointer', padding: '6px 12px', border: '1px solid rgba(99,102,241,0.3)' }}
                    onClick={() => setSkillCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                {SKILLS_BY_CATEGORY[skillCategory].map(sk => (
                  <button
                    key={sk}
                    type="button"
                    className={`filter-chip ${form.skills.includes(sk) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('skills', sk)}
                  >
                    {sk}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="Add any other skill..."
                  value={customSkill}
                  onChange={e => setCustomSkill(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomItem('skills', customSkill, setCustomSkill))}
                />
                <button type="button" className="btn btn-secondary" onClick={() => addCustomItem('skills', customSkill, setCustomSkill)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">Certifications & Training</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                {CERTIFICATIONS.map(cert => (
                  <button
                    key={cert}
                    type="button"
                    className={`filter-chip ${form.certifications.includes(cert) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('certifications', cert)}
                  >
                    {cert}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="Add another certification..."
                  value={customCert}
                  onChange={e => setCustomCert(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomItem('certifications', customCert, setCustomCert))}
                />
                <button type="button" className="btn btn-secondary" onClick={() => addCustomItem('certifications', customCert, setCustomCert)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">Projects or Internships (Optional)</label>
              <div className="glass-sm" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="Project / Internship Title (e.g. E-commerce App)"
                  value={projectDraft.title}
                  onChange={e => setProjectDraft(p => ({ ...p, title: e.target.value }))}
                />
                <input
                  className="input"
                  placeholder="Tools / Tech used (comma-separated, e.g. React, Python)"
                  value={projectDraft.technologies}
                  onChange={e => setProjectDraft(p => ({ ...p, technologies: e.target.value }))}
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    className="input"
                    placeholder="1-line summary of what you built"
                    value={projectDraft.description}
                    onChange={e => setProjectDraft(p => ({ ...p, description: e.target.value }))}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addProject}>Add</button>
                </div>
              </div>
              {form.projects.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                  {form.projects.map((p, idx) => (
                    <div key={idx} className="glass-sm" style={{ padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{p.title}</span>
                      <button type="button" className="btn-ghost" onClick={() => update('projects', form.projects.filter((_, i) => i !== idx))}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="label">Soft Skills</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {SOFT_SKILLS.map(s => (
                  <button
                    key={s}
                    type="button"
                    className={`filter-chip ${form.soft_skills.includes(s) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('soft_skills', s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Languages Spoken</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {LANGUAGES.map(l => (
                  <button
                    key={l}
                    type="button"
                    className={`filter-chip ${form.languages.includes(l) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('languages', l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'api':
        return (
          <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 className="heading-3" style={{ marginBottom: '6px' }}>Connect AI Keys</h2>
              <p className="text-2">Add at least one free AI key so FIND can rank jobs and parse your resume.</p>
            </div>

            <div>
              <label className="label">Google Gemini API Key</label>
              <input
                type="password"
                className="input"
                placeholder="Paste your Gemini API key..."
                value={form.gemini_key}
                onChange={e => update('gemini_key', e.target.value)}
              />
              <p className="text-3" style={{ marginTop: '6px' }}>
                Get free at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ color: '#6366f1' }}>aistudio.google.com/apikey</a>
              </p>
            </div>

            <div>
              <label className="label">Groq API Key (Fast Failover)</label>
              <input
                type="password"
                className="input"
                placeholder="gsk_..."
                value={form.groq_key}
                onChange={e => update('groq_key', e.target.value)}
              />
              <p className="text-3" style={{ marginTop: '6px' }}>
                Get free at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: '#6366f1' }}>console.groq.com/keys</a>
              </p>
            </div>
          </div>
        );

      case 'resume':
        return (
          <div className="animate-in">
            <h2 className="heading-3" style={{ marginBottom: '8px' }}>Upload Your Resume (Optional)</h2>
            <p className="text-2" style={{ marginBottom: '20px' }}>AI will extract your skills, projects, and suggested roles.</p>

            <input
              id="resume-upload"
              type="file"
              accept=".pdf,.docx,.txt"
              style={{ display: 'none' }}
              onChange={handleResumeUpload}
            />

            {loading ? (
              <div className="glass-sm" style={{ border: '2px dashed rgba(99, 102, 241, 0.3)', padding: '48px 24px', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto 16px' }} />
                <p style={{ fontWeight: 600, fontSize: '15px', marginBottom: '4px' }}>Uploading & Analyzing Resume...</p>
                <p className="text-3">Please wait until AI finishes extracting your details</p>
              </div>
            ) : uploadedResume ? (
              <div className="glass-sm" style={{ padding: '20px', border: '1px solid rgba(16, 185, 129, 0.35)', background: 'rgba(16, 185, 129, 0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Check size={20} style={{ color: '#10b981' }} />
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '15px', color: '#065f46' }}>{uploadedResume.fileName}</p>
                      <p className="text-3" style={{ color: '#047857' }}>
                        {uploadedResume.aiParsed ? 'Uploaded & analyzed by AI' : 'Uploaded'}
                      </p>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={() => document.getElementById('resume-upload').click()}>
                    Replace
                  </button>
                </div>

                {uploadedResume.parsed?.skills?.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <label className="label">AI-Extracted Skills</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {uploadedResume.parsed.skills.slice(0, 12).map(sk => (
                        <span key={sk} className="badge badge-primary">{sk}</span>
                      ))}
                    </div>
                  </div>
                )}

                {uploadedResume.parsed?.suggestedRoles?.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <label className="label">AI-Suggested Roles</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {uploadedResume.parsed.suggestedRoles.slice(0, 6).map(r => (
                        <span key={r} className="badge badge-outline">{r}</span>
                      ))}
                    </div>
                  </div>
                )}

                {uploadedResume.parsed?.projects?.length > 0 && (
                  <div>
                    <label className="label">Extracted Projects ({uploadedResume.parsed.projects.length})</label>
                    <p className="text-3">
                      {uploadedResume.parsed.projects.map(p => p.name || p.title).filter(Boolean).join(', ')}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="glass-sm"
                style={{ border: '2px dashed rgba(99, 102, 241, 0.3)', padding: '48px 24px', textAlign: 'center', cursor: 'pointer' }}
                onClick={() => document.getElementById('resume-upload').click()}
              >
                <Upload size={40} style={{ color: '#6366f1', marginBottom: '16px' }} />
                <p style={{ fontWeight: 600, fontSize: '16px', marginBottom: '8px' }}>
                  Click to upload PDF, DOCX, or TXT
                </p>
                <p className="text-3">Or skip this step — your selected skills & education are already saved</p>
              </div>
            )}
          </div>
        );

      case 'preferences':
        return (
          <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 className="heading-3" style={{ marginBottom: '6px' }}>Job & Career Preferences</h2>
              <p className="text-2">FIND uses these to surface fresh matching opportunities every day.</p>
            </div>

            <div>
              <label className="label">Target Roles</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                {suggestedRoles.map(role => (
                  <button
                    key={role}
                    type="button"
                    className={`filter-chip ${form.preferred_roles.includes(role) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('preferred_roles', role)}
                  >
                    {role}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="Add custom role..."
                  value={customRole}
                  onChange={e => setCustomRole(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomItem('preferred_roles', customRole, setCustomRole))}
                />
                <button type="button" className="btn btn-secondary" onClick={() => addCustomItem('preferred_roles', customRole, setCustomRole)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">Preferred Locations</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                {LOCATIONS.map(loc => (
                  <button
                    key={loc}
                    type="button"
                    className={`filter-chip ${form.preferred_locations.includes(loc) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('preferred_locations', loc)}
                  >
                    {loc}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="Add another city..."
                  value={customLocation}
                  onChange={e => setCustomLocation(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomItem('preferred_locations', customLocation, setCustomLocation))}
                />
                <button type="button" className="btn btn-secondary" onClick={() => addCustomItem('preferred_locations', customLocation, setCustomLocation)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label className="label">Job Type</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {JOB_TYPES.map(t => (
                    <button
                      key={t}
                      type="button"
                      className={`filter-chip ${form.job_types.includes(t) ? 'active' : ''}`}
                      style={{ textTransform: 'capitalize' }}
                      onClick={() => toggleArrayItem('job_types', t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Work Mode</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {WORK_MODES.map(m => (
                    <button
                      key={m}
                      type="button"
                      className={`filter-chip ${form.modes.includes(m) ? 'active' : ''}`}
                      style={{ textTransform: 'capitalize' }}
                      onClick={() => toggleArrayItem('modes', m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="label">Preferred Industries</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {INDUSTRIES.map(ind => (
                  <button
                    key={ind}
                    type="button"
                    className={`filter-chip ${form.preferred_industries.includes(ind) ? 'active' : ''}`}
                    onClick={() => toggleArrayItem('preferred_industries', ind)}
                  >
                    {ind}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label className="label">Expected Salary / Stipend</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {SALARY_PRESETS.map(s => (
                    <button
                      key={s}
                      type="button"
                      className={`filter-chip ${form.min_salary === s ? 'active' : ''}`}
                      onClick={() => update('min_salary', s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Joining Availability</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {JOINING_OPTIONS.map(j => (
                    <button
                      key={j}
                      type="button"
                      className={`filter-chip ${form.joining_availability === j ? 'active' : ''}`}
                      onClick={() => update('joining_availability', j)}
                    >
                      {j}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '40px 20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="glass" style={{ maxWidth: '780px', width: '100%', padding: '40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '14px',
            background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Sparkles size={22} color="white" />
          </div>
          <div>
            <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: '24px', fontWeight: 700 }}>
              Setup Your FIND Profile
            </h1>
            <p className="text-3">Step {step + 1} of {STEPS.length} — {STEPS[step].title}</p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '36px', position: 'relative' }}>
          <div style={{
            position: 'absolute', top: '18px', left: '10%', right: '10%',
            height: '2px', background: 'rgba(148, 163, 184, 0.2)', zIndex: 0
          }} />
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = i === step;
            const done = i < step;
            return (
              <div key={s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', zIndex: 1, flex: 1 }}>
                <div style={{
                  width: '36px', height: '36px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: done ? 'linear-gradient(135deg, #10b981, #059669)' :
                    active ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(148, 163, 184, 0.2)',
                  color: 'white', transition: 'all 0.3s ease'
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

        <div style={{ minHeight: '300px' }}>
          {renderStep()}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '32px', paddingTop: '24px', borderTop: '1px solid rgba(148, 163, 184, 0.2)' }}>
          <button type="button" className="btn btn-ghost" onClick={() => setStep(s => s - 1)} disabled={step === 0}>
            <ChevronLeft size={18} /> Back
          </button>

          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={handleNext} disabled={!canProceed()}>
              Next <ChevronRight size={18} />
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={saveProfile} disabled={saving}>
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
