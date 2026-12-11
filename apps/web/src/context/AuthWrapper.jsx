import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LogIn, Mail, UserPlus, X } from 'lucide-react';
import {
  apiClient,
  registerMockTokenGetter,
  registerUnauthorizedHandler,
} from '../lib/api';
import { isSupabaseAuthConfigured, supabaseAuth } from '../lib/supabase';

const IS_DEV_MOCK_ALLOWED =
  import.meta.env.VITE_USE_MOCK_DATA === 'true' && !import.meta.env.PROD;

const AuthContext = createContext({
  isSignedIn: false,
  isLoaded: false,
  user: null,
  profile: null,
  consents: {},
  isSupabaseAuthActive: false,
  refreshProfile: async () => null,
  signOut: async () => {},
  openAuthModal: () => {},
});

function toAppUser(supabaseUser, profile) {
  if (!supabaseUser) return null;
  const email = supabaseUser.email || '';
  const metaName = supabaseUser.user_metadata?.display_name || '';
  const displayName = profile?.displayName || metaName || (email ? email.split('@')[0] : 'Seeker');
  const parts = String(displayName).trim().split(/\s+/);
  return {
    id: supabaseUser.id,
    email,
    primaryEmailAddress: { emailAddress: email },
    firstName: parts[0] || 'Seeker',
    lastName: parts.slice(1).join(' '),
    fullName: displayName,
  };
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [sessionUser, setSessionUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [consents, setConsents] = useState({});
  const [isLoaded, setIsLoaded] = useState(false);

  // Modal state
  const [modalMode, setModalMode] = useState(null); // 'signin' | 'signup' | null
  const [authMethod, setAuthMethod] = useState('otp'); // 'otp' | 'password'
  const [otpStep, setOtpStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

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

  const signOut = useCallback(
    async (scope = 'local') => {
      try {
        if (isSupabaseAuthConfigured && supabaseAuth) {
          await supabaseAuth.auth.signOut({ scope });
        }
      } catch {
        // ignore signOut network errors
      }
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
    },
    [queryClient]
  );

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      void signOut('local');
    });
  }, [signOut]);

  useEffect(() => {
    let active = true;

    if (!isSupabaseAuthConfigured || !supabaseAuth) {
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
    }

    supabaseAuth.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      setSessionUser(u);
      if (u) {
        await refreshProfile();
      }
      if (active) setIsLoaded(true);
    });

    const {
      data: { subscription },
    } = supabaseAuth.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      const u = session?.user ?? null;
      setSessionUser(u);
      if (u) {
        await refreshProfile();
      } else {
        setProfile(null);
        setConsents({});
        queryClient.clear();
      }
      setIsLoaded(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient, refreshProfile]);

  const resetModalState = (mode) => {
    setError('');
    setNotice('');
    setOtpStep('email');
    setOtpCode('');
    setPassword('');
    setModalMode(mode);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isSupabaseAuthConfigured || !supabaseAuth) {
      setError('Authentication is not configured (missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: otpErr } = await supabaseAuth.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: firstName.trim() ? { display_name: firstName.trim() } : undefined,
        },
      });
      if (otpErr) throw otpErr;
      setOtpStep('code');
      setNotice(`Check ${cleanEmail} for your 6-digit verification code or magic link.`);
    } catch (err) {
      setError(err?.message || 'Could not send verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const token = otpCode.trim();
    if (token.length < 6) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }
    if (!supabaseAuth) return;
    setBusy(true);
    setError('');
    try {
      const { data, error: verifyErr } = await supabaseAuth.auth.verifyOtp({
        email: cleanEmail,
        token,
        type: 'email',
      });
      if (verifyErr) throw verifyErr;
      if (data.session?.user) {
        setSessionUser(data.session.user);
        await refreshProfile();
        setModalMode(null);
      }
    } catch (err) {
      setError(err?.message || 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!isSupabaseAuthConfigured || !supabaseAuth) {
      setError('Authentication is not configured (missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (modalMode === 'signup') {
        const { data, error: signUpErr } = await supabaseAuth.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: firstName.trim() ? { display_name: firstName.trim() } : undefined,
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session?.user) {
          setSessionUser(data.session.user);
          await refreshProfile();
          setModalMode(null);
        } else {
          setNotice(`Verification link sent to ${cleanEmail}. Confirm your email to continue.`);
        }
      } else {
        const { data, error: signInErr } = await supabaseAuth.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
        if (data.session?.user) {
          setSessionUser(data.session.user);
          await refreshProfile();
          setModalMode(null);
        }
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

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

  const appUser = toAppUser(sessionUser, profile);

  return (
    <AuthContext.Provider
      value={{
        isSignedIn: Boolean(appUser),
        isLoaded,
        user: appUser,
        profile,
        consents,
        isSupabaseAuthActive: isSupabaseAuthConfigured,
        refreshProfile,
        signOut,
        openAuthModal: (mode = 'signin') => resetModalState(mode),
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
                    Secure Supabase Auth for SAI, Aura &amp; Digital Twin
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

            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('otp');
                  setError('');
                  setNotice('');
                }}
                className="register-secondary-btn"
                style={{
                  flex: 1,
                  marginTop: 0,
                  padding: '8px 10px',
                  fontSize: 12,
                  borderColor: authMethod === 'otp' ? '#00e5ff' : undefined,
                }}
              >
                Email OTP / Magic Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('password');
                  setError('');
                  setNotice('');
                }}
                className="register-secondary-btn"
                style={{
                  flex: 1,
                  marginTop: 0,
                  padding: '8px 10px',
                  fontSize: 12,
                  borderColor: authMethod === 'password' ? '#00e5ff' : undefined,
                }}
              >
                Email &amp; Password
              </button>
            </div>

            {authMethod === 'otp' ? (
              otpStep === 'email' ? (
                <form onSubmit={handleSendOtp}>
                  {modalMode === 'signup' && (
                    <div className="input-field-group">
                      <label className="input-field-label">Display Name</label>
                      <input
                        type="text"
                        className="input-field-control"
                        placeholder="Your name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="input-field-group">
                    <label className="input-field-label">Email Address</label>
                    <input
                      type="email"
                      className="input-field-control"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  {notice && (
                    <p style={{ color: '#00e5ff', fontSize: 12, margin: '4px 0 10px' }}>{notice}</p>
                  )}
                  {error && (
                    <p style={{ color: '#ff4d4d', fontSize: 12, margin: '4px 0 10px' }}>⚠ {error}</p>
                  )}
                  <button type="submit" className="register-primary-btn" disabled={busy}>
                    <Mail size={16} />
                    <span>{busy ? 'Sending Code...' : 'Send Verification Code'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp}>
                  <div className="input-field-group">
                    <label className="input-field-label">6-Digit Email Code</label>
                    <input
                      type="text"
                      className="input-field-control"
                      placeholder="123456"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      maxLength={6}
                      required
                    />
                  </div>
                  {notice && (
                    <p style={{ color: '#00e5ff', fontSize: 12, margin: '4px 0 10px' }}>{notice}</p>
                  )}
                  {error && (
                    <p style={{ color: '#ff4d4d', fontSize: 12, margin: '4px 0 10px' }}>⚠ {error}</p>
                  )}
                  <button type="submit" className="register-primary-btn" disabled={busy}>
                    <LogIn size={16} />
                    <span>{busy ? 'Verifying...' : 'Verify & Continue'}</span>
                  </button>
                  <button
                    type="button"
                    className="register-secondary-btn"
                    onClick={() => setOtpStep('email')}
                  >
                    Use a different email
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handlePasswordSubmit}>
                {modalMode === 'signup' && (
                  <div className="input-field-group">
                    <label className="input-field-label">Display Name</label>
                    <input
                      type="text"
                      className="input-field-control"
                      placeholder="Your name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                )}
                <div className="input-field-group">
                  <label className="input-field-label">Email Address</label>
                  <input
                    type="email"
                    className="input-field-control"
                    placeholder="you@example.com"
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
                    required
                  />
                </div>
                {notice && (
                  <p style={{ color: '#00e5ff', fontSize: 12, margin: '4px 0 10px' }}>{notice}</p>
                )}
                {error && (
                  <p style={{ color: '#ff4d4d', fontSize: 12, margin: '4px 0 10px' }}>⚠ {error}</p>
                )}
                <button type="submit" className="register-primary-btn" disabled={busy}>
                  {modalMode === 'signup' ? <UserPlus size={16} /> : <LogIn size={16} />}
                  <span>
                    {busy
                      ? 'Please wait...'
                      : modalMode === 'signup'
                        ? 'Create Account'
                        : 'Sign In'}
                  </span>
                </button>
              </form>
            )}

            {IS_DEV_MOCK_ALLOWED && (
              <button
                type="button"
                className="register-secondary-btn"
                onClick={handleDevMockLogin}
              >
                Dev Mode: Continue with Mock Session
              </button>
            )}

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
                    onClick={() => resetModalState('signin')}
                    style={{
                      color: '#00e5ff',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: 'none',
                      border: 'none',
                    }}
                  >
                    Sign In
                  </button>
                </span>
              ) : (
                <span>
                  New to Kaal Quant?{' '}
                  <button
                    type="button"
                    onClick={() => resetModalState('signup')}
                    style={{
                      color: '#00e5ff',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: 'none',
                      border: 'none',
                    }}
                  >
                    Sign Up
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAppAuth() {
  return useContext(AuthContext);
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
  const { user } = useAppAuth();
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
