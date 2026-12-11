import React, { useCallback, useEffect, useState } from 'react';
import { CirclePlus, MessageSquare, Pencil, Search, Trash2 } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAmbient } from '../context/AmbientContext';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';

const NAV_ITEMS = [
  { path: '/chat', label: '💬 Chat-SAI' },
  { path: '/twin-chat', label: '🤖 Chat-TWIN', requiresUser: true },
  { path: '/healing', label: '🔮 Act-Heal Me' },
  { path: '/digital-twin', label: '👤 Edit-Digital Twin', requiresUser: true },
  { path: '/soul-matrix', label: '🌌 View-Life on DashBoard' },
  { path: '/settings', label: '⚙️ Settings & Privacy', requiresUser: true },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, isSignedIn, user: authUser, profile } = useAppAuth();
  const ambient = useAmbient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const isSaiChatRoute =
    location.pathname.startsWith('/chat') || location.pathname === '/twin-chat';
  const activeChatKind = ambient?.chatMode === 'twin' ? 'twin' : 'sai';
  const activeSessionId = location.pathname.startsWith('/chat/')
    ? location.pathname.replace(/^\/chat\/?/, '') || null
    : null;

  const user = isSignedIn && authUser
    ? {
        ...authUser,
        firstName: profile?.displayName?.split(' ')[0] || authUser.firstName,
        lastName: profile?.displayName?.split(' ').slice(1).join(' ') || authUser.lastName || '',
      }
    : null;

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const fetchChatSessions = useCallback(async (q = '') => {
    if (!isSignedIn) return;
    setSessionsLoading(true);
    try {
      const res = await apiClient.listSessions({
        kind: activeChatKind,
        q: q.trim() || undefined,
        limit: 20,
      });
      setSessions(res.sessions || []);
    } catch {
      // keep existing sessions
    } finally {
      setSessionsLoading(false);
    }
  }, [isSignedIn, activeChatKind]);

  useEffect(() => {
    if (!drawerOpen || !isSignedIn) return;
    const t = setTimeout(() => {
      void fetchChatSessions(searchText);
    }, 180);
    return () => clearTimeout(t);
  }, [drawerOpen, isSignedIn, searchText, fetchChatSessions]);

  const handleRenameSubmit = async (id) => {
    const clean = renameText.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    try {
      await apiClient.renameSession(id, clean);
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: clean } : s)));
    } catch {
      // ignore
    } finally {
      setRenamingId(null);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await apiClient.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        navigate('/chat', { state: { newChat: Date.now() } });
      }
    } catch {
      // ignore
    }
  };

  const handleNavClick = (item) => {
    setDrawerOpen(false);
    if (item.path === '/chat') {
      ambient?.setChatMode('sai');
      navigate('/chat');
      return;
    }
    if (item.path === '/twin-chat') {
      ambient?.setChatMode('twin');
      navigate('/chat');
      return;
    }
    navigate(item.path);
  };

  const handleSignOut = async () => {
    setDrawerOpen(false);
    try {
      if (typeof signOut === 'function') {
        await signOut('local');
      }
    } catch (err) {
      console.warn('SignOut notice:', err);
    }
    navigate('/register');
  };

  return (
    <>
      <nav
        style={{
          position: isSaiChatRoute ? 'fixed' : 'sticky',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: isSaiChatRoute ? 'transparent' : 'rgba(5, 5, 16, 0.88)',
          backdropFilter: isSaiChatRoute ? 'none' : 'blur(16px)',
          WebkitBackdropFilter: isSaiChatRoute ? 'none' : 'blur(16px)',
          borderBottom: isSaiChatRoute ? 'none' : '1px solid rgba(255, 255, 255, 0.12)',
          padding: '10px 20px',
          height: '77px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: isSaiChatRoute ? 'none' : '0 4px 20px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div
          onClick={() => {
            setDrawerOpen(false);
            navigate(user ? '/soul-matrix' : '/register');
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            cursor: 'pointer',
          }}
        >
          <img
            src="/logo_in_white.svg"
            alt="Kaal Quant Logo"
            className="navbar-brand-logo"
            style={{
              width: '56px',
              height: '56px',
              objectFit: 'contain',
              filter: 'drop-shadow(0 0 10px rgba(0, 229, 255, 0.7)) drop-shadow(0 0 22px rgba(168, 85, 247, 0.45))',
            }}
            onError={(e) => {
              e.target.src = '/logo.png';
            }}
          />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                fontSize: '24px',
                fontWeight: '800',
                background: 'linear-gradient(90deg, #ffffff 0%, #bae6fd 50%, #e9d5ff 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '0.6px',
                fontFamily: 'Poppins, sans-serif',
                lineHeight: '1.2',
                filter: 'drop-shadow(0 0 10px rgba(0, 229, 255, 0.35))',
              }}
            >
              Kaal Quant
            </span>
            {user && (
              <span
                style={{
                  fontSize: '14px',
                  background: 'linear-gradient(90deg, #38bdf8 0%, #c084fc 60%, #f0abfc 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  fontWeight: '700',
                  letterSpacing: '0.4px',
                  marginTop: '-1px',
                  filter: 'drop-shadow(0 0 8px rgba(168, 85, 247, 0.55))',
                }}
              >
                ✦ {user.firstName} {user.lastName}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isSaiChatRoute && ambient && ambient.chatMode === 'sai' && (
            <>
              <button
                type="button"
                className={`ambient-header-btn ${ambient.auroraActive ? 'is-aurora-on' : ''}`}
                onClick={ambient.toggleAurora}
                title={ambient.auroraActive ? 'Turn off Aurora mode' : 'Turn on Aurora mode'}
                aria-label="Toggle Aurora mode"
                style={{ overflow: 'hidden' }}
              >
                <img
                  src="/sky/aurora_icon.jpg"
                  alt=""
                  draggable={false}
                  style={{ width: 38, height: 38, objectFit: 'cover', borderRadius: 19 }}
                />
              </button>
              <button
                type="button"
                className="ambient-header-btn"
                onClick={ambient.cycleTimeSlot}
                title={
                  ambient.currentSlot
                    ? `Sky time: ${ambient.currentSlot.label} (click to cycle)`
                    : 'Sky time: Live (click to cycle)'
                }
                aria-label="Cycle time of day"
                style={{
                  backgroundColor: ambient.currentSlot
                    ? 'rgba(255, 200, 80, 0.25)'
                    : 'rgba(255, 255, 255, 0.12)',
                  fontSize: 18,
                }}
              >
                {ambient.activePeriodIcon}
              </button>
            </>
          )}

          <button
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '12px',
              width: '44px',
              height: '44px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              padding: '10px',
              transition: 'all 0.3s ease',
            }}
          >
            <span
              style={{
                width: '22px',
                height: '2.5px',
                backgroundColor: drawerOpen ? '#00e5ff' : '#ffffff',
                borderRadius: '2px',
                transition: 'all 0.3s ease',
                transform: drawerOpen ? 'translateY(7.5px) rotate(45deg)' : 'none',
              }}
            />
            <span
              style={{
                width: '22px',
                height: '2.5px',
                backgroundColor: drawerOpen ? '#00e5ff' : '#ffffff',
                borderRadius: '2px',
                transition: 'all 0.3s ease',
                opacity: drawerOpen ? 0 : 1,
              }}
            />
            <span
              style={{
                width: '22px',
                height: '2.5px',
                backgroundColor: drawerOpen ? '#00e5ff' : '#ffffff',
                borderRadius: '2px',
                transition: 'all 0.3s ease',
                transform: drawerOpen ? 'translateY(-7.5px) rotate(-45deg)' : 'none',
              }}
            />
          </button>
        </div>
      </nav>

      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 99998,
            transition: 'opacity 0.3s ease',
          }}
        />
      )}

      <aside
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '310px',
          maxWidth: '85vw',
          backgroundColor: '#000000',
          zIndex: 99999,
          boxShadow: '-10px 0 35px rgba(0, 0, 0, 0.8), 0 0 30px rgba(168, 85, 247, 0.15)',
          borderLeft: '1px solid rgba(255, 255, 255, 0.12)',
          display: 'flex',
          flexDirection: 'column',
          transform: drawerOpen ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.02)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: '800',
                color: '#ffffff',
                letterSpacing: '1px',
                fontFamily: 'Poppins, sans-serif',
              }}
            >
              NAVIGATION
            </span>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              color: '#ffffff',
              fontSize: '16px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.2s ease',
            }}
          >
            ✕
          </button>
        </div>

        {user && (
          <div
            style={{
              margin: '16px 20px 8px 20px',
              padding: '12px 16px',
              background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.15), rgba(6, 182, 212, 0.15))',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              borderRadius: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #a855f7, #06b6d4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                color: '#ffffff',
                fontSize: '14px',
              }}
            >
              {user.firstName ? user.firstName[0].toUpperCase() : 'A'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#ffffff' }}>
                {user.firstName} {user.lastName}
              </span>
              <span style={{ fontSize: '10px', color: '#a855f7', fontWeight: '500' }}>
                {user.email || 'Authenticated User'}
              </span>
            </div>
          </div>
        )}

        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flex: 1,
          }}
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.path === '/chat'
                ? isSaiChatRoute && activeChatKind === 'sai'
                : item.path === '/twin-chat'
                  ? isSaiChatRoute && activeChatKind === 'twin'
                  : location.pathname === item.path;
            const isLocked = item.requiresUser && !user;
            return (
              <React.Fragment key={item.path}>
                <button
                  onClick={() => handleNavClick(item)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: '14px',
                    fontSize: '13px',
                    fontWeight: isActive ? '700' : '500',
                    color: isActive ? '#ffffff' : '#cbd5e1',
                    background: isActive
                      ? 'linear-gradient(135deg, rgba(168,85,247,0.35), rgba(6,182,212,0.35))'
                      : 'rgba(255, 255, 255, 0.03)',
                    border: isActive
                      ? '1.5px solid rgba(168,85,247,0.6)'
                      : '1px solid rgba(255, 255, 255, 0.06)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.25s ease',
                    boxShadow: isActive ? '0 0 20px rgba(168, 85, 247, 0.25)' : 'none',
                  }}
                >
                  <span>{item.label}</span>
                  {isLocked ? (
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: '700',
                        color: '#f59e0b',
                        background: 'rgba(245, 158, 11, 0.15)',
                        border: '1px solid rgba(245, 158, 11, 0.4)',
                        borderRadius: '8px',
                        padding: '2px 8px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}
                    >
                      🔒 Locked
                    </span>
                  ) : isActive ? (
                    <span
                      style={{
                        fontSize: '11px',
                        color: '#00e5ff',
                        fontWeight: '800',
                      }}
                    >
                      ● Active
                    </span>
                  ) : null}
                </button>

                {item.path === '/chat' && user && (
                  <div
                    style={{
                      margin: '2px 0 4px',
                      padding: '10px',
                      borderRadius: '14px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(0, 229, 255, 0.16)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        navigate('/chat', { state: { newChat: Date.now() } });
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'rgba(0, 229, 255, 0.14)',
                        border: '1px solid rgba(0, 229, 255, 0.35)',
                        color: '#00e5ff',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      <CirclePlus size={15} />
                      <span>New Chat</span>
                    </button>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <Search size={13} color="#94a3b8" />
                      <input
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Search chats..."
                        aria-label="Search chat history"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          color: '#ffffff',
                          fontSize: '11.5px',
                          width: '100%',
                        }}
                      />
                    </div>

                    <div
                      style={{
                        maxHeight: '175px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        paddingRight: '2px',
                      }}
                    >
                      {sessionsLoading && sessions.length === 0 ? (
                        <div style={{ fontSize: '11px', color: '#64748b', padding: '6px 4px' }}>
                          Loading chats...
                        </div>
                      ) : sessions.length > 0 ? (
                        sessions.map((s) => {
                          const isCurrent = activeSessionId === s.id;
                          return (
                            <div
                              key={s.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '6px 8px',
                                borderRadius: '8px',
                                background: isCurrent
                                  ? 'rgba(168, 85, 247, 0.2)'
                                  : 'rgba(255, 255, 255, 0.02)',
                                border: isCurrent
                                  ? '1px solid rgba(168, 85, 247, 0.4)'
                                  : '1px solid transparent',
                                cursor: 'pointer',
                              }}
                              onClick={() => {
                                setDrawerOpen(false);
                                navigate(`/chat/${s.id}`);
                              }}
                            >
                              <MessageSquare size={13} color="#94a3b8" style={{ flexShrink: 0 }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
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
                                      background: 'rgba(0,0,0,0.7)',
                                      border: '1px solid #00e5ff',
                                      borderRadius: '4px',
                                      color: '#fff',
                                      fontSize: '11px',
                                      padding: '2px 4px',
                                    }}
                                  />
                                ) : (
                                  <div
                                    style={{
                                      fontSize: '11.5px',
                                      color: '#e2e8f0',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {s.title || 'New Reflection'}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label="Rename chat"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingId(s.id);
                                  setRenameText(s.title || '');
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  cursor: 'pointer',
                                  padding: '2px',
                                }}
                              >
                                <Pencil size={11} />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete chat"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteSession(s.id);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#f87171',
                                  cursor: 'pointer',
                                  padding: '2px',
                                }}
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div style={{ fontSize: '11px', color: '#64748b', padding: '6px 4px' }}>
                          No past chats yet.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {user && (
            <button
              onClick={handleSignOut}
              style={{
                marginTop: '12px',
                padding: '12px 16px',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: '14px',
                color: '#f87171',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.2s ease',
              }}
            >
              <span>🚪 Sign Out &amp; Reset Session</span>
            </button>
          )}
        </div>

        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#64748b',
          }}
        >
          <span>SPIRITUALIZE AI v1.0</span>
          <span style={{ color: '#10b981', fontWeight: '600' }}>● System Online</span>
        </div>
      </aside>
    </>
  );
}
