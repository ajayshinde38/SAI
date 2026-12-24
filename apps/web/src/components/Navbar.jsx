import React, { useEffect, useState } from 'react';
import { CirclePlus, MessageSquare, Pencil, Search, Trash2, Flower2, UserRound, LayoutDashboard, Settings2, ChevronRight, LockKeyhole, X, LogOut } from 'lucide-react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import MatrixTwinAvatar from './MatrixTwinAvatar';
import { useProfilePhoto } from '../hooks/useProfilePhoto';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAmbient } from '../context/AmbientContext';
import { useAppAuth } from '../context/AuthWrapper';
import { CHAKRAS, CHAKRA_GLOW_COLORS, getChakraById, toApiChakraId } from '../data/chakras';
import { apiClient } from '../lib/api';
import { extractUsername, formatSeekerProfileName } from '../utils/userDisplay';
import BrandMark from './BrandMark';
import ProfilePhoto from './ProfilePhoto';

const NAV_ITEMS = [
  { path: '/chat', label: 'Chat SAI', image: '/splash_logo.png', tone: 'sai' },
  { path: '/twin-chat', label: 'Chat Twin', image: '/icons/twin-icon.png', tone: 'twin', requiresUser: true },
  { path: '/healing', label: 'Act · Heal Me', icon: Flower2, tone: 'healing' },
  { path: '/digital-twin', label: 'Edit Digital Twin', icon: UserRound, tone: 'profile', requiresUser: true },
  { path: '/life-on-dashboard', label: 'Life on Dashboard', icon: LayoutDashboard, tone: 'dashboard' },
  { path: '/settings', label: 'User Profile', icon: Settings2, tone: 'settings', requiresUser: true },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, isSignedIn, user: authUser, profile } = useAppAuth();
  const ambient = useAmbient();
  const { avatarUrl: twinAvatarUrl } = useProfilePhoto();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const queryClient = useQueryClient();
  const [debouncedSearch, setDebouncedSearch] = useState({ sai: '', twin: '' });
  const [searchText, setSearchText] = useState({ sai: '', twin: '' });
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [chakraMenuOpen, setChakraMenuOpen] = useState(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileNav = windowWidth < 768;

  const isSaiChatRoute =
    location.pathname.startsWith('/chat') || location.pathname === '/twin-chat';
  const isHealingRoute =
    location.pathname === '/healing' || location.pathname === '/heal-me';
  const isTransparentNav =
    isSaiChatRoute ||
    isHealingRoute ||
    location.pathname === '/digital-twin' ||
    location.pathname === '/life-on-dashboard' ||
    location.pathname === '/soul-matrix' ||
    location.pathname === '/scan' ||
    location.pathname === '/aura';
  const activeChakra = getChakraById(ambient?.healingChakra || 'heart');
  const activeChakraGlow = CHAKRA_GLOW_COLORS[activeChakra.id] || activeChakra.color || '#00FF66';
  const activeChatKind = ambient?.chatMode === 'twin' ? 'twin' : 'sai';
  const activeSessionId = location.pathname.startsWith('/chat/')
    ? location.pathname.replace(/^\/chat\/?/, '') || null
    : null;

  const user = isSignedIn && authUser
    ? {
      ...authUser,
      username: extractUsername(profile, authUser),
      seekerDisplayName: formatSeekerProfileName(profile, authUser),
    }
    : null;

  useEffect(() => {
    setDrawerOpen(false);
    setChakraMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText), 180);
    return () => clearTimeout(timer);
  }, [searchText]);

  const historyQueries = useQueries({
    queries: ['sai', 'twin'].map((kind) => ({
      queryKey: ['navigation-sessions', authUser?.id, kind, debouncedSearch[kind]],
      queryFn: () => apiClient.listSessions({ kind, q: debouncedSearch[kind].trim() || undefined, limit: 20 }),
      enabled: drawerOpen && isSignedIn && Boolean(authUser?.id),
      staleTime: 0,
    }))
  });

  const handleRenameSubmit = async (id) => {
    const clean = renameText.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    try {
      await apiClient.renameSession(id, clean);
      queryClient.setQueriesData({ queryKey: ['navigation-sessions', authUser?.id] }, (data) => data ? { ...data, sessions: data.sessions.map((s) => s.id === id ? { ...s, title: clean } : s) } : data);
      void queryClient.invalidateQueries({ queryKey: ['navigation-sessions', authUser?.id] });
    } catch {
      // ignore
    } finally {
      setRenamingId(null);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await apiClient.deleteSession(id);
      queryClient.setQueriesData({ queryKey: ['navigation-sessions', authUser?.id] }, (data) => data ? { ...data, sessions: data.sessions.filter((s) => s.id !== id) } : data);
      void queryClient.invalidateQueries({ queryKey: ['navigation-sessions', authUser?.id] });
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
          position: isTransparentNav ? 'fixed' : 'sticky',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: isTransparentNav ? 'transparent' : 'rgba(5, 5, 16, 0.88)',
          backdropFilter: isTransparentNav ? 'none' : 'blur(16px)',
          WebkitBackdropFilter: isTransparentNav ? 'none' : 'blur(16px)',
          borderBottom: isTransparentNav ? 'none' : '1px solid rgba(255, 255, 255, 0.12)',
          padding: isMobileNav ? '10px 12px' : '10px 20px',
          height: '77px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          boxShadow: isTransparentNav ? 'none' : '0 4px 20px rgba(0, 0, 0, 0.6)',
        }}
      >
        <button
          type="button"
          className="navbar-brand-glass"
          onClick={() => {
            setDrawerOpen(false);
            navigate(user ? '/life-on-dashboard' : '/register');
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isMobileNav ? '8px' : '10px',
            cursor: 'pointer',
            minWidth: 0,
            flexShrink: 1,
          }}
        >
          <BrandMark />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              minWidth: 0,
              textAlign: 'left',
              gap: '3px',
            }}
          >
            <span
              style={{
                fontSize: isMobileNav ? '17px' : '22px',
                fontWeight: '800',
                color: '#ffffff',
                letterSpacing: '0.3px',
                fontFamily: 'Poppins, sans-serif',
                lineHeight: '1.2',
                whiteSpace: 'nowrap',
              }}
            >
              Kaal Quant
            </span>
            {user && (
              <span
                style={{
                  fontSize: isMobileNav ? '10px' : '11.5px',
                  color: '#ffffff',


                  fontWeight: '700',
                  letterSpacing: '0.4px',
                  lineHeight: '1.2',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                ✦ {user.seekerDisplayName}
              </span>
            )}
          </div>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: isMobileNav ? '8px' : '10px', flexShrink: 0 }}>
          {isHealingRoute && ambient && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative' }}>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setChakraMenuOpen((prev) => !prev)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isMobileNav ? '6px' : '8px',
                    padding: isMobileNav ? '6px 10px' : '7px 14px',
                    borderRadius: '999px',
                    background: 'rgba(0, 0, 0, 0.48)',
                    border: '1px solid rgba(255, 255, 255, 0.26)',
                    backdropFilter: 'blur(12px)',
                    color: '#ffffff',
                    fontSize: isMobileNav ? '11px' : '12px',
                    fontWeight: 700,
                    fontFamily: 'Poppins, sans-serif',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: isMobileNav ? 9 : 11,
                      height: isMobileNav ? 9 : 11,
                      borderRadius: '50%',
                      backgroundColor: activeChakraGlow,
                      border: '1px solid rgba(255,255,255,0.5)',
                      boxShadow: `0 0 10px ${activeChakraGlow}`,
                      flexShrink: 0,
                    }}
                  />
                  <span>
                    {isMobileNav ? activeChakra.name.replace(' Chakra', '') : activeChakra.name}
                  </span>
                  <span style={{ fontSize: '10px', opacity: 0.85 }}>▼</span>
                </button>

                {chakraMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '44px',
                      width: '250px',
                      padding: '8px',
                      borderRadius: '16px',
                      background: 'rgba(5, 7, 16, 0.95)',
                      border: '1px solid rgba(255, 255, 255, 0.22)',
                      boxShadow: '0 12px 40px rgba(0, 0, 0, 0.75)',
                      backdropFilter: 'blur(20px)',
                      zIndex: 10001,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      maxHeight: '260px',
                      overflowY: 'auto',
                    }}
                  >
                    <div
                      style={{
                        padding: '4px 10px 6px',
                        fontSize: '10px',
                        fontWeight: 800,
                        color: '#94a3b8',
                        textTransform: 'uppercase',
                        borderBottom: '1px solid rgba(255,255,255,0.12)',
                        marginBottom: '4px',
                      }}
                    >
                      Select Energy Center
                    </div>
                    {CHAKRAS.map((c) => {
                      const cGlow = CHAKRA_GLOW_COLORS[c.id] || c.color;
                      const isSelected = c.id === activeChakra.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            const nextApiId = toApiChakraId(c.id);
                            ambient.setHealingChakra(nextApiId);
                            setChakraMenuOpen(false);
                            navigate(`${location.pathname}?chakra=${nextApiId}`, { replace: true });
                          }}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            background: isSelected ? 'rgba(255,255,255,0.2)' : 'transparent',
                            border: 'none',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: isSelected ? 700 : 500,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                backgroundColor: cGlow,
                                boxShadow: `0 0 8px ${cGlow}`,
                              }}
                            />
                            <span>{c.name}</span>
                          </div>
                          <span style={{ fontSize: '10px', color: '#cbd5e1', fontFamily: 'monospace' }}>
                            {c.frequency}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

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
        className="seeker-navigation-drawer"
        aria-label="Main navigation"
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '344px',
          maxWidth: '92vw',
          background: '#050506',
          zIndex: 99999,
          boxShadow: '-16px 0 60px rgba(0, 0, 0, 0.45)',
          borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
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
                fontWeight: '600',
                color: '#b8b8c9',
                letterSpacing: '2px',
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
            <X size={17} strokeWidth={1.7} />
          </button>
        </div>

        {user && (
          <div
            style={{
              margin: '20px 18px 6px',
              padding: '14px',
              background: 'linear-gradient(125deg, rgba(167, 139, 250, 0.07), rgba(103, 232, 249, 0.035))',
              border: '1px solid rgba(196, 181, 253, 0.12)',
              borderRadius: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <ProfilePhoto size={40} />
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: 4 }}>
              <span style={{ fontSize: '12px', fontWeight: '600', color: '#f4f1ff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.seekerDisplayName}
              </span>
              <span style={{ fontSize: '11px', color: '#a3a3bb', fontWeight: '400', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.email || 'Authenticated User'}
              </span>
            </div>
          </div>
        )}

        <div
          style={{
            padding: '16px 18px',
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
            const chatKind = item.path === '/twin-chat' ? 'twin' : 'sai';
            const historyQuery = historyQueries[chatKind === 'twin' ? 1 : 0];
            const sessions = (historyQuery.data?.sessions || []).filter((session) => session.kind === chatKind);
            const sessionsLoading = historyQuery.isPending;
            return (
              <React.Fragment key={item.path}>
                <button type="button" onClick={() => handleNavClick(item)}
                  className={`seeker-nav-item${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}>
                  <span className="seeker-nav-item-content">
                    <span className={`seeker-nav-icon seeker-nav-icon--${item.tone}`} aria-hidden="true">
                      {item.tone === 'twin' ? <MatrixTwinAvatar avatarUrl={twinAvatarUrl} alt="Digital Twin"
                        filterMode="dramatic" sizeClass="w-8 h-8 rounded-full" compact />
                        : item.image ? <img src={item.image} alt="" draggable={false} /> : <item.icon size={19} strokeWidth={1.65} />}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {isLocked ? <LockKeyhole size={13} className="seeker-nav-lock" aria-label="Sign in required" />
                    : isActive ? <span className="seeker-nav-active"><span />Active</span>
                      : <ChevronRight size={14} className="seeker-nav-chevron" aria-hidden="true" />}
                </button>

                {(item.path === '/chat' || item.path === '/twin-chat') && user && (
                  <div
                    style={{
                      margin: '2px 0 4px',
                      padding: '10px',
                      borderRadius: '14px',
                      background: 'rgba(0, 0, 0, 0.16)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        ambient?.setChatMode(chatKind);
                        navigate('/chat', { state: { newChat: Date.now(), mode: chatKind } });
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'rgba(167, 139, 250, 0.08)',
                        border: '1px solid rgba(167, 139, 250, 0.2)',
                        color: '#ddd3f4',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      <CirclePlus size={15} />
                      <span>New {chatKind === 'twin' ? 'Twin' : 'SAI'} chat</span>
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
                        value={searchText[chatKind]}
                        onChange={(e) => setSearchText((prev) => ({ ...prev, [chatKind]: e.target.value }))}
                        placeholder={chatKind === 'twin' ? 'Search Twin chats...' : 'Search SAI chats...'}
                        aria-label={chatKind === 'twin' ? 'Search Twin chat history' : 'Search SAI chat history'}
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
                                ambient?.setChatMode(chatKind);
                                navigate(`/chat/${s.id}`, { state: { mode: chatKind } });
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
                      ) : historyQuery.isError ? (
                        <button type="button" onClick={() => void historyQuery.refetch()} className="text-xs text-amber-200 text-left cursor-pointer">Could not load chats. Try again.</button>
                      ) : (
                        <div style={{ fontSize: '11px', color: '#64748b', padding: '6px 4px' }}>
                          No past {chatKind === 'twin' ? 'Twin' : 'SAI'} chats yet.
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
                background: 'rgba(239, 68, 68, 0.04)',
                border: '1px solid rgba(239, 68, 68, 0.12)',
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
              <LogOut size={16} strokeWidth={1.7} /><span>Sign out</span>
            </button>
          )}

          <button
            onClick={() => {
              setDrawerOpen(false);
              navigate('/consciousness-map');
            }}
            style={{
              marginTop: '8px',
              padding: '12px 16px',
              background: 'rgba(168, 85, 247, 0.08)',
              border: '1px solid rgba(168, 85, 247, 0.22)',
              borderRadius: '14px',
              color: '#c084fc',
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
            <LockKeyhole size={16} strokeWidth={1.7} /><span>Admin Login</span>
          </button>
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
