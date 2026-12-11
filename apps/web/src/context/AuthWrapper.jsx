import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ClerkProvider,
  SignInButton as ClerkSignInButton,
  SignUpButton as ClerkSignUpButton,
  UserButton as ClerkUserButton,
  useClerk,
  useUser,
} from '@clerk/clerk-react';
import { LogIn, UserPlus, X } from 'lucide-react';

const LocalAuthContext = createContext({
  isSignedIn: false,
  user: null,
  isLoaded: true,
  isClerkActive: false,
  signOut: async () => {},
  openAuthModal: () => {},
});

const envClerkKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim()
    : '';

function canUseClerkOnCurrentHost(publishableKey) {
  if (!publishableKey) return false;
  if (publishableKey.startsWith('pk_test_')) return true;
  if (!publishableKey.startsWith('pk_live_')) return false;

  try {
    const parts = publishableKey.split('_');
    if (parts.length !== 3 || !parts[2]) return false;
    const decoded = atob(parts[2]).replace(/\$$/, '');
    const baseDomain = decoded.replace(/^clerk\./, '');
    if (typeof window === 'undefined' || !window.location) return false;
    const host = window.location.hostname;
    return host === baseDomain || host.endsWith(`.${baseDomain}`);
  } catch {
    return false;
  }
}

const CLERK_ENABLED = canUseClerkOnCurrentHost(envClerkKey);

function readStoredUser() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const keys = ['@active_auth_session', '@spiritual_register_user', 'user_profile'];
    for (const k of keys) {
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.email && parsed.isGuest !== true) {
        const firstName =
          parsed.firstName ||
          parsed.first_name ||
          (parsed.fullName ? parsed.fullName.split(' ')[0] : 'Kaal');
        const lastName = parsed.lastName || parsed.last_name || '';
        return {
          id: parsed.id || 'local_user',
          firstName,
          lastName,
          fullName: parsed.fullName || `${firstName} ${lastName}`.trim(),
          primaryEmailAddress: { emailAddress: parsed.email },
          email: parsed.email,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function ClerkAuthBridge({ children }) {
  const { isSignedIn, user, isLoaded } = useUser();
  const clerk = useClerk();

  return (
    <LocalAuthContext.Provider
      value={{
        isSignedIn,
        user,
        isLoaded,
        isClerkActive: true,
        signOut: () => clerk.signOut(),
        openAuthModal: () => {},
      }}
    >
      {children}
    </LocalAuthContext.Provider>
  );
}

function LocalAuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [modalMode, setModalMode] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onStorage = () => setUser(readStoredUser());
    window.addEventListener('storage', onStorage);
    window.addEventListener('local-auth-changed', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('local-auth-changed', onStorage);
    };
  }, []);

  const persistSession = (userObj) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const payload = {
          id: userObj.id,
          firstName: userObj.firstName,
          lastName: userObj.lastName,
          fullName: userObj.fullName,
          email: userObj.email,
          isGuest: false,
        };
        window.localStorage.setItem('@active_auth_session', JSON.stringify(payload));
        window.localStorage.setItem('@spiritual_register_user', JSON.stringify(payload));
        window.localStorage.setItem('user_profile', JSON.stringify(payload));
      }
    } catch {
      // ignore
    }
    setUser(userObj);
    setModalMode(null);
    setError('');
    window.dispatchEvent(new Event('local-auth-changed'));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    const cleanFirst =
      firstName.trim() || cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') || 'Kaal';
    const cleanLast = lastName.trim();
    const capFirst = cleanFirst.charAt(0).toUpperCase() + cleanFirst.slice(1);
    persistSession({
      id: `usr_${Date.now()}`,
      firstName: capFirst,
      lastName: cleanLast,
      fullName: `${capFirst} ${cleanLast}`.trim(),
      primaryEmailAddress: { emailAddress: cleanEmail },
      email: cleanEmail,
    });
  };

  const handleDemoLogin = () => {
    persistSession({
      id: `usr_${Date.now()}`,
      firstName: 'Kaal',
      lastName: 'Quant',
      fullName: 'Kaal Quant',
      primaryEmailAddress: { emailAddress: 'kaal@kaalquant.com' },
      email: 'kaal@kaalquant.com',
    });
  };

  const signOut = async () => {
    setUser(null);
    window.dispatchEvent(new Event('local-auth-changed'));
  };

  return (
    <LocalAuthContext.Provider
      value={{
        isSignedIn: Boolean(user),
        user,
        isLoaded: true,
        isClerkActive: false,
        signOut,
        openAuthModal: (mode = 'signin') => {
          setError('');
          setModalMode(mode);
        },
      }}
    >
      {children}

      {modalMode && (
        <div className="modal-overlay" onClick={() => setModalMode(null)}>
          <div
            className="modal-content-box"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src="/logo.png" alt="Kaal Quant" style={{ width: 28, height: 28, objectFit: 'contain' }} />
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: '#fff', margin: 0 }}>
                    {modalMode === 'signup' ? 'Create Kaal Quant Account' : 'Sign In to Kaal Quant'}
                  </h3>
                  <p style={{ fontSize: 11, color: '#9ca3af', margin: 0 }}>
                    Identity verification for Aura Scanner &amp; Twin Sync
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {modalMode === 'signup' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="input-field-group">
                    <label className="input-field-label">First Name</label>
                    <input
                      type="text"
                      className="input-field-control"
                      placeholder="Kaal"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="input-field-group">
                    <label className="input-field-label">Last Name</label>
                    <input
                      type="text"
                      className="input-field-control"
                      placeholder="Optional"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="input-field-group">
                <label className="input-field-label">Email Address</label>
                <input
                  type="email"
                  className="input-field-control"
                  placeholder="you@kaalquant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-field-group">
                <label className="input-field-label">Password</label>
                <input
                  type="password"
                  className="input-field-control"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <p style={{ color: '#ff4d4d', fontSize: 12, margin: '4px 0 10px' }}>⚠ {error}</p>
              )}

              <button type="submit" className="register-primary-btn" style={{ marginTop: 8 }}>
                {modalMode === 'signup' ? <UserPlus size={16} /> : <LogIn size={16} />}
                <span>{modalMode === 'signup' ? 'Create Account & Unlock Scan' : 'Sign In'}</span>
              </button>
            </form>

            <button
              type="button"
              className="register-secondary-btn"
              onClick={handleDemoLogin}
            >
              Quick Continue as Demo User (kaal@kaalquant.com)
            </button>

            <div
              style={{
                marginTop: 14,
                textAlign: 'center',
                fontSize: 12,
                color: '#9ca3af',
              }}
            >
              {modalMode === 'signup' ? (
                <span>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => setModalMode('signin')}
                    style={{ color: '#00e5ff', fontWeight: 600, cursor: 'pointer', background: 'none', border: 'none' }}
                  >
                    Sign In
                  </button>
                </span>
              ) : (
                <span>
                  New to Kaal Quant?{' '}
                  <button
                    type="button"
                    onClick={() => setModalMode('signup')}
                    style={{ color: '#00e5ff', fontWeight: 600, cursor: 'pointer', background: 'none', border: 'none' }}
                  >
                    Sign Up
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </LocalAuthContext.Provider>
  );
}

export function AuthProvider({ children }) {
  if (CLERK_ENABLED) {
    return (
      <ClerkProvider publishableKey={envClerkKey} afterSignOutUrl="/">
        <ClerkAuthBridge>{children}</ClerkAuthBridge>
      </ClerkProvider>
    );
  }
  return <LocalAuthProvider>{children}</LocalAuthProvider>;
}

export function useAppAuth() {
  return useContext(LocalAuthContext);
}

export function AppSignInButton({ children }) {
  const { isClerkActive, openAuthModal } = useAppAuth();
  if (isClerkActive) {
    return <ClerkSignInButton mode="modal">{children}</ClerkSignInButton>;
  }
  return React.cloneElement(children, {
    onClick: (e) => {
      if (children.props?.onClick) children.props.onClick(e);
      openAuthModal('signin');
    },
  });
}

export function AppSignUpButton({ children }) {
  const { isClerkActive, openAuthModal } = useAppAuth();
  if (isClerkActive) {
    return <ClerkSignUpButton mode="modal">{children}</ClerkSignUpButton>;
  }
  return React.cloneElement(children, {
    onClick: (e) => {
      if (children.props?.onClick) children.props.onClick(e);
      openAuthModal('signup');
    },
  });
}

export function AppUserButton({ afterSignOutUrl = '/scan' }) {
  const { isClerkActive, user } = useAppAuth();
  if (isClerkActive) {
    return <ClerkUserButton afterSignOutUrl={afterSignOutUrl} />;
  }
  const initial = user?.firstName ? user.firstName[0].toUpperCase() : 'A';
  return (
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #a855f7, #06b6d4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: 14,
        color: '#ffffff',
        flexShrink: 0,
      }}
    >
      {initial}
    </div>
  );
}
