import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AuthenticateWithRedirectCallback, UserButton, useAuth, useClerk, useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { LogIn, X } from 'lucide-react';
import { CLERK_APPEARANCE } from '../config/clerkAppearance';
import {
  apiClient,
  registerAuthTokenGetter,
  registerMockTokenGetter,
  registerUnauthorizedHandler,
} from '../lib/api';

const CLERK_PUBLISHABLE_KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
export const isClerkAuthConfigured = Boolean(CLERK_PUBLISHABLE_KEY);

const IS_DEV_MOCK_ALLOWED =
  import.meta.env.VITE_USE_MOCK_DATA === 'true' && !import.meta.env.PROD;

const AuthContext = createContext({
  isSignedIn: false,
  isLoaded: false,
  user: null,
  profile: null,
  consents: {},
  isClerkAuthActive: false,
  refreshProfile: async () => null,
  signOut: async () => {},
  openAuthModal: () => {},
  signInWithGoogle: async () => {},
});

function toAppUserFromClerk(clerkUser, profile) {
  if (!clerkUser) return null;
  const email =
    clerkUser.primaryEmailAddress?.emailAddress ||
    clerkUser.emailAddresses?.[0]?.emailAddress ||
    '';
  const clerkName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim();
  const displayName =
    profile?.displayName || clerkName || clerkUser.fullName || (email ? email.split('@')[0] : 'Seeker');
  const parts = String(displayName).trim().split(/\s+/);
  return {
    id: clerkUser.id,
    email,
    primaryEmailAddress: { emailAddress: email },
    firstName: parts[0] || clerkUser.firstName || 'Seeker',
    lastName: parts.slice(1).join(' ') || clerkUser.lastName || '',
    fullName: displayName,
    accountFullName: clerkName || clerkUser.fullName || '',
    imageUrl: clerkUser.imageUrl || null,
  };
}

function toAppUserFromMock(mockUser, profile) {
  if (!mockUser) return null;
  const email = mockUser.email || '';
  const metaName = mockUser.user_metadata?.display_name || '';
  const displayName = profile?.displayName || metaName || (email ? email.split('@')[0] : 'Seeker');
  const parts = String(displayName).trim().split(/\s+/);
  return {
    id: mockUser.id,
    email,
    primaryEmailAddress: { emailAddress: email },
    firstName: parts[0] || 'Seeker',
    lastName: parts.slice(1).join(' '),
    fullName: displayName,
    accountFullName: mockUser.user_metadata?.full_name || metaName || '',
    imageUrl: mockUser.user_metadata?.avatar_url || mockUser.user_metadata?.picture || null,
  };
}

function ClerkAuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn, userId, getToken, signOut: clerkSignOut } = useAuth();
  const { user: clerkUser } = useUser();
  const clerk = useClerk();
  const { openSignIn, openSignUp } = clerk;

  const [profile, setProfile] = useState(null);
  const [consents, setConsents] = useState({});
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  // Restore registration after StrictMode's effect cleanup, before page requests run.
  useLayoutEffect(() => {
    registerAuthTokenGetter((options) => getTokenRef.current(options));
    // API failures must not revoke Clerk's persistent browser session.
    registerUnauthorizedHandler(null);
    return () => {
      registerAuthTokenGetter(null);
      registerUnauthorizedHandler(null);
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const me = await apiClient.getMe();
      setProfile(me.profile);
      setConsents(me.consents || {});
      return me;
    } catch {
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await clerkSignOut();
    } catch {
      // ignore Clerk signOut errors
    }
    setProfile(null);
    setConsents({});
    queryClient.clear();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('local-auth-changed'));
    }
  }, [clerkSignOut, queryClient]);

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn && userId) {
      void refreshProfile();
    } else {
      setProfile(null);
      setConsents({});
      queryClient.clear();
    }
  }, [isLoaded, isSignedIn, userId, refreshProfile, queryClient]);

  const openAuthModal = useCallback(
    (mode = 'signin') => {
      if (mode === 'signup') {
        openSignUp({ appearance: CLERK_APPEARANCE });
      } else {
        openSignIn({ appearance: CLERK_APPEARANCE });
      }
    },
    [openSignIn, openSignUp]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('kq_skip_first_splash', '1');
      }
      if (clerk?.client?.signIn?.authenticateWithRedirect) {
        await clerk.client.signIn.authenticateWithRedirect({
          strategy: 'oauth_google',
          redirectUrl: '/sso-callback',
          redirectUrlComplete: '/register',
        });
        return;
      }
    } catch {
      // Fall back to Clerk sign-up modal if direct OAuth redirect is unavailable.
    }
    openSignUp({ appearance: CLERK_APPEARANCE });
  }, [clerk, openSignUp]);

  const appUser = isSignedIn ? toAppUserFromClerk(clerkUser, profile) : null;

  return (
    <AuthContext.Provider
      value={{
        isSignedIn: Boolean(isSignedIn && userId),
        isLoaded,
        user: appUser,
        profile,
        consents,
        isClerkAuthActive: true,
        refreshProfile,
        signOut,
        openAuthModal,
        signInWithGoogle,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function LocalFallbackAuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [sessionUser, setSessionUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [consents, setConsents] = useState({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [modalMode, setModalMode] = useState(null);

  const refreshProfile = useCallback(async () => {
    try {
      const me = await apiClient.getMe();
      setProfile(me.profile);
      setConsents(me.consents || {});
      return me;
    } catch {
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    if (IS_DEV_MOCK_ALLOWED && typeof window !== 'undefined') {
      window.sessionStorage.removeItem('@dev_mock_user');
      registerMockTokenGetter(null);
    }
    setSessionUser(null);
    setProfile(null);
    setConsents({});
    queryClient.clear();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('local-auth-changed'));
    }
  }, [queryClient]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      void signOut();
    });
  }, [signOut]);

  useEffect(() => {
    let active = true;
    if (IS_DEV_MOCK_ALLOWED && typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem('@dev_mock_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          setSessionUser(parsed);
          registerMockTokenGetter(() => parsed.mockToken || null);
          void refreshProfile().finally(() => {
            if (active) setIsLoaded(true);
          });
          return () => {
            active = false;
          };
        }
      } catch {
        // ignore
      }
    }
    setIsLoaded(true);
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  const handleDevMockLogin = async () => {
    if (!IS_DEV_MOCK_ALLOWED) return;
    const mockId = '00000000-0000-4000-8000-000000000001';
    const mockToken = `dev-mock:${mockId}`;
    const mockUser = {
      id: mockId,
      email: 'dev@kaalquant.local',
      user_metadata: { display_name: 'Kaal Dev' },
      mockToken,
    };
    registerMockTokenGetter(() => mockToken);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('@dev_mock_user', JSON.stringify(mockUser));
    }
    setSessionUser(mockUser);
    try {
      await Promise.all([
        apiClient.recordConsent({ kind: 'terms', version: 'v1', granted: true }),
        apiClient.recordConsent({ kind: 'privacy', version: 'v1', granted: true }),
        apiClient.recordConsent({ kind: 'chat_analysis', version: 'v1', granted: true }),
      ]);
      await apiClient.patchMe({
        displayName: 'Kaal Dev',
        ageConfirmed18: true,
        onboardingCompleted: true,
      });
      await refreshProfile();
    } catch {
      setProfile({
        id: mockUser.id,
        email: mockUser.email,
        displayName: 'Kaal Dev',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
        language: 'en',
        ageConfirmed18: true,
        onboardingCompletedAt: new Date().toISOString(),
        twinEnabled: false,
      });
    }
    setModalMode(null);
  };

  const appUser = toAppUserFromMock(sessionUser, profile);

  return (
    <AuthContext.Provider
      value={{
        isSignedIn: Boolean(appUser),
        isLoaded,
        user: appUser,
        profile,
        consents,
        isClerkAuthActive: false,
        refreshProfile,
        signOut,
        openAuthModal: (mode = 'signin') => setModalMode(mode),
        signInWithGoogle: async () => setModalMode('signup'),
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
                <img
                  src="/logo.png"
                  alt="Kaal Quant"
                  style={{ width: 28, height: 28, objectFit: 'contain' }}
                />
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: '#fff', margin: 0 }}>
                    {modalMode === 'signup' ? 'Create Kaal Quant Account' : 'Sign In to Kaal Quant'}
                  </h3>
                  <p style={{ fontSize: 11, color: '#9ca3af', margin: 0 }}>
                    Clerk Authentication for SAI &amp; Digital Twin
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

            <p style={{ fontSize: 13, color: '#d1d5db', lineHeight: 1.5, marginBottom: 16 }}>
              Clerk is not configured yet. Add{' '}
              <code style={{ color: '#00e5ff' }}>VITE_CLERK_PUBLISHABLE_KEY</code> to your{' '}
              <code style={{ color: '#00e5ff' }}>.env</code> file and restart the dev server.
            </p>

            {IS_DEV_MOCK_ALLOWED && (
              <button
                type="button"
                className="register-primary-btn"
                onClick={handleDevMockLogin}
              >
                <LogIn size={16} />
                <span>Dev Mode: Continue with Mock Session</span>
              </button>
            )}
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function AuthProvider({ children }) {
  if (isClerkAuthConfigured) {
    return <ClerkAuthProvider>{children}</ClerkAuthProvider>;
  }
  return <LocalFallbackAuthProvider>{children}</LocalFallbackAuthProvider>;
}

export function useAppAuth() {
  return useContext(AuthContext);
}

export function SsoCallbackHandler() {
  if (!isClerkAuthConfigured) {
    return null;
  }
  return (
    <AuthenticateWithRedirectCallback
      signInFallbackRedirectUrl="/register"
      signUpFallbackRedirectUrl="/register"
    />
  );
}

export function AppSignInButton({ children }) {
  const { openAuthModal } = useAppAuth();
  return React.cloneElement(children, {
    onClick: (e) => {
      if (children.props?.onClick) children.props.onClick(e);
      openAuthModal('signin');
    },
  });
}

export function AppSignUpButton({ children }) {
  const { openAuthModal } = useAppAuth();
  return React.cloneElement(children, {
    onClick: (e) => {
      if (children.props?.onClick) children.props.onClick(e);
      openAuthModal('signup');
    },
  });
}

export function AppUserButton() {
  const { user, isClerkAuthActive } = useAppAuth();
  if (isClerkAuthActive) {
    return <UserButton />;
  }
  const initial = user?.firstName ? user.firstName[0].toUpperCase() : 'K';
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
