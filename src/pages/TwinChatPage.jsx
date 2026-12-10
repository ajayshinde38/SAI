import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CirclePlus,
  Clock,
  Code,
  Cpu,
  Download,
  FileText,
  Flame,
  Heart,
  LoaderCircle,
  Menu,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  Terminal,
  User,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/Modal';
import { playCompletionChime } from '../services/audioService';
import {
  generateUUID,
  getChatMessagesForSession,
  getChatSessions,
  getLocalChatSessions,
  getUserData,
  saveChatSession,
} from '../services/storageService';
import { getBackendUrl } from '../utils/env';
import { signTwinJwt } from '../utils/jwt';
import { renderMarkdown, sanitizeTwinText } from '../utils/markdown';

const TWIN_API_BASE = getBackendUrl('/api/v1/twin');

async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function notifyTaskCompletion(promptText, duration, runId) {
  playCompletionChime();

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const shortPrompt = promptText
        ? promptText.substring(0, 60) + (promptText.length > 60 ? '...' : '')
        : 'Task';
      const notif = new Notification('Digital Twin: Task Finished! ✨', {
        body: `Your twin completed "${shortPrompt}" in ${duration}. Click to view outputs & generated files.`,
        icon: '/logo_in_white.svg',
        tag: `twin-task-${runId || Date.now()}`,
      });
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch {
      // ignore
    }
  }

  if (typeof document !== 'undefined' && document.hidden) {
    const origTitle = document.title;
    let count = 0;
    const interval = setInterval(() => {
      document.title = count % 2 === 0 ? '✨ (1) Task Complete!' : origTitle;
      count++;
      if (count > 10) {
        clearInterval(interval);
        document.title = origTitle;
      }
    }, 800);

    const onFocus = () => {
      clearInterval(interval);
      document.title = origTitle;
      window.removeEventListener('focus', onFocus);
    };
    window.addEventListener('focus', onFocus);
  }
}

function UserAvatarCircle() {
  return (
    <div
      className="user-avatar-circle"
      style={{
        overflow: 'hidden',
        borderRadius: '50%',
        width: '34px',
        height: '34px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <img
        src="/user_icon.svg"
        alt="User Icon"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </div>
  );
}

function HeaderProfileAvatar() {
  return (
    <div
      style={{
        width: '34px',
        height: '34px',
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <img
        src="/user_icon.svg"
        alt="Profile"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </div>
  );
}

function LiveExecutionProgressCard({
  activeRun,
  showLogs,
  setShowLogs,
  notifPermission,
  onRequestNotif,
}) {
  if (!activeRun || !activeRun.isActive) return null;
  const elapsedSec = activeRun.elapsedMs / 1000;
  const elapsedFormatted = elapsedSec.toFixed(1);

  return (
    <div className="twin-live-progress-card">
      <div className="twin-progress-top-bar">
        <div className="twin-progress-brand">
          <div className="twin-pulse-indicator" />
          <span className="twin-progress-label">Live Agent Execution</span>
        </div>
        <div className="twin-progress-meta-pills">
          <div className="twin-timer-pill">
            <Clock size={11} />
            <span>{elapsedFormatted}s</span>
          </div>
          <div className="twin-percent-pill">{Math.round(activeRun.percent)}%</div>
        </div>
      </div>

      <div className="twin-progress-track">
        <div
          className="twin-progress-bar-fill"
          style={{ width: `${Math.min(100, Math.max(6, activeRun.percent))}%` }}
        />
      </div>

      <div className="twin-status-headline">
        <LoaderCircle size={15} className="spinner-icon" />
        <span>{activeRun.statusMessage || 'Processing digital twin workspace...'}</span>
      </div>

      {notifPermission === 'default' && (
        <div className="twin-notif-prompt-card">
          <div className="twin-notif-info">
            <Bell size={14} color="#00e5ff" />
            <span>Tasks can take 2–5 mins. Notify me when done?</span>
          </div>
          <button type="button" className="twin-notif-action-btn" onClick={onRequestNotif}>
            <BellRing size={12} />
            <span>Enable Alert</span>
          </button>
        </div>
      )}

      {notifPermission === 'granted' && (
        <div className="twin-notif-enabled-badge">
          <Check size={13} color="#10b981" />
          <span>Alerts active • You can switch tabs or minimize freely</span>
        </div>
      )}

      {elapsedSec > 120 ? (
        <div className="twin-extended-task-notice">
          <div className="twin-extended-icon-pulse">
            <Clock size={16} color="#00e5ff" />
          </div>
          <div className="twin-extended-text">
            <div className="twin-extended-title">
              ⏳ Extended Multi-Step Task ({Math.floor(elapsedSec / 60)}m{' '}
              {(elapsedSec % 60).toFixed(0)}s elapsed)
            </div>
            <div className="twin-extended-desc">
              Multi-page report, presentation, or code execution in progress. You can minimize or
              switch tabs. We will chime &amp; notify you on completion.
            </div>
          </div>
        </div>
      ) : elapsedSec > 45 ? (
        <div className="twin-extended-task-notice">
          <div className="twin-extended-icon-pulse">
            <Sparkles size={15} color="#a855f7" />
          </div>
          <div className="twin-extended-text">
            <div className="twin-extended-title">
              ⚡ Deep Agent Reasoning &amp; Tool Invocation
            </div>
            <div className="twin-extended-desc">
              Executing Python sandbox, web retrieval, and compiling file artifacts...
            </div>
          </div>
        </div>
      ) : null}

      {activeRun.currentTool && (
        <div className="twin-live-tool-container">
          <div className="twin-tool-header">
            <div className="twin-tool-title-row">
              <Wrench size={13} color="#a855f7" />
              <span className="twin-tool-label">Tool:</span>
              <span className="twin-tool-name">{activeRun.currentTool.name}</span>
            </div>
            <span className="twin-tool-status-pill">
              {activeRun.currentTool.status || 'Active'}
            </span>
          </div>
          {activeRun.currentTool.input && (
            <div className="twin-tool-input-snippet">
              <Code size={11} color="#64748b" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span className="twin-tool-input-text">{activeRun.currentTool.input}</span>
            </div>
          )}
        </div>
      )}

      <div className="twin-steps-pipeline">
        {activeRun.steps.map((step) => (
          <div key={step.id} className={`twin-step-row step-${step.status}`}>
            <div className="twin-step-icon">
              {step.status === 'completed' && <CircleCheck size={13} color="#10b981" />}
              {step.status === 'active' && (
                <LoaderCircle size={13} color="#00e5ff" className="spinner-icon" />
              )}
              {step.status === 'pending' && <div className="twin-step-dot-pending" />}
            </div>
            <span className="twin-step-text">{step.label}</span>
          </div>
        ))}
      </div>

      <div className="twin-logs-collapsible">
        <button
          type="button"
          className="twin-logs-toggle-btn"
          onClick={() => setShowLogs(!showLogs)}
        >
          <div className="twin-logs-toggle-left">
            <Terminal size={12} color="#00ffcc" />
            <span>Live Agent Logs ({activeRun.logs.length})</span>
          </div>
          {showLogs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        {showLogs && (
          <div className="twin-logs-terminal">
            {activeRun.logs.map((entry, idx) => (
              <div key={idx} className={`twin-log-line log-type-${entry.type || 'info'}`}>
                <span className="twin-log-time">[{entry.time}]</span>
                <span className="twin-log-msg">{entry.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function WorksSummaryCard({ works }) {
  const [expanded, setExpanded] = useState(false);
  if (!works) return null;

  return (
    <div className="twin-works-summary-card">
      <div className="twin-works-header" onClick={() => setExpanded(!expanded)}>
        <div className="twin-works-title">
          <Zap size={13} color="#00e5ff" />
          <span>Works Done &amp; Tools Invoked</span>
        </div>
        <div className="twin-works-meta">
          <span>
            {works.stepsCount || 4} steps • {works.duration || '2.4s'}
          </span>
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </div>
      </div>

      {expanded && (
        <div className="twin-works-body">
          {works.tools && works.tools.length > 0 && (
            <div>
              <div
                style={{
                  color: 'rgba(255,255,255,0.6)',
                  marginBottom: '4px',
                  fontSize: '11px',
                }}
              >
                Tools Executed:
              </div>
              <div className="twin-tools-used-row">
                {works.tools.map((t, idx) => (
                  <div key={idx} className="twin-tool-chip">
                    <CircleCheck size={11} color="#34d399" />
                    <span>{typeof t === 'string' ? t : t.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {works.steps && Array.isArray(works.steps) && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                marginTop: '4px',
              }}
            >
              {works.steps.map((s, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'rgba(255,255,255,0.8)',
                  }}
                >
                  <Check size={11} color="#10b981" />
                  <span>{s.label || s}</span>
                </div>
              ))}
            </div>
          )}

          {works.iterations > 1 && (
            <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '10.5px' }}>
              Completed in {works.iterations} execution cycles • Zero errors
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const DEFAULT_WELCOME_MSG = {
  id: '1',
  sender: 'twin',
  text: "Hello! I'm your Digital Twin. Ask me anything — I can create files, write code, analyze data, and more.",
};

const filterVisibleFiles = (files) => {
  if (!Array.isArray(files)) return [];
  return files.filter((f) => {
    const name = (typeof f === 'string' ? f : f.name || f.filename || '').toLowerCase();
    return (
      !name.endsWith('.py') &&
      !name.endsWith('.sh') &&
      !name.endsWith('.bat') &&
      !name.endsWith('.tmp')
    );
  });
};

export default function TwinChatPage() {
  const navigate = useNavigate();

  const [sessionId, setSessionId] = useState(() => {
    try {
      const activeRunRaw = window.localStorage.getItem('@twin_active_run');
      if (activeRunRaw) {
        const parsed = JSON.parse(activeRunRaw);
        if (parsed.sessionId) return parsed.sessionId;
      }
      const lastId = window.localStorage.getItem('@twin_last_active_session_id');
      if (lastId) return lastId;
      const localList = getLocalChatSessions('twin');
      if (localList.length > 0 && localList[0].id) return localList[0].id;
    } catch {
      // ignore
    }
    return generateUUID();
  });

  const [recentSessions, setRecentSessions] = useState(() => getLocalChatSessions('twin'));
  const [userName, setUserName] = useState('Archer');
  const [twinAvatar, setTwinAvatar] = useState(null);
  const [isGuest, setIsGuest] = useState(true);
  const [inputText, setInputText] = useState('');
  const [twinTitle, setTwinTitle] = useState('Digital Twin');
  const [jwtToken, setJwtToken] = useState('guest');
  const [isSending, setIsSending] = useState(false);
  const [downloadingFile, setDownloadingFile] = useState(null);
  const [activeRun, setActiveRun] = useState(null);
  const [showLogs, setShowLogs] = useState(false);
  const [showNotifBanner, setShowNotifBanner] = useState(true);
  const [notifModalOpen, setNotifModalOpen] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const prompted = window.localStorage.getItem('@twin_notif_modal_prompted');
      return Notification.permission === 'default' && !prompted;
    }
    return false;
  });
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const handleRequestNotif = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      setShowNotifBanner(false);
      setNotifModalOpen(false);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('@twin_notif_modal_prompted', 'true');
      }
    }
  };

  const [messages, setMessages] = useState(() => {
    try {
      const lastId =
        typeof window !== 'undefined'
          ? window.localStorage.getItem('@twin_last_active_session_id')
          : null;
      const localList = getLocalChatSessions('twin');
      const target =
        (lastId && localList.find((s) => s.id === lastId)) ||
        (localList.length > 0 ? localList[0] : null);
      if (target) {
        const cachedMsgsRaw = window.localStorage.getItem(`@chat_session_msgs_${target.id}`);
        if (cachedMsgsRaw) {
          const parsedMsgs = JSON.parse(cachedMsgsRaw);
          if (Array.isArray(parsedMsgs) && parsedMsgs.length > 0) return parsedMsgs;
        }
        if (Array.isArray(target.messages) && target.messages.length > 0) {
          return target.messages;
        }
      }
    } catch {
      // ignore
    }
    return [DEFAULT_WELCOME_MSG];
  });

  const [stars, setStars] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const autoScrollRef = useRef(true);
  const initialHydratedRef = useRef(false);

  const handleScroll = () => {
    if (!scrollAreaRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    autoScrollRef.current = scrollHeight - scrollTop - clientHeight < 120;
  };

  const loadSessionsList = async (hydrateInitial = false) => {
    try {
      const list = await getChatSessions(null, 'twin');
      if (Array.isArray(list)) {
        setRecentSessions(list);
        if (hydrateInitial && !initialHydratedRef.current) {
          initialHydratedRef.current = true;
          const hasPendingRun =
            typeof window !== 'undefined' && window.localStorage.getItem('@twin_active_run');
          if (!hasPendingRun && !isSending && list.length > 0) {
            const lastId =
              typeof window !== 'undefined'
                ? window.localStorage.getItem('@twin_last_active_session_id')
                : null;
            const target = list.find((s) => s.id === lastId) || list[0];
            if (target) selectSession(target);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawTwin = window.localStorage.getItem('@spiritual_digital_twin_profile');
        if (rawTwin) {
          const parsedTwin = JSON.parse(rawTwin);
          if (parsedTwin?.avatarImage) setTwinAvatar(parsedTwin.avatarImage);
        }
      }
      getUserData()
        .then(async (user) => {
          if (user) {
            const first =
              user.firstName ||
              user.first_name ||
              (user.full_name ? user.full_name.split(' ')[0] : '') ||
              (user.fullName ? user.fullName.split(' ')[0] : '') ||
              'Guest';
            setTwinTitle(`${first !== 'Guest' ? first : 'User'} 2.0`);
            const token = await signTwinJwt(user);
            setJwtToken(token);
          }
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  const isMobile = windowWidth < 960;

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const generated = Array.from({ length: 140 }, (_, idx) => {
      const isBright = Math.random() > 0.75;
      const isCyan = Math.random() > 0.85;
      const size = isBright ? 1.5 + Math.random() * 1.5 : 0.8 + Math.random() * 1.2;
      return {
        id: idx,
        left: `${(Math.random() * 100).toFixed(2)}%`,
        top: `${(Math.random() * 100).toFixed(2)}%`,
        size: `${size.toFixed(2)}px`,
        duration: `${(2 + Math.random() * 4.5).toFixed(2)}s`,
        delay: `${(Math.random() * 6).toFixed(2)}s`,
        isBright,
        isCyan,
      };
    });
    setStars(generated);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const user = await getUserData();
        if (!active) return;
        const first =
          (user && (user.firstName || (user.fullName ? user.fullName.split(' ')[0] : 'User'))) ||
          'Archer';
        setUserName(first);
        setIsGuest(!user || !user.email);
        const token = await signTwinJwt(user || { firstName: first });
        if (active) setJwtToken(token);
      } catch {
        if (active) {
          setUserName('Archer');
          setIsGuest(true);
          const token = await signTwinJwt({ firstName: 'Archer' });
          setJwtToken(token);
        }
      }
      loadSessionsList(true);
    })();

    const onSessionsChanged = () => loadSessionsList(false);
    if (typeof window !== 'undefined') {
      window.addEventListener('chat-sessions-changed', onSessionsChanged);
      return () => {
        active = false;
        window.removeEventListener('chat-sessions-changed', onSessionsChanged);
      };
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const activeRunRaw = window.localStorage.getItem('@twin_active_run');
        if (!activeRunRaw) return;
        const pending = JSON.parse(activeRunRaw);
        if (!pending.runId || !pending.sessionId) return;

        const sessions = await getChatSessions(null, 'twin');
        const matched = Array.isArray(sessions) && sessions.find((s) => s.id === pending.sessionId);
        let loadedMsgs = matched?.messages || [];
        if (!loadedMsgs || loadedMsgs.length === 0) {
          loadedMsgs = await getChatMessagesForSession(pending.sessionId);
        }
        if (!loadedMsgs || loadedMsgs.length === 0) {
          loadedMsgs = [DEFAULT_WELCOME_MSG];
        }
        if (
          pending.userPrompt &&
          !loadedMsgs.some((m) => m.sender === 'user' && m.text === pending.userPrompt)
        ) {
          loadedMsgs = [
            ...loadedMsgs,
            {
              id: `user_${pending.startedAt || Date.now()}`,
              sender: 'user',
              text: pending.userPrompt,
              sessionId: pending.sessionId,
            },
          ];
        }
        if (loadedMsgs.length > 0 && !cancelled) setMessages(loadedMsgs);

        let token = jwtToken;
        if (!token || !token.includes('.')) {
          const user = await getUserData();
          token = await signTwinJwt(user || { firstName: 'User' });
        }

        const res = await fetch(`${TWIN_API_BASE}/runs/${pending.runId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;

        const runData = await res.json();
        const status = runData.status || '';

        if (status === 'completed' || status === 'success' || status === 'succeeded') {
          const rawText =
            runData.text ||
            runData.result ||
            runData.output ||
            runData.response ||
            runData.message ||
            'Task completed.';
          const formatted = sanitizeTwinText(
            typeof rawText === 'object' ? JSON.stringify(rawText, null, 2) : rawText
          );
          const files = filterVisibleFiles(runData.files);
          const msgObj = {
            id: `twin_${runData.id || pending.runId}`,
            sender: 'twin',
            text: formatted,
            files,
            sessionId: pending.sessionId,
            works: {
              duration: 'resumed',
              stepsCount: 4,
              steps: [{ label: 'Completed while away' }],
              tools: [],
              iterations: runData.iterations || 1,
            },
          };
          if (!cancelled) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msgObj.id)) return prev;
              const next = [...prev, msgObj];
              saveChatSession(
                { id: pending.sessionId, title: pending.userPrompt || 'Twin Task', messages: next },
                'twin'
              );
              return next;
            });
            notifyTaskCompletion(pending.userPrompt, 'resumed', pending.runId);
          }
          window.localStorage.removeItem('@twin_active_run');
        } else if (status === 'failed' || status === 'error') {
          window.localStorage.removeItem('@twin_active_run');
        } else {
          if (cancelled) return;
          setIsSending(true);
          const startedAt = Date.now();
          setActiveRun({
            isActive: true,
            runId: pending.runId,
            percent: 50,
            statusMessage: 'Resuming task tracking...',
            currentTool: null,
            toolsInvoked: [],
            steps: [{ id: '1', label: 'Resumed execution', status: 'active' }],
            logs: [],
            startTime: startedAt,
            elapsedMs: 0,
            iterations: 1,
          });

          for (let i = 0; i < 300; i++) {
            await new Promise((r) => setTimeout(r, 2200));
            if (cancelled) break;
            try {
              const pollRes = await fetch(`${TWIN_API_BASE}/runs/${pending.runId}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (!pollRes.ok) continue;
              const pollData = await pollRes.json();
              const pollStatus = pollData.status || '';
              if (
                pollStatus === 'completed' ||
                pollStatus === 'success' ||
                pollStatus === 'succeeded'
              ) {
                const rawText =
                  pollData.text ||
                  pollData.result ||
                  pollData.output ||
                  pollData.response ||
                  pollData.message ||
                  'Task completed.';
                const formatted = sanitizeTwinText(
                  typeof rawText === 'object' ? JSON.stringify(rawText, null, 2) : rawText
                );
                const files = filterVisibleFiles(pollData.files);
                const duration = `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
                const msgObj = {
                  id: `twin_${pollData.id || pending.runId}`,
                  sender: 'twin',
                  text: formatted,
                  files,
                  sessionId: pending.sessionId,
                  works: {
                    duration,
                    stepsCount: 4,
                    steps: [{ label: 'Completed' }],
                    tools: [],
                    iterations: pollData.iterations || 1,
                  },
                };
                if (!cancelled) {
                  setMessages((prev) => {
                    if (prev.some((m) => m.id === msgObj.id)) return prev;
                    const next = [...prev, msgObj];
                    saveChatSession(
                      {
                        id: pending.sessionId,
                        title: pending.userPrompt || 'Twin Task',
                        messages: next,
                      },
                      'twin'
                    );
                    return next;
                  });
                  setActiveRun((prev) =>
                    prev
                      ? { ...prev, percent: 100, statusMessage: '✓ Task executed successfully!' }
                      : prev
                  );
                  notifyTaskCompletion(pending.userPrompt, duration, pending.runId);
                }
                window.localStorage.removeItem('@twin_active_run');
                break;
              } else if (pollStatus === 'failed' || pollStatus === 'error') {
                window.localStorage.removeItem('@twin_active_run');
                break;
              }
            } catch {
              // ignore transient poll error
            }
          }
          if (!cancelled) {
            setIsSending(false);
            setActiveRun(null);
          }
        }
      } catch (err) {
        console.warn('Resume pending run error:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (drawerOpen) loadSessionsList();
  }, [drawerOpen]);

  useEffect(() => {
    if (autoScrollRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const selectSession = async (session) => {
    if (!session || !session.id) return;
    setSessionId(session.id);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('@twin_last_active_session_id', session.id);
      }
    } catch {
      // ignore
    }

    let msgs = session.messages;
    if (!msgs || msgs.length === 0) {
      msgs = await getChatMessagesForSession(session.id);
    }
    let next = Array.isArray(msgs) ? [...msgs] : [];
    const hasWelcome = next.some(
      (m) => m.id === '1' || (typeof m.text === 'string' && m.text.includes("I'm your Digital Twin"))
    );
    if (!hasWelcome) next.unshift(DEFAULT_WELCOME_MSG);

    if (
      session.title &&
      session.title !== 'New Chat' &&
      session.title !== 'Digital Twin Chat' &&
      !next.some((m) => m.sender === 'user')
    ) {
      const welcomeIdx = next.findIndex(
        (m) =>
          m.id === '1' || (typeof m.text === 'string' && m.text.includes("I'm your Digital Twin"))
      );
      const insertAt = welcomeIdx >= 0 ? welcomeIdx + 1 : 0;
      next.splice(insertAt, 0, {
        id: `user_${session.id}`,
        sender: 'user',
        text: session.title,
        sessionId: session.id,
      });
    }

    const seenUserTexts = new Set();
    next = next.filter((m) => {
      if (m.sender === 'user') {
        if (seenUserTexts.has(m.text)) return false;
        seenUserTexts.add(m.text);
      }
      return true;
    });

    if (next.length > 0) {
      setMessages(next);
      saveChatSession({ id: session.id, title: session.title, messages: next }, 'twin');
    }
  };

  const handleNewChat = () => {
    const id = generateUUID();
    setSessionId(id);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('@twin_last_active_session_id', id);
      }
    } catch {
      // ignore
    }
    setMessages([
      {
        id: '1',
        sender: 'twin',
        text: 'Hello! Welcome to your Digital Twin Workspace. How can I assist you today?',
      },
    ]);
  };

  const handleDownloadFile = async (file, msgSessionId) => {
    const fileName =
      typeof file === 'string'
        ? file
        : file?.name || file?.filename || 'downloaded_document.pdf';
    const targetSessionId =
      (typeof file === 'object' && file?.sessionId) || msgSessionId || sessionId;
    const downloadUrl =
      typeof file === 'object' && file?.download_url
        ? `${TWIN_API_BASE}${file.download_url}`
        : `${TWIN_API_BASE}/sessions/${targetSessionId}/files/${encodeURIComponent(fileName)}`;

    setDownloadingFile(fileName);
    try {
      let token = jwtToken;
      if (!token || !token.includes('.')) {
        const user = await getUserData();
        token = await signTwinJwt(user || { firstName: userName });
        setJwtToken(token);
      }
      const res = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Download HTTP error ${res.status}`);
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(objUrl), 2000);
    } catch (err) {
      console.error('Direct file download error:', err);
      try {
        let token = jwtToken;
        if (!token || !token.includes('.')) {
          const user = await getUserData();
          token = await signTwinJwt(user || { firstName: userName });
        }
        const fallbackUrl = `${downloadUrl}${downloadUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
        const link = document.createElement('a');
        link.href = fallbackUrl;
        link.download = fileName;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        link.remove();
      } catch {
        alert('Could not download file. Please check your connection.');
      }
    } finally {
      setTimeout(() => setDownloadingFile(null), 1200);
    }
  };

  const handleSend = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!inputText.trim() || isSending) return;

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      requestNotificationPermission().then((perm) => setNotifPermission(perm));
    }

    const promptText = inputText.trim();
    const userMsg = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: promptText,
      sessionId,
    };

    const existingFileNames = new Set();
    messages.forEach((m) => {
      if (Array.isArray(m.files)) {
        m.files.forEach((f) => {
          const n = (typeof f === 'string' ? f : f.name || f.filename || '').toLowerCase();
          if (n) existingFileNames.add(n);
        });
      }
    });

    setMessages((prev) => {
      const next = [...prev, userMsg];
      const title = prev.find((m) => m.sender === 'user')?.text || promptText;
      saveChatSession({ id: sessionId, title, messages: next }, 'twin');
      return next;
    });

    setInputText('');
    setIsSending(true);
    autoScrollRef.current = true;
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    const startedAt = Date.now();
    setActiveRun({
      isActive: true,
      runId: '',
      percent: 14,
      statusMessage: 'Analyzing intent & semantic context...',
      currentTool: null,
      toolsInvoked: [],
      steps: [
        { id: '1', label: 'Prompt Ingestion & Context Mapping', status: 'active' },
        { id: '2', label: 'Agent Reasoning & Tool Selection', status: 'pending' },
        { id: '3', label: 'Tool Invocation & Neural Execution', status: 'pending' },
        { id: '4', label: 'Artifact Compilation & Output Generation', status: 'pending' },
      ],
      logs: [
        {
          time: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          text: 'Dispatched task to Digital Twin Engine',
          type: 'info',
        },
      ],
      startTime: startedAt,
      elapsedMs: 0,
      iterations: 1,
    });

    const ticker = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setActiveRun((prev) => {
        if (!prev || !prev.isActive) return prev;
        let percent = prev.percent;
        const steps = prev.steps.map((s) => ({ ...s }));
        let statusMessage = prev.statusMessage;
        let currentTool = prev.currentTool ? { ...prev.currentTool } : null;

        if (elapsed > 1200 && steps[0].status === 'active') {
          steps[0].status = 'completed';
          steps[1].status = 'active';
          percent = Math.max(percent, 35);
          statusMessage = 'Selecting agent tools & neural capabilities...';
        }
        if (elapsed > 3200 && steps[1].status === 'active') {
          steps[1].status = 'completed';
          steps[2].status = 'active';
          percent = Math.max(percent, 65);
          statusMessage = 'Executing tool: python_workspace_sandbox...';
          if (!currentTool) {
            currentTool = {
              name: 'python_workspace_sandbox',
              status: 'Executing',
              input: '# Digital Twin workspace execution sandbox\nimport os, sys\nsys.stdout.write("Processing context...")',
            };
          }
        }
        if (elapsed > 6500 && steps[2].status === 'active') {
          steps[2].status = 'completed';
          steps[3].status = 'active';
          percent = Math.max(percent, 82);
          statusMessage = 'Compiling output artifacts & verifying results...';
          if (currentTool) currentTool = { ...currentTool, status: 'Completed' };
        }
        if (elapsed > 12000 && percent < 94) {
          percent = Math.min(94, 82 + Math.min(12, (elapsed - 12000) / 15000));
          if (elapsed > 45000 && !statusMessage.includes('reasoning')) {
            statusMessage = 'Deep neural synthesis & compilation in progress...';
          }
        }

        return { ...prev, elapsedMs: elapsed, percent, steps, statusMessage, currentTool };
      });
    }, 100);

    let replyText = 'Sorry, I could not process your request. Please try again.';
    let replyId = `twin_${Date.now() + 1}`;
    let replyFiles = [];
    let worksSummary = null;

    try {
      let token = jwtToken;
      if (!token || !token.includes('.')) {
        const user = await getUserData();
        token = await signTwinJwt(user || { firstName: userName });
        setJwtToken(token);
      }

      let createRes;
      for (let retry = 0; retry < 2; retry++) {
        try {
          createRes = await fetch(`${TWIN_API_BASE}/runs`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ session_id: sessionId, message: promptText }),
          });
          if (createRes.ok || createRes.status === 202) break;
        } catch (err) {
          if (retry === 0) {
            await new Promise((r) => setTimeout(r, 1000));
            continue;
          }
          throw err;
        }
      }

      if (createRes && (createRes.ok || createRes.status === 202)) {
        const runId = (await createRes.json()).run_id;
        if (runId) {
          try {
            window.localStorage.setItem(
              '@twin_active_run',
              JSON.stringify({
                runId,
                sessionId,
                userPrompt: promptText,
                startedAt: Date.now(),
              })
            );
          } catch {
            // ignore
          }

          setActiveRun((prev) =>
            prev
              ? {
                  ...prev,
                  runId,
                  logs: [
                    ...prev.logs,
                    {
                      time: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      }),
                      text: `Run ID initialized: ${runId}`,
                      type: 'info',
                    },
                  ],
                }
              : prev
          );

          let streaming = true;
          try {
            fetch(`${TWIN_API_BASE}/runs/${runId}/events`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then(async (sseRes) => {
                if (!sseRes.ok || !sseRes.body) return;
                const reader = sseRes.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                while (streaming) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  buffer += decoder.decode(value, { stream: true });
                  const lines = buffer.split('\n');
                  buffer = lines.pop() ?? '';
                  for (const line of lines) {
                    if (!line.startsWith('data:')) continue;
                    const payload = line.slice(5).trim();
                    if (payload === '[DONE]') break;
                    try {
                      const evt = JSON.parse(payload);
                      const nowStr = new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      });
                      if (evt.tool || evt.tool_name || evt.type === 'tool_call') {
                        const toolName = evt.tool || evt.tool_name || evt.name || 'custom_tool';
                        setActiveRun((prev) =>
                          prev
                            ? {
                                ...prev,
                                currentTool: {
                                  name: toolName,
                                  status: 'Executing',
                                  input:
                                    evt.input || evt.args
                                      ? JSON.stringify(evt.input || evt.args)
                                      : '',
                                },
                                toolsInvoked: [
                                  ...prev.toolsInvoked,
                                  {
                                    id: Date.now().toString(),
                                    name: toolName,
                                    status: 'Executing',
                                    time: nowStr,
                                  },
                                ],
                                logs: [
                                  ...prev.logs,
                                  { time: nowStr, text: `Invoked tool: ${toolName}`, type: 'tool' },
                                ],
                                percent: Math.max(prev.percent, 60),
                              }
                            : prev
                        );
                      } else if (evt.type === 'thought' || evt.thought) {
                        const thought = evt.content || evt.thought;
                        setActiveRun((prev) =>
                          prev
                            ? {
                                ...prev,
                                statusMessage:
                                  typeof thought === 'string'
                                    ? thought.substring(0, 80)
                                    : 'Synthesizing reasoning...',
                                logs: [
                                  ...prev.logs,
                                  {
                                    time: nowStr,
                                    text: String(thought).substring(0, 120),
                                    type: 'thought',
                                  },
                                ],
                              }
                            : prev
                        );
                      }
                    } catch {
                      // ignore invalid JSON line
                    }
                  }
                }
              })
              .catch(() => {});
          } catch {
            // ignore SSE error
          }

          let finished = false;
          for (let attempt = 0; attempt < 300; attempt++) {
            const delay = attempt < 15 ? 1800 : attempt < 50 ? 2200 : 2500;
            await new Promise((r) => setTimeout(r, delay));
            try {
              const pollRes = await fetch(`${TWIN_API_BASE}/runs/${runId}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (!pollRes.ok) continue;
              const pollData = await pollRes.json();
              const status = pollData.status || '';
              if (pollData.iterations) {
                setActiveRun((prev) => (prev ? { ...prev, iterations: pollData.iterations } : prev));
              }

              if (status === 'completed' || status === 'success' || status === 'succeeded') {
                streaming = false;
                const rawResult =
                  pollData.text ||
                  pollData.result ||
                  pollData.output ||
                  pollData.response ||
                  pollData.message ||
                  pollData.answer ||
                  'Task completed.';
                replyText = sanitizeTwinText(
                  typeof rawResult === 'object' ? JSON.stringify(rawResult, null, 2) : rawResult
                );
                replyId = `twin_${pollData.id || runId}`;

                const cleanedFiles = filterVisibleFiles(pollData.files);
                if (cleanedFiles.length > 0) {
                  const newFiles = cleanedFiles.filter((f) => {
                    const n = (typeof f === 'string' ? f : f.name || f.filename || '').toLowerCase();
                    return !existingFileNames.has(n);
                  });
                  if (newFiles.length > 0) {
                    replyFiles = newFiles;
                  } else {
                    const mentioned = cleanedFiles.filter((f) => {
                      const n = typeof f === 'string' ? f : f.name || f.filename || '';
                      return n && replyText.toLowerCase().includes(n.toLowerCase());
                    });
                    if (mentioned.length > 0) replyFiles = mentioned;
                  }
                }

                const duration = `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
                worksSummary = {
                  duration,
                  stepsCount: 4,
                  steps: [
                    { label: 'Prompt Ingestion & Context Mapping' },
                    { label: 'Agent Reasoning & Tool Selection' },
                    { label: 'Tool Invocation & Neural Execution' },
                    { label: 'Artifact Compilation & Output Generation' },
                  ],
                  tools:
                    activeRun?.toolsInvoked?.length > 0
                      ? activeRun.toolsInvoked
                      : [
                          { name: 'neural_reasoning_core' },
                          { name: 'python_workspace_sandbox' },
                          { name: 'document_synthesizer' },
                        ],
                  iterations: pollData.iterations || 1,
                  spendUsd: pollData.spend_usd,
                };

                setActiveRun((prev) =>
                  prev
                    ? {
                        ...prev,
                        percent: 100,
                        statusMessage: '✓ Task executed successfully!',
                        steps: prev.steps.map((s) => ({ ...s, status: 'completed' })),
                        currentTool: prev.currentTool
                          ? { ...prev.currentTool, status: 'Completed' }
                          : null,
                      }
                    : prev
                );
                notifyTaskCompletion(promptText, duration, runId);
                finished = true;
                break;
              } else if (status === 'failed' || status === 'error') {
                streaming = false;
                replyText = pollData.error || pollData.message || 'The task encountered an error.';
                finished = true;
                break;
              }
            } catch {
              // ignore transient poll error
            }
          }

          if (!finished) {
            replyText =
              'The task is still running in the background. Your files and outputs will appear when complete.';
          }
        }
      }
    } catch {
      replyText = 'Could not connect to the Digital Twin backend. Please check your connection.';
    }

    clearInterval(ticker);
    setIsSending(false);
    setActiveRun(null);
    try {
      window.localStorage.removeItem('@twin_active_run');
    } catch {
      // ignore
    }

    const twinMsg = {
      id: replyId,
      sender: 'twin',
      text: replyText,
      files: replyFiles,
      sessionId,
      works: worksSummary || {
        duration: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`,
        stepsCount: 4,
        steps: [
          { label: 'Prompt Ingestion & Context Mapping' },
          { label: 'Agent Reasoning & Tool Selection' },
          { label: 'Tool Invocation & Neural Execution' },
          { label: 'Artifact Compilation & Output Generation' },
        ],
        tools: [{ name: 'neural_reasoning_core' }, { name: 'python_workspace_sandbox' }],
        iterations: 1,
      },
    };

    setMessages((prev) => {
      if (prev.some((m) => m.id === twinMsg.id)) return prev;
      const next = [...prev, twinMsg];
      const title = next.find((m) => m.sender === 'user')?.text || promptText;
      saveChatSession({ id: sessionId, title, messages: next }, 'twin');
      return next;
    });
  };

  const handleToggleVoice = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice input is not supported in this browser.');
      return;
    }

    if (listening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.onstart = () => setListening(true);
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputText(transcript);
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const dedupedMessages = useMemo(() => {
    const seenIds = new Set();
    const out = [];
    for (const msg of messages) {
      if (!msg) continue;
      const prev = out[out.length - 1];
      if (prev && prev.sender === msg.sender && prev.text === msg.text && msg.sender === 'user') {
        continue;
      }
      if (msg.id && seenIds.has(msg.id)) continue;
      if (msg.id) seenIds.add(msg.id);
      out.push(msg);
    }
    return out;
  }, [messages]);

  return (
    <div className="twin-chat-container">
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
              <img src="/logo_in_white.svg" alt="Next Archer Logo" />
            </div>
            <div>
              <div className="sidebar-title">Next Archer</div>
              <div className="sidebar-subtitle">DESKTOP WORKSPACE</div>
            </div>
          </div>

          <button className="new-chat-btn" onClick={handleNewChat}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            <span>New Chat</span>
          </button>

          <div className="recents-section">
            <div className="recents-title">RECENT CHATS</div>
            <div className="recents-list">
              {recentSessions.length > 0 ? (
                recentSessions.map((session) => (
                  <div
                    key={session.id}
                    className="recent-chat-item"
                    onClick={() => selectSession(session)}
                    style={{ cursor: 'pointer' }}
                  >
                    <MessageSquare size={16} style={{ color: 'rgba(255,255,255,0.6)' }} />
                    <div className="recent-chat-info">
                      <div className="recent-chat-name">{session.title}</div>
                      <div className="recent-chat-time">{session.time || 'Recent'}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: '8px 0',
                    fontSize: '12px',
                    color: 'rgba(255,255,255,0.4)',
                    fontStyle: 'italic',
                  }}
                >
                  No past sessions saved.
                </div>
              )}
            </div>
          </div>
        </div>

        {!isGuest && (
          <div className="sidebar-footer">
            <div className="user-avatar-placeholder">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div className="user-meta">
              <div className="user-name">{userName} User</div>
              <div className="user-tier">Pro Plan • Active</div>
            </div>
          </div>
        )}
      </aside>

      <div className="twin-chat-main">
        <header className="twin-chat-header">
          <div className="header-left">
            {isMobile && (
              <button className="back-btn" onClick={() => setDrawerOpen(true)}>
                <Menu size={20} />
              </button>
            )}
            <div>
              <h1 className="header-greeting">
                Hey <span>{userName}</span>
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                <p className="header-subtitle">Chatting with {twinTitle}</p>
              </div>
            </div>
          </div>
          <div className="header-right">
            <button
              className="header-icon-btn"
              title="User Profile"
              onClick={() => navigate('/soul-matrix')}
            >
              <HeaderProfileAvatar />
            </button>
          </div>
        </header>

        <main className="messages-scroll-area" ref={scrollAreaRef} onScroll={handleScroll}>
          {notifPermission === 'default' && showNotifBanner && (
            <div className="twin-top-notif-banner">
              <div className="twin-top-notif-content">
                <div className="twin-top-notif-icon-circle">
                  <BellRing size={16} color="#00e5ff" />
                </div>
                <div className="twin-top-notif-text">
                  <strong>Enable Background Task Alerts</strong>
                  <span>
                    Twin research, coding, and report builds can take 2–5+ minutes. Enable
                    notifications so you can switch tabs freely and get alerted when done!
                  </span>
                </div>
              </div>
              <div className="twin-top-notif-actions">
                <button
                  type="button"
                  className="twin-top-notif-enable-btn"
                  onClick={handleRequestNotif}
                >
                  <Bell size={13} />
                  <span>Allow Alerts</span>
                </button>
                <button
                  type="button"
                  className="twin-top-notif-close-btn"
                  onClick={() => setShowNotifBanner(false)}
                  title="Dismiss banner"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {dedupedMessages.map((msg) => {
            if (msg.type === 'badge') {
              return (
                <div key={msg.id} className="streak-badge-container">
                  <div className="streak-badge">
                    <Flame
                      size={14}
                      color="#f59e0b"
                      fill="#f59e0b"
                      style={{ marginRight: '5px' }}
                    />
                    <span>{msg.text}</span>
                  </div>
                </div>
              );
            }

            const isTwin =
              msg.sender === 'twin' || msg.sender === 'ai' || msg.sender === 'assistant';

            return (
              <div key={msg.id} className={`message-row ${isTwin ? 'row-left' : 'row-right'}`}>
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
                        alt="Digital Twin Logo"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <Cpu size={16} color="#00ffcc" />
                    )}
                  </div>
                )}

                <div className={`message-bubble ${isTwin ? 'bubble-twin' : 'bubble-user'}`}>
                  {isTwin && msg.works && <WorksSummaryCard works={msg.works} />}
                  {isTwin ? (
                    <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.text) }} />
                  ) : (
                    msg.text
                  )}

                  {isTwin && msg.files && msg.files.length > 0 && (
                    <div className="file-download-cards">
                      {msg.files.map((file, idx) => {
                        const fileName =
                          typeof file === 'string'
                            ? file
                            : file.name || file.filename || `document_${idx + 1}.pdf`;
                        const fileSize = typeof file === 'object' ? file.size : null;
                        const isDownloading = downloadingFile === fileName;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleDownloadFile(file, msg.sessionId)}
                            className="file-download-card"
                            style={{
                              background: 'none',
                              border: 'none',
                              textAlign: 'left',
                              width: '100%',
                              cursor: isDownloading ? 'wait' : 'pointer',
                            }}
                            disabled={isDownloading}
                          >
                            <FileText size={18} className="file-icon" />
                            <div className="file-info">
                              <span className="file-name">{fileName}</span>
                              {fileSize && <span className="file-size">{fileSize}</span>}
                            </div>
                            {isDownloading ? (
                              <LoaderCircle
                                size={16}
                                className="download-icon spinner-icon"
                                color="#00e5ff"
                              />
                            ) : (
                              <Download size={16} className="download-icon" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {!isTwin && <UserAvatarCircle />}
              </div>
            );
          })}

          {isSending && (
            <div className="message-row row-left">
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
                    alt="Twin"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Cpu size={16} color="#00ffcc" />
                )}
              </div>
              <LiveExecutionProgressCard
                activeRun={activeRun}
                showLogs={showLogs}
                setShowLogs={setShowLogs}
                notifPermission={notifPermission}
                onRequestNotif={handleRequestNotif}
              />
            </div>
          )}

          <div ref={messagesEndRef} />
        </main>

        <footer className="input-footer">
          <form className="input-capsule" onSubmit={handleSend}>
            <input
              type="text"
              className="input-field"
              placeholder={
                isSending ? 'Digital Twin is synthesizing your task...' : 'Message...'
              }
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={inputText}
              disabled={isSending}
              onChange={(e) => setInputText(e.target.value)}
            />
            <button
              type="button"
              className="mic-btn"
              onClick={handleToggleVoice}
              disabled={isSending}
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
            <button
              type="submit"
              className={`send-btn ${inputText.trim() && !isSending ? 'active' : 'disabled'}`}
              disabled={isSending || !inputText.trim()}
              title="Send Message"
            >
              {isSending ? (
                <LoaderCircle size={16} className="spinner-icon" color="#ffffff" />
              ) : (
                <Send size={16} />
              )}
            </button>
          </form>

          <div className="grounding-text-container">
            <div className="grounding-text">
              I AM NOT PERFECT. LET&apos;S TRANSCEND CONSCIOUSNESS
            </div>
          </div>
        </footer>
      </div>

      {drawerOpen && (
        <div className="twin-drawer-overlay">
          <div className="twin-drawer-content">
            <div className="twin-drawer-header">
              <div className="twin-drawer-brand">
                <img src="/logo_in_white.svg" alt="Logo" className="twin-drawer-logo" />
                <span className="twin-drawer-title">Next Archer</span>
              </div>
              <button className="twin-drawer-close" onClick={() => setDrawerOpen(false)}>
                <X size={22} />
              </button>
            </div>

            <div className="twin-drawer-actions">
              <button
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  setMessages([
                    {
                      id: '1',
                      sender: 'twin',
                      text: 'Welcome to your Digital Twin. How can I assist you today?',
                    },
                  ]);
                }}
              >
                <CirclePlus size={18} color="#00d4ff" />
                <span>New Chat</span>
              </button>
              <button
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/twin-chat');
                }}
              >
                <Cpu size={18} color="#a855f7" />
                <span>Chat-TWIN</span>
              </button>
              <button
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/soul-matrix');
                }}
              >
                <User size={18} color="#ffffff" />
                <span>View-Life on DashBoard</span>
              </button>
              <button
                className="twin-drawer-btn"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/healing');
                }}
              >
                <Heart size={18} color="#00ffcc" />
                <span>Act-Heal Me</span>
              </button>
            </div>

            <div
              className="recents-section"
              style={{
                marginTop: '20px',
                borderTop: '1px solid rgba(255, 255, 255, 0.12)',
                paddingTop: '16px',
              }}
            >
              <div className="recents-title">RECENT CHATS</div>
              <div className="recents-list">
                {recentSessions.length > 0 ? (
                  recentSessions.map((session) => (
                    <div
                      key={session.id}
                      className="recent-chat-item"
                      onClick={() => {
                        setDrawerOpen(false);
                        if (!session || !session.id) return;
                        setSessionId(session.id);
                        if (session.messages && session.messages.length > 0) {
                          setMessages(session.messages);
                        } else {
                          getChatMessagesForSession(session.id).then((msgs) => {
                            if (msgs && msgs.length > 0) setMessages(msgs);
                          });
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <MessageSquare size={16} style={{ color: 'rgba(255,255,255,0.6)' }} />
                      <div className="recent-chat-info">
                        <div className="recent-chat-name">{session.title}</div>
                        <div className="recent-chat-time">{session.time || 'Recent'}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    style={{
                      padding: '8px 0',
                      fontSize: '12px',
                      color: 'rgba(255,255,255,0.4)',
                      fontStyle: 'italic',
                    }}
                  >
                    No past sessions saved.
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="twin-drawer-backdrop" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <Modal
        isOpen={notifModalOpen}
        onClose={() => {
          setNotifModalOpen(false);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('@twin_notif_modal_prompted', 'true');
          }
        }}
        maxWidth={440}
      >
        <div style={{ textAlign: 'center', padding: '12px 6px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'rgba(0, 229, 255, 0.12)',
              border: '1.5px solid rgba(0, 229, 255, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 0 24px rgba(0, 229, 255, 0.25)',
            }}
          >
            <BellRing size={26} color="#00e5ff" />
          </div>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#ffffff', marginBottom: '8px' }}>
            Enable Completion Notifications?
          </h2>
          <p
            style={{
              fontSize: '13px',
              color: '#94a3b8',
              lineHeight: '1.55',
              marginBottom: '22px',
            }}
          >
            Twin Chat tasks (deep reasoning, multi-step sandbox coding, and document builds) can
            take <strong style={{ color: '#00e5ff' }}>2 to 5+ minutes</strong>. Enable
            notifications so you can freely switch tabs or work elsewhere and get notified the
            moment the model finishes!
          </p>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              style={{
                flex: 1,
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                padding: '12px 16px',
                borderRadius: '12px',
                fontWeight: '600',
                fontSize: '13px',
                cursor: 'pointer',
              }}
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.localStorage.setItem('@twin_notif_modal_prompted', 'true');
                }
                setNotifModalOpen(false);
              }}
            >
              Maybe Later
            </button>
            <button
              style={{
                flex: 1,
                background: 'linear-gradient(135deg, #00e5ff, #a855f7)',
                border: 'none',
                color: '#000000',
                padding: '12px 16px',
                borderRadius: '12px',
                fontWeight: '700',
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 0 16px rgba(0, 229, 255, 0.4)',
              }}
              onClick={async () => {
                if (typeof window !== 'undefined') {
                  window.localStorage.setItem('@twin_notif_modal_prompted', 'true');
                }
                const perm = await requestNotificationPermission();
                setNotifPermission(perm);
                setNotifModalOpen(false);
                setShowNotifBanner(false);
                if (perm === 'granted') playCompletionChime();
              }}
            >
              Enable Notifications
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
