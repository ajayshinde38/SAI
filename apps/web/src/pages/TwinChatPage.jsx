import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CirclePlus,
  Cpu,
  Heart,
  Menu,
  MessageSquare,
  Mic,
  RefreshCw,
  Search,
  Send,
  Settings,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ToastBanner from '../components/ToastBanner';
import { useAppAuth } from '../context/AuthWrapper';
import { ApiClientError, apiClient } from '../lib/api';
import { streamSsePost } from '../lib/sse';
import { renderMarkdown } from '../utils/markdown';

const MAX_MESSAGE_CHARS = 4000;

function makeUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

function makeStars() {
  return Array.from({ length: 55 }, (_, i) => ({
    id: i,
    left: `${(i * 17.3) % 100}%`,
    top: `${(i * 29.7) % 100}%`,
    size: i % 5 === 0 ? '2.5px' : '1.5px',
    isBright: i % 7 === 0,
    isCyan: i % 11 === 0,
    duration: `${3 + (i % 4)}s`,
    delay: `${(i % 5) * 0.6}s`,
  }));
}

export default function TwinChatPage() {
  const navigate = useNavigate();
  const { profile } = useAppAuth();
  const stars = useMemo(() => makeStars(), []);

  const [twinState, setTwinState] = useState(null);
  const [twinUnavailable, setTwinUnavailable] = useState(false);

  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [crisisActive, setCrisisActive] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  const abortRef = useRef(null);
  const messagesEndRef = useRef(null);

  const userName = profile?.displayName || 'Seeker';
  const twinName = twinState?.profile?.twinName || `${userName.split(' ')[0]} 2.0`;
  const twinAvatar = twinState?.profile?.avatarUrl || null;

  const greetingText = `Hello ${userName} — I am ${twinName}, your reflective mirror built from your insights and choices. What decision or reflection would you like to look at clearly together?`;

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load Twin state + sessions on mount
  const loadTwinSessions = useCallback(async (q = '') => {
    try {
      const res = await apiClient.listSessions({ kind: 'twin', q, limit: 20 });
      setSessions(res.sessions);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    apiClient
      .getTwin()
      .then((state) => {
        setTwinState(state);
        const resolvedTwinName =
          state.profile?.twinName || `${userName.split(' ')[0]} 2.0`;
        setMessages([
          {
            id: 'twin-greeting',
            role: 'assistant',
            content: `Hello ${userName} — I am ${resolvedTwinName}, your reflective mirror built from your insights and choices. What decision or reflection would you like to look at clearly together?`,
          },
        ]);
        void loadTwinSessions();
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 404) {
          setTwinUnavailable(true);
        }
      });
  }, [loadTwinSessions, userName]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTwinSessions(searchText.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchText, loadTwinSessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming]);

  const handleSelectSession = async (id) => {
    setDrawerOpen(false);
    try {
      const detail = await apiClient.getSession(id);
      setSessionId(detail.session.id);
      setMessages(
        detail.messages.length > 0
          ? detail.messages
          : [{ id: 'twin-greeting', role: 'assistant', content: greetingText }]
      );
      setCrisisActive(false);
      setErrorBanner(null);
    } catch {
      showToast('Could not load conversation.');
    }
  };

  const handleNewChat = () => {
    setDrawerOpen(false);
    if (isStreaming && abortRef.current) {
      abortRef.current.abort();
    }
    setSessionId(null);
    setMessages([{ id: 'twin-greeting', role: 'assistant', content: greetingText }]);
    setCrisisActive(false);
    setErrorBanner(null);
  };

  const handleDeleteSession = async (id, e) => {
    e.stopPropagation();
    try {
      await apiClient.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (sessionId === id) {
        handleNewChat();
      }
      showToast('Twin conversation deleted.');
    } catch {
      showToast('Unable to delete conversation.');
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const text = inputText.trim();
    if (!text || isStreaming) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      setErrorBanner(`Messages cannot exceed ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }
    if (twinState && !twinState.consented) {
      navigate('/digital-twin');
      return;
    }

    setInputText('');
    setErrorBanner(null);
    setIsStreaming(true);

    const userMsgId = makeUuid();
    const assistantTempId = `pending-${makeUuid()}`;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: text, status: 'complete' },
      { id: assistantTempId, role: 'assistant', content: '', status: 'streaming' },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamSsePost(
        '/api/v1/chat/stream',
        {
          sessionId,
          kind: 'twin',
          message: text,
          clientMsgId: userMsgId,
        },
        {
          signal: controller.signal,
          onEvent: (event, data) => {
            if (event === 'session' && data?.sessionId) {
              setSessionId(data.sessionId);
            } else if (event === 'safety' && data?.level === 'crisis') {
              setCrisisActive(true);
            } else if (event === 'token' && typeof data?.t === 'string') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId ? { ...m, content: `${m.content}${data.t}` } : m
                )
              );
            } else if (event === 'done') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId
                    ? { ...m, id: data?.messageId || m.id, status: 'complete' }
                    : m
                )
              );
              void loadTwinSessions(searchText.trim());
            } else if (event === 'error') {
              setErrorBanner(data?.message || 'Digital Twin could not reply right now.');
            }
          },
        }
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setErrorBanner(err?.message || 'Unable to reach Digital Twin.');
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleRegenerate = async () => {
    if (!sessionId || isStreaming) return;
    setIsStreaming(true);
    setErrorBanner(null);

    const assistantTempId = `regen-${makeUuid()}`;
    setMessages((prev) => {
      const next = [...prev];
      if (next.length > 0 && next[next.length - 1].role === 'assistant') {
        next.pop();
      }
      next.push({ id: assistantTempId, role: 'assistant', content: '', status: 'streaming' });
      return next;
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamSsePost(
        '/api/v1/chat/regenerate',
        { sessionId },
        {
          signal: controller.signal,
          onEvent: (event, data) => {
            if (event === 'token' && typeof data?.t === 'string') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId ? { ...m, content: `${m.content}${data.t}` } : m
                )
              );
            } else if (event === 'done') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId
                    ? { ...m, id: data?.messageId || m.id, status: 'complete' }
                    : m
                )
              );
            } else if (event === 'error') {
              setErrorBanner(data?.message || 'Could not regenerate response.');
            }
          },
        }
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setErrorBanner(err?.message || 'Regeneration failed.');
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleToggleVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || listening) return;
    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      rec.onstart = () => setListening(true);
      rec.onresult = (ev) => {
        let transcript = '';
        for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
          transcript += ev.results[i][0].transcript;
        }
        setInputText(transcript);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const isMobile = windowWidth < 768;

  return (
    <div className="twin-chat-container">
      <ToastBanner message={toastMsg} />
      <div className="stars-overlay">
        {stars.map((star) => (
          <div
            key={star.id}
            className={`star ${star.isBright ? 'star-bright' : ''} ${
              star.isCyan ? 'star-cyan' : ''
            }`}
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              animationDuration: star.duration,
              animationDelay: star.delay,
            }}
          />
        ))}
      </div>

      <aside className="twin-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="sidebar-logo">
              <img src="/logo_in_white.svg" alt="Kaal Quant Logo" />
            </div>
            <div>
              <div className="sidebar-title">Kaal Quant</div>
              <div className="sidebar-subtitle">REFLECTIVE TWIN</div>
            </div>
          </div>

          <button type="button" className="new-chat-btn" onClick={handleNewChat}>
            <CirclePlus size={18} />
            <span>New Twin Chat</span>
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255,255,255,0.06)',
              borderRadius: 10,
              padding: '6px 10px',
              marginTop: 10,
            }}
          >
            <Search size={14} style={{ opacity: 0.6 }} />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search Twin chats..."
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fff',
                fontSize: 12,
                outline: 'none',
                width: '100%',
              }}
            />
          </div>

          <div className="recents-section">
            <div className="recents-title">RECENT TWIN CHATS</div>
            <div className="recents-list">
              {sessions.length > 0 ? (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`recent-chat-item ${s.id === sessionId ? 'active' : ''}`}
                    onClick={() => void handleSelectSession(s.id)}
                  >
                    <MessageSquare size={14} />
                    <div className="recent-chat-info">
                      <div className="recent-chat-name">{s.title || 'Twin Reflection'}</div>
                    </div>
                    <button
                      type="button"
                      title="Delete session"
                      onClick={(e) => void handleDeleteSession(s.id, e)}
                      style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                  No Twin sessions yet.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
            <button type="button" className="twin-drawer-btn" onClick={() => navigate('/digital-twin')}>
              <Cpu size={15} />
              <span>Soul Card</span>
            </button>
            <button type="button" className="twin-drawer-btn" onClick={() => navigate('/chat')}>
              <Heart size={15} />
              <span>SAI Chat</span>
            </button>
            <button type="button" className="twin-drawer-btn" onClick={() => navigate('/settings')}>
              <Settings size={15} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="twin-chat-main">
        <header className="twin-chat-header">
          <div className="header-left">
            {isMobile && (
              <button type="button" className="back-btn" onClick={() => setDrawerOpen(true)}>
                <Menu size={20} />
              </button>
            )}
            <div>
              <h1 className="header-greeting">
                Hey <span>{userName}</span>
              </h1>
              <p className="header-subtitle">Chatting with {twinName}</p>
            </div>
          </div>
          <div className="header-right" style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="header-icon-btn"
              title="Soul Card"
              onClick={() => navigate('/digital-twin')}
            >
              {twinAvatar ? (
                <img
                  src={twinAvatar}
                  alt={twinName}
                  style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <Cpu size={18} />
              )}
            </button>
            <button
              type="button"
              className="header-icon-btn"
              title="Life Dashboard"
              onClick={() => navigate('/soul-matrix')}
            >
              <User size={18} />
            </button>
          </div>
        </header>

        <main className="messages-scroll-area">
          {twinUnavailable ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#e5e7eb' }}>
              <p>Digital Twin is currently disabled in environment settings.</p>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                style={{
                  marginTop: 12,
                  padding: '8px 16px',
                  borderRadius: 999,
                  background: '#ffffff',
                  color: '#000',
                  fontWeight: 700,
                }}
              >
                Go to SAI Chat
              </button>
            </div>
          ) : twinState && !twinState.consented ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#e5e7eb' }}>
              <p>Enable Digital Twin consent on your Twin setup page to chat with {twinName}.</p>
              <button
                type="button"
                onClick={() => navigate('/digital-twin')}
                style={{
                  marginTop: 12,
                  padding: '8px 16px',
                  borderRadius: 999,
                  background: '#a855f7',
                  color: '#fff',
                  fontWeight: 700,
                }}
              >
                Open Digital Twin Setup →
              </button>
            </div>
          ) : (
            <>
              {crisisActive && (
                <div
                  style={{
                    margin: '8px 16px',
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'rgba(239, 68, 68, 0.16)',
                    border: '1px solid rgba(248, 113, 113, 0.45)',
                    color: '#fecaca',
                    fontSize: 12,
                  }}
                >
                  Care support active · India: Tele-MANAS 14416 / Emergency 112 · International:
                  findahelpline.com
                </div>
              )}

              {errorBanner && (
                <div
                  style={{
                    margin: '8px 16px',
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'rgba(245, 158, 11, 0.16)',
                    border: '1px solid rgba(251, 191, 36, 0.45)',
                    color: '#fde68a',
                    fontSize: 12,
                  }}
                >
                  {errorBanner}
                </div>
              )}

              {messages.map((msg, idx) => {
                const isTwin = msg.role === 'assistant';
                const isLastAssistant = isTwin && idx === messages.length - 1;
                return (
                  <div
                    key={msg.id}
                    className={`message-row ${isTwin ? 'row-left' : 'row-right'}`}
                  >
                    {isTwin && (
                      <div
                        className="twin-avatar-circle"
                        style={{
                          overflow: 'hidden',
                          border: '1.5px solid rgba(255,255,255,0.4)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#050510',
                        }}
                      >
                        {twinAvatar ? (
                          <img
                            src={twinAvatar}
                            alt={twinName}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <Cpu size={16} color="#00ffcc" />
                        )}
                      </div>
                    )}

                    <div className={`message-bubble ${isTwin ? 'bubble-twin' : 'bubble-user'}`}>
                      <div
                        className="markdown-body"
                        dangerouslySetInnerHTML={{
                          __html: renderMarkdown(msg.content || (isStreaming ? '…' : '')),
                        }}
                      />
                      {isLastAssistant && sessionId && !isStreaming && msg.id !== 'twin-greeting' && (
                        <button
                          type="button"
                          onClick={() => void handleRegenerate()}
                          title="Regenerate reply"
                          style={{
                            marginTop: 6,
                            background: 'none',
                            border: 'none',
                            color: '#9ca3af',
                            fontSize: 11,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer',
                          }}
                        >
                          <RefreshCw size={12} />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </>
          )}
        </main>

        <footer className="input-footer">
          <form className="input-capsule" onSubmit={(e) => void handleSend(e)}>
            <input
              type="text"
              className="input-field"
              placeholder={`Ask ${twinName}...`}
              value={inputText}
              disabled={twinUnavailable || (twinState && !twinState.consented)}
              onChange={(e) => setInputText(e.target.value)}
            />
            <button
              type="button"
              className="mic-btn"
              onClick={handleToggleVoice}
              disabled={isStreaming}
              style={listening ? { color: '#ef4444' } : undefined}
            >
              <Mic size={20} />
            </button>
            {isStreaming ? (
              <button
                type="button"
                className="send-btn active"
                title="Stop"
                onClick={() => abortRef.current?.abort()}
              >
                <Square size={15} />
              </button>
            ) : (
              <button
                type="submit"
                className={`send-btn ${inputText.trim() ? 'active' : 'disabled'}`}
                disabled={!inputText.trim() || twinUnavailable}
                title="Send Message"
              >
                <Send size={16} />
              </button>
            )}
          </form>
          <div className="grounding-text-container">
            <div className="grounding-text">
              Reflective mirror only · Not a therapist or predictor
            </div>
          </div>
        </footer>
      </div>

      {drawerOpen && (
        <div className="twin-drawer-overlay">
          <div className="twin-drawer-content">
            <div className="twin-drawer-header">
              <div className="twin-drawer-brand">
                <img src="/logo_in_white.svg" alt="Kaal Quant" className="twin-drawer-logo" />
                <span className="twin-drawer-title">Kaal Quant</span>
              </div>
              <button type="button" className="twin-drawer-close" onClick={() => setDrawerOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <div className="twin-drawer-actions">
              <button type="button" className="twin-drawer-btn" onClick={handleNewChat}>
                <CirclePlus size={18} color="#00d4ff" />
                <span>New Twin Chat</span>
              </button>
              <button
                type="button"
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/digital-twin');
                }}
              >
                <Cpu size={18} color="#a855f7" />
                <span>Soul Card</span>
              </button>
              <button
                type="button"
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/soul-matrix');
                }}
              >
                <User size={18} color="#ffffff" />
                <span>Life Dashboard</span>
              </button>
              <button
                type="button"
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/chat');
                }}
              >
                <Heart size={18} color="#00ffcc" />
                <span>SAI Chat</span>
              </button>
            </div>
          </div>
          <div className="twin-drawer-backdrop" onClick={() => setDrawerOpen(false)} />
        </div>
      )}
    </div>
  );
}
