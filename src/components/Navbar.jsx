import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppAuth } from '../context/AuthWrapper';
import { getUserData } from '../services/storageService';
import { getChatAppUrl } from '../utils/env';

const NAV_ITEMS = [
  { path: '/chat', label: '💬 Chat-SAI' },
  { path: '/twin-chat', label: '🤖 Chat-TWIN', requiresUser: true },
  { path: '/scan', label: '✨ Act-Scan' },
  { path: '/healing', label: '🔮 Act-Heal Me' },
  { path: '/digital-twin', label: '👤 Edit-Digital Twin', requiresUser: true },
  { path: '/soul-matrix', label: '🌌 View-Life on DashBoard' },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, isSignedIn, user: authUser } = useAppAuth();
  const [user, setUser] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const data = await getUserData();
      if (active && data) setUser(data);
    };
    refresh();
    window.addEventListener('local-auth-changed', refresh);
    return () => {
      active = false;
      window.removeEventListener('local-auth-changed', refresh);
    };
  }, [location.pathname, isSignedIn, authUser]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  if (!user && !['/digital-twin', '/soul-matrix'].includes(location.pathname)) {
    return null;
  }

  const handleNavClick = (item) => {
    setDrawerOpen(false);
    if (item.path === '/chat') {
      const email = user?.email || '';
      const firstName =
        user?.firstName ||
        user?.first_name ||
        (user?.full_name ? user.full_name.split(' ')[0] : '');
      const params = new URLSearchParams();
      if (email) params.set('email', email);
      if (firstName) params.set('firstName', firstName);
      const qs = params.toString();
      window.location.href = getChatAppUrl(qs ? `?${qs}` : '');
    } else {
      navigate(item.path);
    }
  };

  const handleSignOut = async () => {
    setDrawerOpen(false);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
        const guest = {
          firstName: 'Archer',
          lastName: '',
          fullName: 'Archer',
          isGuest: true,
        };
        window.localStorage.setItem('@active_auth_session', JSON.stringify(guest));
      }
    } catch {
      // ignore
    }
    try {
      if (typeof signOut === 'function') {
        await signOut();
      }
    } catch (err) {
      console.warn('Clerk signOut notice:', err);
    }
    setUser(null);
    navigate('/scan');
  };

  return (
    <>
      <nav
        style={{
          position: 'sticky',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: 'rgba(5, 5, 16, 0.88)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div
          onClick={() => {
            setDrawerOpen(false);
            navigate(user ? '/soul-matrix' : '/scan');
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
            alt="Next Archer Logo"
            style={{
              width: '56px',
              height: '56px',
              objectFit: 'contain',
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
                color: '#ffffff',
                letterSpacing: '0.5px',
                fontFamily: 'Poppins, sans-serif',
                lineHeight: '1.2',
              }}
            >
              Next Archer
            </span>
            {user && (
              <span
                style={{
                  fontSize: '14px',
                  color: '#ffffff',
                  fontWeight: '700',
                  letterSpacing: '0.3px',
                  marginTop: '-1px',
                }}
              >
                ✦ {user.firstName} {user.lastName}
              </span>
            )}
          </div>
        </div>

        <button
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          style={{
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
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
            const isActive = location.pathname === item.path;
            const isLocked = item.requiresUser && !user;
            return (
              <button
                key={item.path}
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
