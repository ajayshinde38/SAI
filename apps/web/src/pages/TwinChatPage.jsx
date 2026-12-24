import { INDIA_SUPPORT } from '@sai/shared';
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
import { parseTwinTask } from '@sai/shared';
import TwinTaskResult from '../components/TwinTaskResult';

const MAX_MESSAGE_CHARS = 4000;

const TWIN_GREETING =
  "Hello! I'm your Digital Twin. Ask me anything — I can create files, write code, analyze data, and more.";

const TASK_INTENT_RE =
  /\b(create|generate|write|build|make|export|download|analyze|analyse)\b.*\b(file|files|csv|json|code|script|html|ppt|pptx|powerpoint|presentation|slides|deck|markdown|report|data|python|javascript|typescript|sql)\b/i;

function shouldUseTaskMode(text, hasAttachment, currentMode) {
  if (currentMode === 'task' || hasAttachment) return 'task';
  if (TASK_INTENT_RE.test(text)) return 'task';
  return currentMode;
}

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
  const [mode, setMode] = useState('reflect');
  const [attachment, setAttachment] = useState(null);
  const [taskProgress, setTaskProgress] = useState('');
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

  const greetingText = TWIN_GREETING;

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
        setMessages([
          {
            id: 'twin-greeting',
            role: 'assistant',
            content: TWIN_GREETING,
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

    const effectiveMode = shouldUseTaskMode(text, Boolean(attachment), mode);
    if (effectiveMode !== mode) setMode(effectiveMode);
    const activeAttachment = effectiveMode === 'task' ? attachment : null;

    setInputText('');
    if (activeAttachment) setAttachment(null);
    setErrorBanner(null);
    setIsStreaming(true);
    setTaskProgress(effectiveMode === 'task' ? 'Preparing your task' : '');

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
          mode: effectiveMode,
          ...(activeAttachment ? { attachment: activeAttachment } : {}),
        },
        {
          onError: ({ message }) => setErrorBanner(message),
          onEvent: (event, data) => {
            if (event === 'progress') {
              setTaskProgress(data?.label || 'Working');
            } else if (event === 'session' && data?.sessionId) {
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
        },
        controller.signal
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
          onError: ({ message }) => setErrorBanner(message),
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
        },
        controller.signal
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

      <div className="twin-chat-main">
        <header className="twin-chat-header">
          <div className="header-left">
            <button
              type="button"
              className="back-btn"
              aria-label="Open Twin chat history"
              title="Recent Twin chats"
              onClick={() => setDrawerOpen(true)}
            >
              <MessageSquare size={18} />
            </button>
            <button
              type="button"
              className="back-btn"
              aria-label="New Twin chat"
              title="New Twin chat"
              onClick={handleNewChat}
            >
              <CirclePlus size={18} />
            </button>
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
              title="Life on Dashboard"
              onClick={() => navigate('/life-on-dashboard')}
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
                  Care support active · India: <a href={INDIA_SUPPORT.mentalHealthHref}>Tele-MANAS {INDIA_SUPPORT.mentalHealthPhone}</a> / <a href={INDIA_SUPPORT.emergencyHref}>Emergency {INDIA_SUPPORT.emergencyPhone}</a> · Elsewhere: local emergency services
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
                      {isTwin ? <TwinTaskResult content={msg.content} pending={isLastAssistant && isStreaming} progress={taskProgress} /> : <p style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</p>}
                      {isLastAssistant && sessionId && !isStreaming && msg.id !== 'twin-greeting' && !parseTwinTask(msg.content) && (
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
          <div style={{ maxWidth: 850, margin: '0 auto 10px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {[['reflect', 'Reflect together'], ['task', 'Create & analyze']].map(([value, label]) => <button type="button" key={value} disabled={isStreaming} aria-pressed={mode === value} onClick={() => setMode(value)} style={{ padding: '7px 12px', borderRadius: 16, border: `1px solid ${mode === value ? '#22d3ee' : '#ffffff30'}`, background: mode === value ? '#22d3ee18' : '#00000040', color: mode === value ? '#67e8f9' : '#cbd5e1', cursor: 'pointer', fontSize: 12 }}>{label}</button>)}
            <label style={{ fontSize: 12, color: '#cbd5e1', cursor: 'pointer' }}>＋ Attach text / CSV
              <input type="file" accept=".txt,.md,.csv,.json,.js,.ts,.py,.html,.css,.sql" disabled={isStreaming} style={{ display: 'none' }} onChange={async (event) => {
                const file = event.target.files?.[0]; event.target.value = '';
                if (!file) return;
                if (file.size > 24_000 || file.name.length > 100) { setErrorBanner('Use a text file up to 24 KB with a filename under 100 characters.'); return; }
                try { const content = await file.text(); if (!content.trim()) throw new Error('The file is empty.'); setAttachment({ name: file.name, content }); setMode('task'); }
                catch (err) { setErrorBanner(err.message || 'Could not read file.'); }
              }} />
            </label>
            {attachment && <button type="button" disabled={isStreaming} onClick={() => setAttachment(null)} style={{ fontSize: 11, color: '#67e8f9', background: 'none', border: 'none', cursor: 'pointer' }}>{attachment.name} ×</button>}
          </div>
          {mode === 'task' && <p style={{ maxWidth: 850, margin: '0 auto 8px', color: '#94a3b8', fontSize: 11 }}>Creates downloadable text files, code, and HTML presentations. CSV statistics run on the server. Code is generated without execution; live web research is unavailable.</p>}
          <form className="input-capsule" onSubmit={(e) => void handleSend(e)}>
            <input
              type="text"
              className="input-field"
              placeholder={mode === 'task' ? 'Describe the file, code, presentation, or analysis you need…' : `Ask ${twinName}...`}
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
                <MessageSquare size={18} color="#a855f7" />
                <span className="twin-drawer-title">Twin Chat History</span>
              </div>
              <button type="button" className="twin-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close Twin chat history">
                <X size={22} />
              </button>
            </div>
            <button
              type="button"
              className="new-chat-btn"
              onClick={() => {
                setDrawerOpen(false);
                handleNewChat();
              }}
            >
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
            <div className="recents-section" style={{ marginTop: 14 }}>
              <div className="recents-title">RECENT TWIN CHATS</div>
              <div className="recents-list">
                {sessions.length > 0 ? (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className={`recent-chat-item ${s.id === sessionId ? 'active' : ''}`}
                      onClick={() => {
                        setDrawerOpen(false);
                        void handleSelectSession(s.id);
                      }}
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
          <div className="twin-drawer-backdrop" onClick={() => setDrawerOpen(false)} />
        </div>
      )}
    </div>
  );
}
