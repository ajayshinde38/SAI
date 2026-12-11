import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  CirclePlus,
  Copy,
  Cpu,
  Heart,
  Menu,
  MessageSquare,
  Mic,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import ToastBanner from '../components/ToastBanner';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { streamSsePost } from '../lib/sse';
import { renderMarkdown } from '../utils/markdown';
import { getSkyState } from '../utils/sky';

const LOCAL_SAI_GREETING =
  'Namaste 🙏 I\'m SAI — here to enrich your personal "i" — Insights as you move from Point A to Point B.';

const MAX_MESSAGE_CHARS = 4000;

function speechLangForProfile(lang) {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  if (lang === 'hinglish') return 'en-IN';
  return 'en-US';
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

export default function SaiChatPage() {
  const navigate = useNavigate();
  const { sessionId: routeSessionId } = useParams();
  const { user, profile } = useAppAuth();

  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([
    { id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' },
  ]);
  const [welcomeActions, setWelcomeActions] = useState([]);
  const [crisisActive, setCrisisActive] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [awaitingFirstToken, setAwaitingFirstToken] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toastMsg, setToastMsg] = useState(null);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const [listening, setListening] = useState(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const [tabVisible, setTabVisible] = useState(
    typeof document !== 'undefined' ? !document.hidden : true
  );
  const [skyState, setSkyState] = useState(() => getSkyState(new Date()));

  const abortRef = useRef(null);
  const recognitionRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const autoScrollRef = useRef(true);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const isMobile = windowWidth < 960;
  const userName = profile?.displayName?.split(' ')[0] || user?.firstName || 'Seeker';

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onVisibility = () => setTabVisible(!document.hidden);

    window.addEventListener('resize', onResize);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    const skyTimer = setInterval(() => setSkyState(getSkyState(new Date())), 60_000);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(skyTimer);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchText.trim()), 250);
    return () => clearTimeout(t);
  }, [searchText]);

  const fetchSessions = useCallback(
    async (cursor = null, append = false) => {
      setSessionsLoading(true);
      try {
        const res = await apiClient.listSessions({
          kind: 'sai',
          q: debouncedSearch || undefined,
          cursor: cursor || undefined,
          limit: 20,
        });
        setSessions((prev) => (append ? [...prev, ...res.sessions] : res.sessions));
        setNextCursor(res.nextCursor);
      } catch {
        // leave existing list
      } finally {
        setSessionsLoading(false);
      }
    },
    [debouncedSearch]
  );

  useEffect(() => {
    void fetchSessions(null, false);
  }, [fetchSessions]);

  const loadSession = useCallback(
    async (id) => {
      try {
        const res = await apiClient.getSession(id);
        setSessionId(id);
        setChatError(null);
        const loaded =
          res.messages.length > 0
            ? res.messages
            : [{ id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' }];
        setMessages(loaded);
        if (routeSessionId !== id) {
          navigate(`/chat/${id}`, { replace: true });
        }
      } catch (err) {
        if (err?.status === 404) {
          setSessionId(null);
          setSessions((prev) => prev.filter((session) => session.id !== id));
          setMessages([
            { id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' },
          ]);
          setChatError('This conversation is no longer available. Send a message to start a new chat.');
          navigate('/chat', { replace: true });
          return;
        }
        setChatError(err?.message || 'Could not load conversation.');
      }
    },
    [navigate, routeSessionId]
  );

  useEffect(() => {
    if (routeSessionId && routeSessionId !== sessionId) {
      void loadSession(routeSessionId);
    }
  }, [routeSessionId, sessionId, loadSession]);

  useEffect(() => {
    if (routeSessionId || sessionId) return;
    let active = true;
    apiClient
      .getWelcome()
      .then((res) => {
        if (!active) return;
        if (res.openActions?.length) setWelcomeActions(res.openActions);
        if (res.line) {
          setMessages([
            { id: 'welcome-back', role: 'assistant', content: res.line, status: 'complete' },
          ]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [routeSessionId, sessionId]);

  const stars = useMemo(
    () =>
      Array.from({ length: 90 }, (_, idx) => ({
        id: idx,
        left: `${((idx * 37) % 100).toFixed(1)}%`,
        top: `${((idx * 61) % 100).toFixed(1)}%`,
        size: idx % 4 === 0 ? '2px' : '1.2px',
        duration: `${3 + (idx % 4)}s`,
        delay: `${idx % 5}s`,
        isBright: idx % 4 === 0,
        isCyan: idx % 7 === 0,
      })),
    []
  );

  const handleScroll = () => {
    if (!scrollAreaRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    const nearBottom = scrollHeight - scrollTop - clientHeight < 100;
    autoScrollRef.current = nearBottom;
    setShowJumpLatest(!nearBottom);
  };

  useEffect(() => {
    if (autoScrollRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [messages, isStreaming, reducedMotion]);

  const jumpToLatest = () => {
    autoScrollRef.current = true;
    setShowJumpLatest(false);
    messagesEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleNewChat = () => {
    if (isStreaming) abortRef.current?.abort();
    setSessionId(null);
    setChatError(null);
    setDrawerOpen(false);
    setMessages([
      { id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' },
    ]);
    navigate('/chat', { replace: true });
  };

  const runStream = async (endpoint, payload, restoreTextOnFail) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setAwaitingFirstToken(true);
    setChatError(null);
    autoScrollRef.current = true;

    const streamingMsgId = `stream_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: streamingMsgId, role: 'assistant', content: '', status: 'complete' },
    ]);

    let activeSid = sessionId;

    try {
      await streamSsePost(
        endpoint,
        payload,
        {
          onSession: ({ sessionId: sid }) => {
            activeSid = sid;
            setSessionId(sid);
            if (routeSessionId !== sid) {
              navigate(`/chat/${sid}`, { replace: true });
            }
          },
          onSafety: ({ level }) => {
            if (level === 'crisis') {
              setCrisisActive(true);
            }
          },
          onToken: ({ t }) => {
            setAwaitingFirstToken(false);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId ? { ...m, content: `${m.content}${t}` } : m
              )
            );
          },
          onDone: ({ messageId }) => {
            setAwaitingFirstToken(false);
            if (messageId) {
              setMessages((prev) =>
                prev.map((m) => (m.id === streamingMsgId ? { ...m, id: messageId } : m))
              );
            }
            void fetchSessions(null, false);
          },
          onError: ({ message }) => {
            setAwaitingFirstToken(false);
            setChatError(message);
            setMessages((prev) => prev.filter((m) => m.id !== streamingMsgId || m.content.length > 0));
            if (restoreTextOnFail) setInputText(restoreTextOnFail);
          },
        },
        controller.signal
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setChatError(err?.message || 'Failed to send message.');
        setMessages((prev) => prev.filter((m) => m.id !== streamingMsgId || m.content.length > 0));
        if (restoreTextOnFail) setInputText(restoreTextOnFail);
      }
    } finally {
      setIsStreaming(false);
      setAwaitingFirstToken(false);
      abortRef.current = null;
      if (activeSid) {
        void fetchSessions(null, false);
      }
    }
  };

  const handleSend = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isStreaming || trimmed.length > MAX_MESSAGE_CHARS) return;
    if (!isOnline) {
      setChatError('You appear to be offline. Check your connection and retry.');
      return;
    }

    const clientMsgId = makeUuid();
    setMessages((prev) => [
      ...prev,
      { id: clientMsgId, role: 'user', content: trimmed, status: 'complete' },
    ]);
    setInputText('');

    await runStream(
      '/chat/stream',
      {
        sessionId: sessionId || null,
        kind: 'sai',
        message: trimmed,
        clientMsgId,
      },
      trimmed
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setAwaitingFirstToken(false);
    setMessages((prev) =>
      prev.map((m, i) => (i === prev.length - 1 && m.role === 'assistant' ? { ...m, status: 'partial' } : m))
    );
  };

  const handleRegenerate = async () => {
    if (!sessionId || isStreaming) return;
    setMessages((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].role === 'assistant') {
        return prev.slice(0, -1);
      }
      return prev;
    });
    await runStream('/chat/regenerate', { sessionId }, null);
  };

  const handleEndSession = async () => {
    if (!sessionId) {
      showToast('Start a conversation first before analyzing.');
      return;
    }
    try {
      const res = await apiClient.endSession(sessionId);
      if (res.status === 'insufficient_data') {
        showToast('Share at least 3 messages so SAI has enough context to analyze.');
      } else {
        showToast('Your dashboard will update in a moment.');
      }
    } catch (err) {
      showToast(err?.message || 'Could not queue session analysis.');
    }
  };

  const handleRenameSubmit = async (id) => {
    const clean = renameText.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    try {
      await apiClient.renameSession(id, clean);
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: clean } : s)));
      setRenamingId(null);
    } catch (err) {
      showToast(err?.message || 'Rename failed.');
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await apiClient.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (sessionId === id) {
        handleNewChat();
      }
    } catch (err) {
      showToast(err?.message || 'Delete failed.');
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleToggleVoice = () => {
    if (!speechSupported) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = speechLangForProfile(profile?.language);
      recognition.onstart = () => setListening(true);
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputText(transcript.slice(0, MAX_MESSAGE_CHARS));
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend(e);
    }
  };

  const renderSidebarBody = () => (
    <>
      <button className="new-chat-btn" onClick={handleNewChat}>
        <CirclePlus size={18} />
        <span>New Chat</span>
      </button>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderRadius: 12,
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          marginTop: 10,
        }}
      >
        <Search size={14} color="#9ca3af" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search chats..."
          aria-label="Search recent chats"
          style={{
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#fff',
            fontSize: 12,
            width: '100%',
          }}
        />
      </div>

      <div className="recents-section" style={{ marginTop: 14 }}>
        <div className="recents-title">RECENT CHATS</div>
        <div className="recents-list">
          {sessionsLoading && sessions.length === 0 ? (
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', padding: '8px 0' }}>
              Loading sessions...
            </div>
          ) : sessions.length > 0 ? (
            sessions.map((s) => (
              <div
                key={s.id}
                className="recent-chat-item"
                style={{
                  cursor: 'pointer',
                  background: s.id === sessionId ? 'rgba(168, 85, 247, 0.16)' : undefined,
                  borderRadius: 10,
                  padding: '6px 8px',
                }}
              >
                <MessageSquare size={15} style={{ color: 'rgba(255,255,255,0.6)', flexShrink: 0 }} />
                <div
                  className="recent-chat-info"
                  style={{ flex: 1, minWidth: 0 }}
                  onClick={() => {
                    setDrawerOpen(false);
                    void loadSession(s.id);
                  }}
                >
                  {renamingId === s.id ? (
                    <input
                      value={renameText}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameText(e.target.value)}
                      onBlur={() => void handleRenameSubmit(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleRenameSubmit(s.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      style={{
                        width: '100%',
                        background: 'rgba(0,0,0,0.6)',
                        border: '1px solid #00e5ff',
                        borderRadius: 6,
                        color: '#fff',
                        fontSize: 12,
                        padding: '2px 6px',
                      }}
                    />
                  ) : (
                    <>
                      <div className="recent-chat-name">{s.title || 'New Reflection'}</div>
                      <div className="recent-chat-time">
                        {new Date(s.lastMessageAt).toLocaleDateString()}
                      </div>
                    </>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    aria-label="Rename chat"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingId(s.id);
                      setRenameText(s.title || '');
                    }}
                    style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete chat"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteSession(s.id);
                    }}
                    style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div style={{ padding: '8px 0', fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
              No past sessions yet.
            </div>
          )}

          {nextCursor && (
            <button
              type="button"
              onClick={() => void fetchSessions(nextCursor, true)}
              style={{
                marginTop: 8,
                width: '100%',
                padding: '6px 10px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#00e5ff',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Load more
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          marginTop: 14,
          paddingTop: 12,
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <button
          type="button"
          className="twin-drawer-btn"
          onClick={() => navigate(profile?.twinEnabled ? '/twin-chat' : '/digital-twin')}
        >
          <Cpu size={16} color="#a855f7" />
          <span>Chat-TWIN</span>
        </button>
        <button type="button" className="twin-drawer-btn" onClick={() => navigate('/soul-matrix')}>
          <User size={16} color="#ffffff" />
          <span>View-Life on DashBoard</span>
        </button>
        <button type="button" className="twin-drawer-btn" onClick={() => navigate('/healing')}>
          <Heart size={16} color="#00ffcc" />
          <span>Act-Heal Me</span>
        </button>
        <button type="button" className="twin-drawer-btn" onClick={() => navigate('/settings')}>
          <Settings size={16} color="#9ca3af" />
          <span>Settings &amp; Privacy</span>
        </button>
      </div>
    </>
  );

  return (
    <div
      className="twin-chat-container"
      style={{
        background: skyState.gradient,
      }}
    >
      <ToastBanner message={toastMsg} />

      <div
        className="stars-overlay"
        style={{
          opacity: skyState.starOpacity,
          animationPlayState: tabVisible && !reducedMotion ? 'running' : 'paused',
        }}
      >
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
              animation: reducedMotion ? 'none' : undefined,
              animationDuration: star.duration,
              animationDelay: star.delay,
              animationPlayState: tabVisible && !reducedMotion ? 'running' : 'paused',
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
              <div className="sidebar-subtitle">SAI CONSCIOUSNESS</div>
            </div>
          </div>

          {renderSidebarBody()}
        </div>
      </aside>

      <div className="twin-chat-main">
        <header className="twin-chat-header">
          <div className="header-left">
            {isMobile && (
              <button
                className="back-btn"
                aria-label="Open navigation drawer"
                onClick={() => setDrawerOpen(true)}
              >
                <Menu size={20} />
              </button>
            )}
            <div>
              <h1 className="header-greeting">
                Hey <span>{userName}</span>
              </h1>
              <p className="header-subtitle">{skyState.modeLabel} • Reflective Guide</p>
            </div>
          </div>
          <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={handleEndSession}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                background: 'rgba(0, 229, 255, 0.12)',
                border: '1px solid rgba(0, 229, 255, 0.35)',
                color: '#00e5ff',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={13} />
              <span>End session &amp; analyze</span>
            </button>
          </div>
        </header>

        {!isOnline && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.18)',
              borderBottom: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fecaca',
              fontSize: 12,
              padding: '8px 16px',
              textAlign: 'center',
            }}
          >
            Network connection offline. Messages will resume when reconnected.
          </div>
        )}

        {crisisActive && (
          <div
            role="alert"
            style={{
              background: 'rgba(168, 85, 247, 0.18)',
              borderBottom: '1px solid rgba(192, 132, 252, 0.45)',
              color: '#f3e8ff',
              fontSize: 12,
              padding: '10px 16px',
              textAlign: 'center',
            }}
          >
            Immediate support (India): <strong>Tele-MANAS 14416</strong> (1-800-891-4416) •{' '}
            <strong>Emergency 112</strong> • Outside India: <strong>findahelpline.com</strong>
          </div>
        )}

        <main
          className="messages-scroll-area"
          ref={scrollAreaRef}
          onScroll={handleScroll}
          role="log"
          aria-live="polite"
        >
          {messages.map((msg, idx) => {
            const isAi = msg.role === 'assistant';
            const isLastAi = isAi && idx === messages.length - 1;
            return (
              <div key={msg.id} className={`message-row ${isAi ? 'row-left' : 'row-right'}`}>
                {isAi && (
                  <div
                    className="twin-avatar-circle"
                    style={{
                      overflow: 'hidden',
                      border: '1.5px solid rgba(255,255,255,0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#050510',
                      padding: 4,
                    }}
                  >
                    <img
                      src="/logo_in_white.svg"
                      alt="SAI"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </div>
                )}

                <div className={`message-bubble ${isAi ? 'bubble-twin' : 'bubble-user'}`}>
                  {isAi ? (
                    msg.content ? (
                      <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                    ) : awaitingFirstToken ? (
                      <span style={{ opacity: 0.7, fontStyle: 'italic' }}>SAI is reflecting...</span>
                    ) : null
                  ) : (
                    msg.content
                  )}

                  {msg.status === 'partial' && (
                    <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4 }}>
                      (Response stopped — partial saved)
                    </div>
                  )}

                  {msg.id === 'welcome-back' && welcomeActions.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={async () => {
                          const target = welcomeActions[0];
                          await apiClient.patchAction(target.id, 'done');
                          setWelcomeActions((prev) => prev.slice(1));
                          showToast('Marked action as done 🙏');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          background: 'rgba(16, 185, 129, 0.2)',
                          border: '1px solid rgba(16, 185, 129, 0.45)',
                          color: '#6ee7b7',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}
                      >
                        ✓ Done
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const target = welcomeActions[0];
                          await apiClient.patchAction(target.id, 'not_acted');
                          setWelcomeActions((prev) => prev.slice(1));
                          showToast('No pressure — noted for reflection.');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          color: '#e5e7eb',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}
                      >
                        Not yet
                      </button>
                    </div>
                  )}

                  {isAi && msg.content && msg.id !== 'local-greeting' && msg.id !== 'welcome-back' && !isStreaming && (
                    <div style={{ display: 'flex', gap: 10, marginTop: 8, opacity: 0.75 }}>
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#cbd5e1',
                          fontSize: 11,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        {copiedId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      {isLastAi && sessionId && (
                        <button
                          type="button"
                          onClick={() => void handleRegenerate()}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#cbd5e1',
                            fontSize: 11,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <RefreshCw size={12} />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {chatError && (
            <div
              style={{
                margin: '10px auto',
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fecaca',
                fontSize: 12,
                maxWidth: 480,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span>{chatError}</span>
              <button
                type="button"
                onClick={() => setChatError(null)}
                style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                Dismiss
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </main>

        {showJumpLatest && (
          <button
            type="button"
            onClick={jumpToLatest}
            style={{
              position: 'absolute',
              bottom: 105,
              right: 28,
              zIndex: 20,
              padding: '8px 14px',
              borderRadius: 999,
              background: 'rgba(15, 15, 32, 0.92)',
              border: '1px solid rgba(0, 229, 255, 0.4)',
              color: '#00e5ff',
              fontSize: 12,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ArrowDown size={14} />
            <span>Jump to latest</span>
          </button>
        )}

        <footer className="input-footer">
          <form className="input-capsule" onSubmit={handleSend}>
            <textarea
              rows={1}
              className="input-field"
              placeholder={isStreaming ? 'SAI is reflecting...' : 'Share what is on your mind...'}
              value={inputText}
              maxLength={MAX_MESSAGE_CHARS}
              disabled={isStreaming}
              onKeyDown={handleKeyDown}
              onChange={(e) => setInputText(e.target.value)}
              style={{ resize: 'none', paddingTop: 10, paddingBottom: 10 }}
            />

            {inputText.length >= 3500 && (
              <span
                style={{
                  fontSize: 10,
                  color: inputText.length >= MAX_MESSAGE_CHARS ? '#f87171' : '#9ca3af',
                  marginRight: 6,
                }}
              >
                {inputText.length}/{MAX_MESSAGE_CHARS}
              </span>
            )}

            {speechSupported && (
              <button
                type="button"
                className="mic-btn"
                aria-label="Voice input"
                onClick={handleToggleVoice}
                disabled={isStreaming}
                style={
                  listening
                    ? {
                        color: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.15)',
                        borderRadius: '18px',
                      }
                    : {}
                }
              >
                <Mic size={20} />
              </button>
            )}

            {isStreaming ? (
              <button
                type="button"
                className="send-btn active"
                onClick={handleStop}
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square size={14} />
              </button>
            ) : (
              <button
                type="submit"
                className={`send-btn ${inputText.trim() ? 'active' : 'disabled'}`}
                disabled={!inputText.trim()}
                title="Send Message"
                aria-label="Send Message"
              >
                <Send size={16} />
              </button>
            )}
          </form>

          <div className="grounding-text-container">
            <div className="grounding-text">
              SAI IS A REFLECTIVE GUIDE — NOT A THERAPIST OR MEDICAL SERVICE
            </div>
          </div>
        </footer>
      </div>

      {drawerOpen && (
        <div className="twin-drawer-overlay">
          <div className="twin-drawer-content">
            <div className="twin-drawer-header">
              <div className="twin-drawer-brand">
                <img src="/logo_in_white.svg" alt="Kaal Quant Logo" className="twin-drawer-logo" />
                <span className="twin-drawer-title">Kaal Quant</span>
              </div>
              <button className="twin-drawer-close" onClick={() => setDrawerOpen(false)}>
                <X size={22} />
              </button>
            </div>
            {renderSidebarBody()}
          </div>
          <div className="twin-drawer-backdrop" onClick={() => setDrawerOpen(false)} />
        </div>
      )}
    </div>
  );
}
