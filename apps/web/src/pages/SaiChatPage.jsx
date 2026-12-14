import { INDIA_SUPPORT } from '@sai/shared';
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
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { parseTwinTask } from '@sai/shared';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import AmbientSkyBackground from '../components/AmbientSkyBackground';
import ToastBanner from '../components/ToastBanner';
import TwinCosmosBackground from '../components/TwinCosmosBackground';
import TwinTaskResult from '../components/TwinTaskResult';
import MatrixTwinAvatar from '../components/MatrixTwinAvatar';
import { useProfilePhoto } from '../hooks/useProfilePhoto';
import { useAmbient } from '../context/AmbientContext';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { streamSsePost } from '../lib/sse';
import { renderMarkdown } from '../utils/markdown';
import { analyzeMoodForWeather } from '../utils/sky';
import { shouldUseTwinTaskMode } from '../utils/twinComposer';
import { appendTwinProgress, requestTaskAlertPermission, sendTaskCompletionAlert } from '../utils/twinExecution';

const LOCAL_SAI_GREETING =
  'Namaste _/\\_, I am SAI — here to enrich your personal "i" — Insights as you move from Point A to Point B.';

const TWIN_GREETING =
  "Hello! I'm your Digital Twin — here to replicate your work consciousness and incorporate your qualitative insights into quantitative work — so that you have more mental space and time.";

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

export default function SaiChatPage({ initialMode }) {
  const { avatarUrl: twinAvatarUrl } = useProfilePhoto();
  const navigate = useNavigate();
  const location = useLocation();
  const { sessionId: routeSessionId } = useParams();
  const { user, profile } = useAppAuth();
  const { solarState, weatherState, setWeatherState, chatMode, setChatMode, toggleChatMode } = useAmbient();

  const isTwinMode = chatMode === 'twin';

  const [threads, setThreads] = useState({
    sai: {
      sessionId: null,
      messages: [{ id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' }],
    },
    twin: {
      sessionId: null,
      messages: [{ id: 'twin-greeting', role: 'assistant', content: TWIN_GREETING, status: 'complete' }],
    },
  });

  const activeThread = threads[isTwinMode ? 'twin' : 'sai'];
  const sessionId = activeThread.sessionId;
  const messages = activeThread.messages;

  const setThreadSessionId = useCallback((modeKey, sid) => {
    setThreads((prev) => ({
      ...prev,
      [modeKey]: { ...prev[modeKey], sessionId: sid },
    }));
  }, []);

  const setThreadMessages = useCallback((modeKey, updater) => {
    setThreads((prev) => {
      const current = prev[modeKey].messages;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return {
        ...prev,
        [modeKey]: { ...prev[modeKey], messages: next },
      };
    });
  }, []);

  const setMessages = useCallback(
    (updater) => setThreadMessages(isTwinMode ? 'twin' : 'sai', updater),
    [isTwinMode, setThreadMessages]
  );

  const [twinState, setTwinState] = useState(null);
  const [twinUnavailable, setTwinUnavailable] = useState(false);
  const attachmentInputRef = useRef(null);
  const [attachment, setAttachment] = useState(null);
  const taskAlertIdsRef = useRef(new Set());
  const terminalTaskStatesRef = useRef(new Map());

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
  const [neutralStreak, setNeutralStreak] = useState(0);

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

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchText.trim()), 250);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    if (initialMode === 'twin' || location.state?.mode === 'twin') {
      setChatMode('twin');
    } else if (initialMode === 'sai' || location.state?.mode === 'sai') {
      setChatMode('sai');
    }
  }, [initialMode, location.state?.mode, setChatMode]);

  useEffect(() => {
    let active = true;
    apiClient
      .getTwin()
      .then((state) => {
        if (active) setTwinState(state);
      })
      .catch((err) => {
        if (active && err?.status === 404) setTwinUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchSessions = useCallback(
    async (cursor = null, append = false) => {
      setSessionsLoading(true);
      try {
        const res = await apiClient.listSessions({
          kind: isTwinMode ? 'twin' : 'sai',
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
    [debouncedSearch, isTwinMode]
  );

  useEffect(() => {
    void fetchSessions(null, false);
  }, [fetchSessions]);

  const loadSession = useCallback(
    async (id) => {
      try {
        const res = await apiClient.getSession(id);
        const targetMode = res.session?.kind === 'twin' ? 'twin' : 'sai';
        const greeting = targetMode === 'twin' ? TWIN_GREETING : LOCAL_SAI_GREETING;
        const greetingId = targetMode === 'twin' ? 'twin-greeting' : 'local-greeting';
        setChatMode(targetMode);
        setThreadSessionId(targetMode, id);
        setChatError(null);
        const loaded =
          res.messages.length > 0
            ? res.messages
            : [{ id: greetingId, role: 'assistant', content: greeting, status: 'complete' }];
        setThreadMessages(targetMode, loaded);
        if (routeSessionId !== id) {
          navigate(`/chat/${id}`, { replace: true });
        }
      } catch (err) {
        if (err?.status === 404) {
          const modeKey = isTwinMode ? 'twin' : 'sai';
          setThreadSessionId(modeKey, null);
          setSessions((prev) => prev.filter((session) => session.id !== id));
          setThreadMessages(modeKey, [
            {
              id: isTwinMode ? 'twin-greeting' : 'local-greeting',
              role: 'assistant',
              content: isTwinMode ? TWIN_GREETING : LOCAL_SAI_GREETING,
              status: 'complete',
            },
          ]);
          setChatError('This conversation is no longer available. Send a message to start a new chat.');
          navigate('/chat', { replace: true });
          return;
        }
        setChatError(err?.message || 'Could not load conversation.');
      }
    },
    [navigate, routeSessionId, setChatMode, setThreadMessages, setThreadSessionId, isTwinMode]
  );

  useEffect(() => {
    if (routeSessionId && routeSessionId !== sessionId) {
      void loadSession(routeSessionId);
    }
  }, [routeSessionId, sessionId, loadSession]);

  useEffect(() => {
    if (routeSessionId || threads.sai.sessionId) return;
    let active = true;
    apiClient
      .getWelcome()
      .then((res) => {
        if (!active) return;
        if (res.openActions?.length) setWelcomeActions(res.openActions);
        if (res.line) {
          setThreadMessages('sai', [
            { id: 'welcome-back', role: 'assistant', content: res.line, status: 'complete' },
          ]);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [routeSessionId, threads.sai.sessionId, setThreadMessages]);

  useEffect(() => {
    if (location.state?.newChat) {
      if (isStreaming) abortRef.current?.abort();
      const targetMode = location.state?.mode || (isTwinMode ? 'twin' : 'sai');
      setChatMode(targetMode);
      setThreadSessionId(targetMode, null);
      setChatError(null);
      if (targetMode === 'sai') {
        setWeatherState('clear');
        setNeutralStreak(0);
      } else {
        setAttachment(null);
      }
      setThreadMessages(targetMode, [
        {
          id: targetMode === 'twin' ? 'twin-greeting' : 'local-greeting',
          role: 'assistant',
          content: targetMode === 'twin' ? TWIN_GREETING : LOCAL_SAI_GREETING,
          status: 'complete',
        },
      ]);
      navigate('/chat', { replace: true, state: null });
    }
  }, [
    location.state?.newChat,
    location.state?.mode,
    isStreaming,
    isTwinMode,
    navigate,
    setChatMode,
    setThreadMessages,
    setThreadSessionId,
    setWeatherState,
  ]);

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
    const modeKey = isTwinMode ? 'twin' : 'sai';
    setThreadSessionId(modeKey, null);
    setChatError(null);
    setDrawerOpen(false);
    if (modeKey === 'sai') {
      setWeatherState('clear');
      setNeutralStreak(0);
    } else {
      setAttachment(null);
    }
    setThreadMessages(modeKey, [
      {
        id: modeKey === 'twin' ? 'twin-greeting' : 'local-greeting',
        role: 'assistant',
        content: modeKey === 'twin' ? TWIN_GREETING : LOCAL_SAI_GREETING,
        status: 'complete',
      },
    ]);
    navigate('/chat', { replace: true });
  };

  const enableTaskAlert = async (id) => {
    const permission = await requestTaskAlertPermission();
    if (permission !== 'enabled') return permission;
    const terminal = terminalTaskStatesRef.current.get(id);
    if (terminal === 'completed') return sendTaskCompletionAlert(id) ? 'enabled' : 'unavailable';
    if (terminal) return 'unavailable';
    taskAlertIdsRef.current.add(id);
    return 'enabled';
  };

  const runStream = async (endpoint, payload, restoreTextOnFail, targetMode = isTwinMode ? 'twin' : 'sai') => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setAwaitingFirstToken(true);
    setChatError(null);
    autoScrollRef.current = true;

    const streamingMsgId = `stream_${Date.now()}`;
    const isTask = targetMode === 'twin' && payload.mode === 'task';
    let taskOutputReceived = false;
    const finishExecution = (state, error) => {
      if (!isTask || terminalTaskStatesRef.current.has(streamingMsgId)) return;
      terminalTaskStatesRef.current.set(streamingMsgId, state);
      if (state !== 'completed') taskAlertIdsRef.current.delete(streamingMsgId);
      setThreadMessages(targetMode, (prev) => prev.map((message) => message.execution?.id === streamingMsgId
        ? { ...message, execution: { ...message.execution, state, error, finishedAt: Date.now() } } : message));
    };
    setThreadMessages(targetMode, (prev) => [
      ...prev,
      {
        id: streamingMsgId, role: 'assistant', content: '', status: 'complete',
        ...(isTask ? { execution: { id: streamingMsgId, startedAt: Date.now(), state: 'running', events: [] } } : {})
      },
    ]);

    let activeSid = threads[targetMode].sessionId;

    try {
      await streamSsePost(
        endpoint,
        payload,
        {
          onEvent: (event, data) => {
            if (event === 'progress' && isTask) {
              setThreadMessages(targetMode, (prev) => prev.map((message) => message.execution?.id === streamingMsgId
                ? { ...message, execution: appendTwinProgress(message.execution, data) } : message));
            }
          },
          onSession: ({ sessionId: sid }) => {
            activeSid = sid;
            setThreadSessionId(targetMode, sid);
            if (routeSessionId !== sid) {
              navigate(`/chat/${sid}`, { replace: true });
            }
          },
          onSafety: ({ level }) => {
            if (level === 'crisis') {
              setCrisisActive(true);
              finishExecution('cancelled', 'Task paused to provide a support response.');
            }
          },
          onToken: ({ t }) => {
            if (isTask && parseTwinTask(t)) taskOutputReceived = true;
            setAwaitingFirstToken(false);
            setThreadMessages(targetMode, (prev) =>
              prev.map((m) =>
                m.id === streamingMsgId ? { ...m, content: `${m.content}${t}` } : m
              )
            );
          },
          onDone: ({ messageId }) => {
            setAwaitingFirstToken(false);
            finishExecution(controller.signal.aborted ? 'cancelled' : taskOutputReceived ? 'completed' : 'cancelled',
              taskOutputReceived ? undefined : 'No task result was produced; see the Twin reply.');
            if (terminalTaskStatesRef.current.get(streamingMsgId) === 'completed' && taskAlertIdsRef.current.delete(streamingMsgId)) {
              sendTaskCompletionAlert(streamingMsgId);
            }
            if (messageId) {
              setThreadMessages(targetMode, (prev) =>
                prev.map((m) => (m.id === streamingMsgId ? { ...m, id: messageId } : m))
              );
            }
            void fetchSessions(null, false);
          },
          onError: ({ message }) => {
            setAwaitingFirstToken(false);
            finishExecution('failed', message);
            setChatError(message);
            setThreadMessages(targetMode, (prev) =>
              prev.filter((m) => m.id !== streamingMsgId || m.content.length > 0 || m.execution)
            );
            if (restoreTextOnFail) setInputText(restoreTextOnFail);
          },
        },
        controller.signal
      );
    } catch (err) {
      finishExecution(controller.signal.aborted ? 'cancelled' : 'failed', controller.signal.aborted ? 'Task stopped.' : err?.message);
      if (!controller.signal.aborted) {
        setChatError(err?.message || 'Failed to send message.');
        setThreadMessages(targetMode, (prev) =>
          prev.filter((m) => m.id !== streamingMsgId || m.content.length > 0 || m.execution)
        );
        if (restoreTextOnFail) setInputText(restoreTextOnFail);
      }
    } finally {
      setIsStreaming(false);
      setAwaitingFirstToken(false);
      finishExecution(controller.signal.aborted ? 'cancelled' : 'failed', controller.signal.aborted ? 'Task stopped.' : 'Connection closed before task completion. Please retry.');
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

    if (isTwinMode && twinState && !twinState.consented) {
      navigate('/digital-twin');
      return;
    }

    const modeKey = isTwinMode ? 'twin' : 'sai';
    const effectiveTwinSubMode = isTwinMode
      ? shouldUseTwinTaskMode(trimmed, Boolean(attachment))
      : 'reflect';

    if (!isTwinMode) {
      const moodUpdate = analyzeMoodForWeather(trimmed, weatherState, neutralStreak);
      setWeatherState(moodUpdate.weatherState);
      setNeutralStreak(moodUpdate.neutralStreak);
    }

    const activeAttachment = isTwinMode && effectiveTwinSubMode === 'task' ? attachment : null;
    const clientMsgId = makeUuid();
    setThreadMessages(modeKey, (prev) => [
      ...prev,
      { id: clientMsgId, role: 'user', content: trimmed, status: 'complete' },
    ]);
    setInputText('');
    if (activeAttachment) setAttachment(null);

    await runStream(
      '/chat/stream',
      {
        sessionId: sessionId || null,
        kind: modeKey,
        message: trimmed,
        clientMsgId,
        ...(isTwinMode ? { mode: effectiveTwinSubMode } : {}),
        ...(activeAttachment ? { attachment: activeAttachment } : {}),
      },
      trimmed,
      modeKey
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setAwaitingFirstToken(false);
    setMessages((prev) =>
      prev.map((m, i) => (i === prev.length - 1 && m.role === 'assistant'
        ? { ...m, status: 'partial', ...(m.execution ? { execution: { ...m.execution, state: 'cancelled', finishedAt: Date.now() } } : {}) } : m))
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
    </>
  );

  return (
    <div className="twin-chat-container sai-chat-fullscreen">
      <ToastBanner message={toastMsg} />

      <div className="twin-chat-main" style={{ position: 'relative', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: isTwinMode ? 0 : 1,
            transition: 'opacity 0.65s ease',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <AmbientSkyBackground
            solarState={solarState}
            weatherState={weatherState}
            animate={tabVisible && !reducedMotion && !isTwinMode}
          />
        </div>
        <TwinCosmosBackground
          active={isTwinMode}
          animate={tabVisible && !reducedMotion}
        />

        {!isOnline && (
          <div
            style={{
              position: 'relative',
              zIndex: 8,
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
              position: 'relative',
              zIndex: 8,
              background: 'rgba(168, 85, 247, 0.18)',
              borderBottom: '1px solid rgba(192, 132, 252, 0.45)',
              color: '#f3e8ff',
              fontSize: 12,
              padding: '10px 16px',
              textAlign: 'center',
            }}
          >
            Immediate support (India): <a href={INDIA_SUPPORT.mentalHealthHref} className="underline">Tele-MANAS {INDIA_SUPPORT.mentalHealthPhone}</a> •{' '}
            <a href={INDIA_SUPPORT.emergencyHref} className="underline">Emergency {INDIA_SUPPORT.emergencyPhone}</a> • Outside India: local emergency services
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
                      border: isTwinMode
                        ? '1.5px solid rgba(52, 211, 153, 0.55)'
                        : '1.5px solid rgba(255, 255, 255, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#050510',
                      padding: isTwinMode ? 0 : 4,
                    }}
                  >
                    {isTwinMode ? <MatrixTwinAvatar
                      avatarUrl={twinAvatarUrl} alt="Digital Twin"
                      filterMode={twinState?.profile?.filter || 'dramatic'}
                      auraIntensity={twinState?.profile?.auraIntensity ?? 85}
                      sizeClass="w-full h-full rounded-full" compact
                    /> : <img
                      src={
                        '/icons/sai-icon.svg'
                      }
                      alt={isTwinMode ? 'Digital Twin' : 'SAI'}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: isTwinMode ? 'cover' : 'contain',
                      }}
                    />}
                  </div>
                )}

                <div className={`message-bubble ${isAi ? 'bubble-twin' : 'bubble-user'}`}>
                  {isAi ? (
                    isTwinMode ? (
                      <TwinTaskResult
                        content={msg.content}
                        pending={isLastAi && isStreaming}
                        execution={msg.execution}
                        onEnableAlert={enableTaskAlert}
                      />
                    ) : msg.content ? (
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

                  {isAi && msg.content && msg.id !== 'local-greeting' && msg.id !== 'twin-greeting' && msg.id !== 'welcome-back' && !isStreaming && !parseTwinTask(msg.content) && (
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
          {isTwinMode && attachment && <button type="button" disabled={isStreaming} onClick={() => setAttachment(null)}
            className="mb-2 text-xs text-purple-200 cursor-pointer" aria-label="Remove attachment">{attachment.name} ×</button>}
          <div
            className="composer-row"
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              width: '100%',
            }}
          >
            <button
              type="button"
              role="switch"
              aria-checked={isTwinMode}
              aria-label="Switch between SAI and Digital Twin"
              title={
                isTwinMode
                  ? 'Digital Twin active — click to switch to SAI'
                  : 'SAI active — click to switch to Digital Twin'
              }
              className={`chat-mode-toggle ${isTwinMode ? 'is-twin' : 'is-sai'}`}
              onClick={() => {
                const twinVisitedKey = `sai_twin_edit_visited_${user?.id || 'anon'}`;
                const hasVisitedTwinEdit =
                  typeof window !== 'undefined' &&
                  window.localStorage?.getItem(twinVisitedKey) === '1';
                const isTwinConfigured = Boolean(
                  twinState?.twin?.soulCard?.unlocked ||
                  twinState?.twin?.avatarUrl ||
                  twinAvatarUrl
                );
                if (!isTwinMode && (!hasVisitedTwinEdit || !isTwinConfigured)) {
                  try {
                    window.localStorage?.setItem(twinVisitedKey, '1');
                  } catch {
                    // ignore storage errors
                  }
                  navigate('/digital-twin');
                  return;
                }
                const nextMode = isTwinMode ? 'sai' : 'twin';
                const nextSessionId = threads[nextMode]?.sessionId;
                toggleChatMode();
                if (routeSessionId) {
                  navigate(nextSessionId ? `/chat/${nextSessionId}` : '/chat', { replace: true });
                }
              }}
            >
              <span className="chat-mode-toggle-knob" />
              <span className="chat-mode-toggle-slot">
                <img
                  src="/icons/sai-icon.svg"
                  alt="SAI"
                  draggable={false}
                  style={{
                    opacity: !isTwinMode ? 1 : 0.48,
                    transform: !isTwinMode ? 'scale(1.06)' : 'scale(0.88)',
                    filter: !isTwinMode ? 'drop-shadow(0 0 6px rgba(255,255,255,0.7))' : 'none',
                  }}
                />
              </span>
              <span className="chat-mode-toggle-slot">
                <span style={{
                  width: 26,
                  height: 26,
                  display: 'block',
                  opacity: isTwinMode ? 1 : 0.48,
                  transform: isTwinMode ? 'scale(1.06)' : 'scale(0.88)',
                  transition: 'opacity 0.3s ease, transform 0.3s ease',
                }}>
                  <MatrixTwinAvatar avatarUrl={twinAvatarUrl} alt="Digital Twin"
                    filterMode={twinState?.profile?.filter || 'dramatic'}
                    auraIntensity={twinState?.profile?.auraIntensity ?? 85}
                    sizeClass="w-full h-full rounded-full" compact />
                </span>
              </span>
            </button>

            {isTwinMode && <>
              <button type="button" aria-label="Attach file" title="Attach file" disabled={isStreaming}
                onClick={() => attachmentInputRef.current?.click()}
                className="shrink-0 w-10 h-10 rounded-full border border-purple-300/25 bg-black/25 text-purple-100 hover:bg-purple-500/20 flex items-center justify-center cursor-pointer disabled:opacity-40">
                <Paperclip size={20} />
              </button>
              <input ref={attachmentInputRef} aria-label="Choose attachment"
                type="file"
                accept=".txt,.md,.csv,.json,.js,.ts,.py,.html,.css,.sql"
                disabled={isStreaming}
                style={{ display: 'none' }}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  if (file.size > 24_000 || file.name.length > 100) {
                    setChatError('Use a text file up to 24 KB with a filename under 100 characters.');
                    return;
                  }
                  try {
                    const content = await file.text();
                    if (!content.trim()) throw new Error('The file is empty.');
                    setAttachment({ name: file.name, content });
                  } catch (err) {
                    setChatError(err.message || 'Could not read file.');
                  }
                }}
              />
            </>}
            <form className="input-capsule" onSubmit={handleSend} style={{ flex: 1, minWidth: 0 }}>
              <textarea
                rows={1}
                className="input-field"
                placeholder={
                  isStreaming
                    ? isTwinMode
                      ? 'Digital Twin is working...'
                      : 'SAI is reflecting...'
                    : isTwinMode
                      ? 'Ask your Digital Twin anything...'
                      : 'Share what is on your mind...'
                }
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
          </div>

          <div className="grounding-text-container">
            <div className="grounding-text">
              I AM NOT PERFECT. LET'S TRANSCEND CONSCIOUSNESS
            </div>
          </div>
        </footer>
      </div>

      {drawerOpen && (
        <div className="twin-drawer-overlay">
          <div className="twin-drawer-content">
            <div className="twin-drawer-header">
              <div className="twin-drawer-brand">
                <MessageSquare size={18} color="#00e5ff" />
                <span className="twin-drawer-title">Chat History</span>
              </div>
              <button className="twin-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close chat history">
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
