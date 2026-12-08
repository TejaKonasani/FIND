import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../App';
import { ArrowLeft, Send, Sparkles, Trash2, Bot, User } from 'lucide-react';

export default function Chat() {
  const navigate = useNavigate();
  const api = useApi();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [usage, setUsage] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    api.get('/chat/history').then(data => {
      setMessages(data || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: 'user', content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const { response, usage: u } = await api.post('/chat/message', { message: userMsg.content });
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
      setUsage(u);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please check your API keys and try again.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    if (!window.confirm('Clear all chat history?')) return;
    try {
      await api.delete('/chat/history');
      setMessages([]);
    } catch (e) { /* ignore */ }
  };

  const quickPrompts = [
    'Suggest roles based on my profile',
    'Find internships in Bangalore',
    'What skills should I learn?',
    'Show me high-paying jobs',
    'Help me write a cover letter'
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={20} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #6366f1, #818cf8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Sparkles size={20} color="white" />
            </div>
            <div>
              <span className="navbar-brand" style={{ fontSize: '20px' }}>FIND AI</span>
              <p className="text-3" style={{ fontSize: '11px' }}>Your career assistant</p>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {usage && (
            <span className="badge badge-outline" style={{ fontSize: '11px' }}>
              {usage.activeProvider}: {usage[usage.activeProvider] || 0} tokens
            </span>
          )}
          <button className="btn-ghost" onClick={clearHistory} title="Clear history">
            <Trash2 size={18} />
          </button>
        </div>
      </nav>

      {/* Messages */}
      <div style={{ flex: 1, overflow: 'auto', padding: '96px 20px 200px' }}>
        <div className="container" style={{ maxWidth: '760px' }}>
          {messages.length === 0 ? (
            <div style={{ textAlign: 'center', paddingTop: '60px' }}>
              <div style={{
                width: '80px', height: '80px', borderRadius: '24px',
                background: 'linear-gradient(135deg, #6366f1, #818cf8)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 24px', boxShadow: '0 8px 32px rgba(99, 102, 241, 0.3)'
              }}>
                <Sparkles size={40} color="white" />
              </div>
              <h2 className="heading-2" style={{ marginBottom: '8px' }}>Hi! I'm FIND AI</h2>
              <p className="text-2" style={{ color: '#64748b', maxWidth: '440px', margin: '0 auto 32px' }}>
                I help you discover internships and jobs. Ask me anything about your career, or tell me what you're looking for!
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {quickPrompts.map((p, i) => (
                  <button key={i} className="filter-chip" onClick={() => setInput(p)}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              {messages.map((m, i) => (
                <div key={i} style={{
                  display: 'flex',
                  justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
                  marginBottom: '12px'
                }}>
                  <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', flexDirection: m.role === 'user' ? 'row-reverse' : 'row' }}>
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0,
                      background: m.role === 'user'
                        ? 'linear-gradient(135deg, #6366f1, #4f46e5)'
                        : 'linear-gradient(135deg, #10b981, #059669)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      {m.role === 'user' ? <User size={16} color="white" /> : <Bot size={16} color="white" />}
                    </div>
                    <div className={`chat-bubble ${m.role === 'user' ? 'user' : 'assistant'}`}>
                      <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{m.content}</p>
                    </div>
                  </div>
                </div>
              ))}
              {loading && (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      <Bot size={16} color="white" />
                    </div>
                    <div className="chat-bubble assistant" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div className="spinner" style={{ width: '20px', height: '20px' }} />
                      <span>Thinking...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(20px)',
        borderTop: '1px solid rgba(148, 163, 184, 0.2)',
        padding: '16px 20px'
      }}>
        <div className="container" style={{ maxWidth: '760px' }}>
          <div className="search-bar" style={{ padding: '8px 8px 8px 20px' }}>
            <input
              placeholder="Ask about jobs, skills, applications..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              disabled={loading}
            />
            <button
              className="btn btn-primary"
              onClick={handleSend}
              disabled={!input.trim() || loading}
              style={{ padding: '10px 20px' }}
            >
              <Send size={18} />
            </button>
          </div>
          <p className="text-3" style={{ textAlign: 'center', marginTop: '8px', color: '#94a3b8' }}>
            AI uses your Gemini/Groq keys. Free tier limits apply.
          </p>
        </div>
      </div>
    </div>
  );
}
