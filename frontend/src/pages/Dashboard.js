import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useApi } from '../App';
import { Sparkles, Search, Bell, User, Heart, MessageCircle, MapPin, Briefcase, Clock, ExternalLink, Bookmark, Filter, ChevronDown, LogOut, Eye, Building2, IndianRupee, X, Send, FileText } from 'lucide-react';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const api = useApi();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showWatchlist, setShowWatchlist] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [allRoles, setAllRoles] = useState([]);
  const [preferences, setPreferences] = useState(null);
  const [autoSearched, setAutoSearched] = useState(false);
  const [filterTab, setFilterTab] = useState('all');
  const [filterModes, setFilterModes] = useState([]);
  const [filterTypes, setFilterTypes] = useState([]);
  const [filterLocations, setFilterLocations] = useState([]);
  const [filterMinScore, setFilterMinScore] = useState('');
  const [filterPostedWithin, setFilterPostedWithin] = useState('');
  const [filterHasSalary, setFilterHasSalary] = useState(false);
  const [sortBy, setSortBy] = useState('deadline_match');

  // Greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: 'Good Morning', emoji: '🌅' };
    if (hour < 17) return { text: 'Good Afternoon', emoji: '☀️' };
    return { text: 'Good Evening', emoji: '🌆' };
  };

  const greeting = getGreeting();

  // Load data
  const loadProfile = useCallback(async () => {
    try {
      const [p, prefData] = await Promise.all([
        api.get('/profiles/me'),
        api.get('/search/preferences').catch(() => ({}))
      ]);
      setProfile(p);
      setPreferences(prefData || {});
      if (prefData?.preferred_roles?.length) {
        setSelectedRoles(prefData.preferred_roles.slice(0, 3));
      }
      if (p.full_name) {
        try {
          const { roles } = await api.get('/search/suggestions/roles');
          setAllRoles(roles);
          if (!prefData?.preferred_roles?.length && roles?.length) {
            setSelectedRoles(roles.slice(0, 2).map(r => r.role));
          }
        } catch (e) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
  }, [api]);

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ filter: filterTab, search: searchQuery, sortBy, limit: 50 });
      if (filterModes.length > 0) params.append('modes', filterModes.join(','));
      if (filterTypes.length > 0) params.append('jobTypes', filterTypes.join(','));
      if (filterLocations.length > 0) params.append('locations', filterLocations.join(','));
      if (filterMinScore) params.append('minScore', filterMinScore);
      if (filterPostedWithin) params.append('postedWithin', filterPostedWithin);
      if (filterHasSalary) params.append('hasSalary', 'true');
      const { jobs: j } = await api.get(`/jobs?${params}`);
      setJobs(j);
      return j;
    } catch (e) {
      return [];
    } finally {
      setLoading(false);
    }
  }, [api, filterTab, searchQuery, filterModes, filterTypes, filterLocations, filterMinScore, filterPostedWithin, filterHasSalary, sortBy]);

  const loadNotifications = useCallback(async () => {
    try {
      const [notifs, count] = await Promise.all([
        api.get('/notifications?limit=10'),
        api.get('/notifications/unread-count')
      ]);
      setNotifications(notifs);
      setUnreadCount(count.count);
    } catch (e) { /* ignore */ }
  }, [api]);

  useEffect(() => {
    loadProfile();
    loadJobs();
    loadNotifications();
  }, [loadProfile, loadJobs, loadNotifications]);

  // Auto-discover jobs once when user lands with 0 jobs and roles are ready
  useEffect(() => {
    if (!autoSearched && !loading && !searching && jobs.length === 0 && selectedRoles.length > 0 && filterTab === 'all' && !searchQuery) {
      setAutoSearched(true);
      setSearching(true);
      api.post('/search/jobs', {
        roles: selectedRoles.slice(0, 2),
        location: preferences?.preferred_locations?.[0] || 'India',
        filters: {}
      }).then(({ jobs: newJobs }) => {
        if (newJobs?.length) {
          setJobs(newJobs);
          loadNotifications();
          loadJobs();
          showToast(`Discovered ${newJobs.length} opportunities for you!`);
        }
      }).catch(() => {}).finally(() => setSearching(false));
    }
  }, [autoSearched, loading, searching, jobs.length, selectedRoles, filterTab, searchQuery, preferences, api, loadNotifications, loadJobs]);

  // Non-AI search & filter on existing jobs
  const handleSearch = () => {
    loadJobs();
  };

  // AI-powered discovery for selected role chips
  const handleDiscover = async () => {
    const rolesToSearch = selectedRoles.length > 0
      ? selectedRoles
      : allRoles.slice(0, 2).map(r => (typeof r === 'string' ? r : r.role));

    if (rolesToSearch.length === 0) {
      alert('Please select at least one role chip above');
      return;
    }
    setSearching(true);
    try {
      const { jobs: newJobs } = await api.post('/search/jobs', {
        roles: rolesToSearch,
        location: preferences?.preferred_locations?.[0] || 'India',
        filters: {}
      });
      setJobs(prev => [...newJobs, ...prev]);
      loadNotifications();
      loadJobs();
      showToast(`Discovered ${newJobs.length} new opportunities!`);
    } catch (err) {
      alert('Discovery failed: ' + err.message);
    } finally {
      setSearching(false);
    }
  };

  const toggleFilterChip = (setter, value) => {
    setter(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilterModes([]);
    setFilterTypes([]);
    setFilterLocations([]);
    setFilterMinScore('');
    setFilterPostedWithin('');
    setFilterHasSalary(false);
    setSortBy('deadline_match');
  };

  const activeFilterCount =
    filterModes.length + filterTypes.length + filterLocations.length +
    (filterMinScore ? 1 : 0) + (filterPostedWithin ? 1 : 0) + (filterHasSalary ? 1 : 0);

  // Toggle role selection
  const toggleRole = (role) => {
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  };

  // Toggle watchlist
  const toggleWatchlist = async (jobId) => {
    try {
      const { isWatchlisted } = await api.post(`/jobs/${jobId}/watchlist`);
      setJobs(prev => prev.map(j =>
        j.id === jobId ? { ...j, is_watchlisted: isWatchlisted } : j
      ));
      showToast(isWatchlisted ? 'Added to watchlist ❤️' : 'Removed from watchlist');
    } catch (e) { /* ignore */ }
  };

  // Mark job as seen
  const markSeen = async (jobId) => {
    try {
      await api.post(`/jobs/${jobId}/seen`);
      setJobs(prev => prev.map(j => j.id === jobId ? { ...j, is_new: false } : j));
    } catch (e) { /* ignore */ }
  };

  // Mark all notifications read
  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setUnreadCount(0);
      loadNotifications();
    } catch (e) { /* ignore */ }
  };

  // Toast
  const [toast, setToast] = useState('');
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Emojis for interaction
  const emojis = ['🚀', '💼', '🎯', '💡', '⭐', '🔥'];

  const matchClass = (score) => {
    if (score >= 75) return 'match-high';
    if (score >= 50) return 'match-medium';
    return 'match-low';
  };

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      {/* Navbar */}
      <nav className="navbar">
        <div className="navbar-brand" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
          <Sparkles size={28} />
          <span>FIND</span>
        </div>
        <div className="navbar-right">
          {/* Watchlist button */}
          <button className="btn btn-ghost" onClick={() => setShowWatchlist(true)}>
            <Heart size={20} />
            <span style={{ display: 'none' }}>Watchlist</span>
          </button>

          {/* Notifications */}
          <div style={{ position: 'relative' }}>
            <button className="notif-badge" onClick={() => { setShowNotifications(!showNotifications); setShowProfileMenu(false); }}>
              <Bell size={20} color="#475569" />
              {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            {showNotifications && (
              <div className="glass" style={{
                position: 'absolute', top: '50px', right: 0, width: '340px',
                maxHeight: '400px', overflow: 'auto', zIndex: 1001, padding: '16px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Notifications</h3>
                  {unreadCount > 0 && (
                    <button className="btn-ghost" style={{ fontSize: '12px' }} onClick={markAllRead}>Mark all read</button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="text-2" style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>
                    No notifications yet
                  </p>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} style={{
                      padding: '12px', borderRadius: '12px', marginBottom: '8px',
                      background: n.is_read ? 'transparent' : 'rgba(99, 102, 241, 0.06)',
                      border: '1px solid rgba(148, 163, 184, 0.15)'
                    }}>
                      <p style={{ fontWeight: 600, fontSize: '14px' }}>{n.title}</p>
                      <p className="text-2" style={{ fontSize: '13px' }}>{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Profile */}
          <div style={{ position: 'relative' }}>
            <button className="notif-badge" onClick={() => { setShowProfileMenu(!showProfileMenu); setShowNotifications(false); }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1, #818cf8)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontWeight: 700, fontSize: '15px'
              }}>
                {profile?.full_name?.[0] || user?.email?.[0] || 'U'}
              </div>
            </button>
            {showProfileMenu && (
              <div className="profile-dropdown">
                <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
                  <p style={{ fontWeight: 600, fontSize: '14px' }}>{profile?.full_name || 'User'}</p>
                  <p className="text-3" style={{ fontSize: '12px' }}>{user?.email}</p>
                </div>
                <div className="dropdown-item" onClick={() => { navigate('/profile'); setShowProfileMenu(false); }}>
                  <User size={16} /> My Profile
                </div>
                <div className="dropdown-item" onClick={() => { navigate('/resume'); setShowProfileMenu(false); }}>
                  <Eye size={16} /> View Resume
                </div>
                <div className="dropdown-item" onClick={() => { navigate('/chat'); setShowProfileMenu(false); }}>
                  <MessageCircle size={16} /> AI Chat
                </div>
                <div className="dropdown-item danger" onClick={async () => { await signOut(); }}>
                  <LogOut size={16} /> Logout
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Click outside to close menus */}
      {(showProfileMenu || showNotifications) && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }}
          onClick={() => { setShowProfileMenu(false); setShowNotifications(false); }} />
      )}

      <div className="container" style={{ paddingTop: '96px' }}>
        {/* Greeting */}
        <div className="animate-in" style={{ marginBottom: '32px' }}>
          <h1 className="heading-1" style={{ marginBottom: '8px' }}>
            {greeting.emoji} {greeting.text}, {profile?.full_name?.split(' ')[0] || 'there'}!
          </h1>
          <p className="text-2" style={{ color: '#64748b', maxWidth: '600px' }}>
            Let's find your next opportunity. Your AI career companion is ready to help.
          </p>
        </div>

        {/* Emoji interaction row */}
        <div className="animate-in animate-delay-1">
          <div className="emoji-row">
            {emojis.map((e, i) => (
              <span key={i} className="emoji-btn" onClick={() => showToast(`You sent ${e}!`)}>{e}</span>
            ))}
            <button className="btn btn-ghost btn-sm" style={{ marginLeft: '8px' }} onClick={() => navigate('/chat')}>
              <MessageCircle size={18} /> Chat with AI
            </button>
          </div>
        </div>

        {/* Resume quick access */}
        <div className="animate-in animate-delay-2" style={{ marginBottom: '32px' }}>
          <div className="card" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '20px 24px', cursor: 'pointer',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.06) 0%, rgba(245, 158, 11, 0.04) 100%)'
          }} onClick={() => navigate('/resume')}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{
                width: '48px', height: '48px', borderRadius: '14px',
                background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <FileText size={24} color="white" />
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: '15px' }}>My Resume</p>
                <p className="text-2" style={{ fontSize: '13px' }}>
                  {profile?.resume_text ? 'Uploaded & analyzed ✓' : 'No resume uploaded yet'}
                </p>
              </div>
            </div>
            <ChevronDown size={20} color="#94a3b8" style={{ transform: 'rotate(-90deg)' }} />
          </div>
        </div>

        {/* Search Section */}
        <div className="animate-in animate-delay-3" style={{ marginBottom: '32px' }}>
          <div className="card" style={{ padding: '24px' }}>
            <h3 className="heading-3" style={{ marginBottom: '16px' }}>
              <Sparkles size={20} style={{ color: '#6366f1', marginRight: '8px', verticalAlign: 'middle' }} />
              Discover Opportunities
            </h3>

            {/* Role selection (AI discovery) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <p className="label" style={{ margin: 0 }}>AI-Suggested Roles (select to fetch fresh jobs)</p>
              <button className="btn btn-secondary btn-sm" onClick={handleDiscover} disabled={searching}>
                {searching ? 'Discovering...' : '✨ Discover Fresh Jobs'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
              {allRoles.length > 0 ? (
                allRoles.slice(0, 12).map((r, i) => {
                  const roleTitle = typeof r === 'string' ? r : r.role;
                  return (
                    <button
                      key={i}
                      className={`filter-chip ${selectedRoles.includes(roleTitle) ? 'active' : ''}`}
                      onClick={() => toggleRole(roleTitle)}
                    >
                      {roleTitle}
                    </button>
                  );
                })
              ) : (
                <p className="text-2" style={{ color: '#94a3b8' }}>
                  Complete your profile to get AI-suggested roles
                </p>
              )}
            </div>

            {/* Search bar (non-AI direct search & filter) */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div className="search-bar" style={{ flex: 1, minWidth: '200px' }}>
                <Search size={20} color="#94a3b8" />
                <input
                  placeholder="Search by job title, company, or keyword..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <button className="btn btn-secondary" onClick={() => setShowFilters(!showFilters)}>
                <Filter size={18} /> Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>
              <button className="btn btn-primary" onClick={handleSearch}>
                <Search size={18} /> Search
              </button>
            </div>

            {/* Comprehensive Multi-Select & Single-Select Filters Panel */}
            {showFilters && (
              <div style={{
                marginTop: '16px', padding: '20px', background: 'rgba(99, 102, 241, 0.04)',
                borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '16px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Filter Opportunities</span>
                  {activeFilterCount > 0 && (
                    <button type="button" className="btn-ghost" style={{ fontSize: '12px', color: '#6366f1' }} onClick={clearAllFilters}>
                      Clear All
                    </button>
                  )}
                </div>

                {/* Multi-select: Work Mode */}
                <div>
                  <label className="label" style={{ fontSize: '11px' }}>Work Mode (Multi-select)</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {[
                      { value: 'remote', label: 'Remote' },
                      { value: 'hybrid', label: 'Hybrid' },
                      { value: 'offline', label: 'On-site' }
                    ].map(m => (
                      <button key={m.value} type="button"
                        className={`filter-chip ${filterModes.includes(m.value) ? 'active' : ''}`}
                        onClick={() => toggleFilterChip(setFilterModes, m.value)}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi-select: Job Type */}
                <div>
                  <label className="label" style={{ fontSize: '11px' }}>Job Type (Multi-select)</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {[
                      { value: 'internship', label: 'Internship' },
                      { value: 'full-time', label: 'Full-time' },
                      { value: 'part-time', label: 'Part-time' },
                      { value: 'contract', label: 'Contract' }
                    ].map(t => (
                      <button key={t.value} type="button"
                        className={`filter-chip ${filterTypes.includes(t.value) ? 'active' : ''}`}
                        onClick={() => toggleFilterChip(setFilterTypes, t.value)}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi-select: Location */}
                <div>
                  <label className="label" style={{ fontSize: '11px' }}>Location (Multi-select)</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {['Remote', 'Hyderabad', 'Bengaluru', 'Pune', 'Chennai', 'Mumbai', 'Delhi', 'Worldwide'].map(loc => (
                      <button key={loc} type="button"
                        className={`filter-chip ${filterLocations.includes(loc) ? 'active' : ''}`}
                        onClick={() => toggleFilterChip(setFilterLocations, loc)}>
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                  {/* Single-select: Match Score */}
                  <div>
                    <label className="label" style={{ fontSize: '11px' }}>Match Score (Single-select)</label>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[
                        { value: '', label: 'All' },
                        { value: '75', label: '75%+ Strong' },
                        { value: '50', label: '50%+ Good' }
                      ].map(s => (
                        <button key={s.value} type="button"
                          className={`filter-chip ${filterMinScore === s.value ? 'active' : ''}`}
                          onClick={() => setFilterMinScore(s.value)}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Single-select: Posted Within */}
                  <div>
                    <label className="label" style={{ fontSize: '11px' }}>Posted Within (Single-select)</label>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[
                        { value: '', label: 'Last 3 Days (All)' },
                        { value: '1', label: 'Last 24 Hours' }
                      ].map(p => (
                        <button key={p.value} type="button"
                          className={`filter-chip ${filterPostedWithin === p.value ? 'active' : ''}`}
                          onClick={() => setFilterPostedWithin(p.value)}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toggle: Salary Disclosed */}
                  <div>
                    <label className="label" style={{ fontSize: '11px' }}>Compensation</label>
                    <button type="button"
                      className={`filter-chip ${filterHasSalary ? 'active' : ''}`}
                      onClick={() => setFilterHasSalary(!filterHasSalary)}>
                      Salary Disclosed Only
                    </button>
                  </div>

                  {/* Single-select: Sort By */}
                  <div>
                    <label className="label" style={{ fontSize: '11px' }}>Sort By</label>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[
                        { value: 'deadline_match', label: 'Deadline & Match' },
                        { value: 'match_score', label: 'Highest Match' },
                        { value: 'newest', label: 'Newest' }
                      ].map(sb => (
                        <button key={sb.value} type="button"
                          className={`filter-chip ${sortBy === sb.value ? 'active' : ''}`}
                          onClick={() => setSortBy(sb.value)}>
                          {sb.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Filter tabs */}
        <div className="animate-in animate-delay-4" style={{ marginBottom: '20px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: 'All Jobs', count: jobs.length },
            { id: 'new', label: '🆕 New', count: jobs.filter(j => j.is_new).length },
            { id: 'watchlist', label: '❤️ Watchlist', count: jobs.filter(j => j.is_watchlisted).length }
          ].map(tab => (
            <button
              key={tab.id}
              className={`filter-chip ${filterTab === tab.id ? 'active' : ''}`}
              onClick={() => setFilterTab(tab.id)}
            >
              {tab.label}
              <span style={{ marginLeft: '6px', opacity: 0.7 }}>{tab.count}</span>
            </button>
          ))}
        </div>

        {/* Job cards grid */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
            <div className="spinner" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '60px 40px' }}>
            <Briefcase size={64} color="#cbd5e1" style={{ margin: '0 auto 16px' }} />
            <h3 className="heading-3" style={{ marginBottom: '8px' }}>No opportunities yet</h3>
            <p className="text-2" style={{ color: '#94a3b8', maxWidth: '400px', margin: '0 auto' }}>
              Select one or more role chips above and click Search to discover matching jobs and internships.
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '20px'
          }}>
            {jobs.map((job, i) => (
              <div key={job.id} className={`job-card ${job.is_new ? 'new' : ''}`} style={{ animation: `fadeInUp 0.4s ease ${i * 0.05}s forwards`, opacity: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 style={{ fontWeight: 700, fontSize: '17px', marginBottom: '4px', color: '#1e293b' }}>
                      {job.job_title}
                    </h4>
                    <p style={{ fontWeight: 600, fontSize: '14px', color: '#6366f1' }}>
                      <Building2 size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                      {job.company_name}
                    </p>
                  </div>
                  <div className={`match-score ${matchClass(job.match_score)}`}>
                    {job.match_score}
                  </div>
                </div>

                <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px', lineHeight: 1.5,
                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {job.description || 'No description available'}
                </p>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  {job.location && (
                    <span className="badge badge-outline">
                      <MapPin size={12} style={{ marginRight: '4px' }} /> {job.location}
                    </span>
                  )}
                  {job.mode && (
                    <span className="badge badge-outline">
                      {job.mode === 'remote' ? '🏠' : job.mode === 'hybrid' ? '🔄' : '🏢'} {job.mode}
                    </span>
                  )}
                  {job.job_type && (
                    <span className="badge badge-outline">
                      <Briefcase size={12} style={{ marginRight: '4px' }} /> {job.job_type}
                    </span>
                  )}
                  {job.salary && (
                    <span className="badge badge-success">
                      <IndianRupee size={12} style={{ marginRight: '4px' }} /> {job.salary}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
                  <span>
                    <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                    Opened: {job.posted_date ? new Date(job.posted_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : new Date(job.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  <span style={{ color: job.closing_date ? '#dc2626' : '#64748b', fontWeight: job.closing_date ? 600 : 400 }}>
                    Closes: {job.closing_date ? new Date(job.closing_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Open until filled'}
                  </span>
                </div>

                {job.match_reason && (
                  <p style={{ fontSize: '12px', color: '#92400e', background: 'rgba(245, 158, 11, 0.08)',
                    padding: '8px 12px', borderRadius: '8px', marginBottom: '16px' }}>
                    💡 {job.match_reason}
                  </p>
                )}

                <div style={{ display: 'flex', gap: '8px' }}>
                  <a
                    href={job.apply_url?.startsWith('http') ? job.apply_url : `https://${job.apply_url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.preventDefault();
                      const url = job.apply_url?.startsWith('http') ? job.apply_url : `https://${job.apply_url}`;
                      const win = window.open(url, '_blank', 'noopener,noreferrer');
                      if (!win || win.closed || typeof win.closed === 'undefined') {
                        window.location.assign(url);
                      }
                    }}
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                  >
                    <ExternalLink size={14} /> Apply
                  </a>
                  <button className="btn btn-secondary btn-sm"
                    title={job.is_watchlisted ? 'Remove from Watchlist' : 'Save to Watchlist'}
                    onClick={() => toggleWatchlist(job.id)}>
                    <Heart size={16} fill={job.is_watchlisted ? '#ef4444' : 'none'} color={job.is_watchlisted ? '#ef4444' : '#475569'} />
                  </button>
                  <button className="btn btn-secondary btn-sm"
                    title="View full description & ask AI"
                    onClick={() => navigate(`/jobs/${job.id}`)}>
                    <Eye size={16} /> View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Watchlist Panel */}
      <div className={`overlay ${showWatchlist ? 'active' : ''}`} onClick={() => setShowWatchlist(false)} />
      <div className={`watchlist-panel ${showWatchlist ? 'open' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2 className="heading-3">
            <Heart size={22} style={{ color: '#ef4444', marginRight: '8px', verticalAlign: 'middle' }} />
            Watchlist
          </h2>
          <button className="btn-ghost" onClick={() => setShowWatchlist(false)}><X size={20} /></button>
        </div>
        {jobs.filter(j => j.is_watchlisted).length === 0 ? (
          <p className="text-2" style={{ color: '#94a3b8', textAlign: 'center', padding: '40px 0' }}>
            No saved jobs yet. Click the ❤️ on any job to add it here.
          </p>
        ) : (
          <div>
            {jobs.filter(j => j.is_watchlisted).map(job => (
              <div key={job.id} className="glass-sm" style={{ padding: '16px', marginBottom: '12px' }}>
                <p style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>{job.job_title}</p>
                <p className="text-2" style={{ fontSize: '13px', color: '#6366f1' }}>{job.company_name}</p>
                <p className="text-3" style={{ fontSize: '12px', marginTop: '4px' }}>
                  <Clock size={12} style={{ verticalAlign: 'middle' }} />
                  {new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
                <a href={job.apply_url} target="_blank" rel="noreferrer"
                  className="btn btn-primary btn-sm" style={{ marginTop: '12px', width: '100%' }}>
                  <ExternalLink size={14} /> Apply Now
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
