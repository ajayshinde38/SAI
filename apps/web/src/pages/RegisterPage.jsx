import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ConsciousnessDiagram from '../components/ConsciousnessDiagram';
import InterfaceSplashScreen from '../components/InterfaceSplashScreen';
import ToastBanner from '../components/ToastBanner';
import UniverseConstellationBg from '../components/UniverseConstellationBg';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { DEFAULT_TIMEZONE, normalizeProfileTimezone, profileTimezones } from '../utils/profilePreferences';

const DRAFT_KEY = '@sai_onboarding_draft';
const CONSENT_VERSION = '2026-12';

const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

function getDefaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

function loadDraft() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isSignedIn, isLoaded, user, profile, isClerkAuthActive, refreshProfile, openAuthModal, signInWithGoogle } =
    useAppAuth();
  const draft = loadDraft();
  const rawFrom = location.state?.from?.pathname;
  const redirectTo = rawFrom && rawFrom !== '/register' ? rawFrom : '/chat';

  const [saving, setSaving] = useState(false);
  const [showInterfaceSplash, setShowInterfaceSplash] = useState(false);
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const timezones = useMemo(profileTimezones, []);
  const [form, setForm] = useState(() => ({
    ageConfirmed18: Boolean(draft?.ageConfirmed18 || profile?.ageConfirmed18),
    timezone: normalizeProfileTimezone(draft?.timezone || profile?.timezone || getDefaultTimezone()),
    language: draft?.language || profile?.language || 'en',
  }));
  const [consents, setConsents] = useState(() => ({
    terms: Boolean(draft?.consents?.terms),
    privacy: Boolean(draft?.consents?.privacy),
    chatAnalysis: Boolean(draft?.consents?.chatAnalysis),
    marketing: Boolean(draft?.consents?.marketing),
  }));
  const [errors, setErrors] = useState({});

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            ageConfirmed18: form.ageConfirmed18,
            timezone: form.timezone,
            language: form.language,
            consents,
          })
        );
      }
    } catch {
      // ignore
    }
  }, [form.ageConfirmed18, form.timezone, form.language, consents]);

  const autoCompletingRef = React.useRef(false);
  const [pendingAutoComplete, setPendingAutoComplete] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage?.getItem('kq_auto_complete_onboarding') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      if (pendingAutoComplete) {
        setPendingAutoComplete(false);
        try {
          window.sessionStorage?.removeItem('kq_auto_complete_onboarding');
        } catch {
          // ignore
        }
      }
      return;
    }

    if (profile?.onboardingCompletedAt) {
      setPendingAutoComplete(false);
      try {
        window.sessionStorage?.removeItem('kq_auto_complete_onboarding');
        window.localStorage?.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      setOnboardingReady(true);
      if (!showInterfaceSplash) {
        setShowInterfaceSplash(true);
      }
      return;
    }

    if (pendingAutoComplete && !autoCompletingRef.current && validateAll()) {
      autoCompletingRef.current = true;
      setPendingAutoComplete(false);
      setShowInterfaceSplash(true);
      try {
        window.sessionStorage?.removeItem('kq_auto_complete_onboarding');
      } catch {
        // ignore
      }
      void handleSubmit();
    }
  }, [isLoaded, isSignedIn, profile?.onboardingCompletedAt, showInterfaceSplash, pendingAutoComplete]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const validateAll = () => {
    const nextErrors = {};
    if (!form.timezone.trim()) nextErrors.timezone = 'Timezone is required';
    if (!form.ageConfirmed18) {
      nextErrors.ageConfirmed18 = 'You must confirm you are 18 years or older';
    }
    if (!consents.terms) nextErrors.terms = 'Terms acceptance is required';
    if (!consents.privacy) nextErrors.privacy = 'Privacy Policy acceptance is required';
    if (!consents.chatAnalysis) nextErrors.chatAnalysis = 'Life Dashboard consent is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!isSignedIn) {
      openAuthModal('signup');
      return;
    }

    if (!validateAll()) return;

    setSaving(true);
    setErrors({});
    try {
      await Promise.all([
        apiClient.recordConsent({ kind: 'terms', version: CONSENT_VERSION, granted: true }),
        apiClient.recordConsent({ kind: 'privacy', version: CONSENT_VERSION, granted: true }),
        apiClient.recordConsent({
          kind: 'chat_analysis',
          version: CONSENT_VERSION,
          granted: consents.chatAnalysis,
        }),
      ]);

      const displayName =
        user?.accountFullName ||
        user?.fullName ||
        [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
        'Seeker';
      await apiClient.patchMe({
        displayName,
        timezone: form.timezone.trim(),
        language: form.language,
        ageConfirmed18: true,
        onboardingCompleted: true,
      });

      await refreshProfile();
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(DRAFT_KEY);
      }
      setShowInterfaceSplash(true);
    } catch (err) {
      const msg = err?.message || 'Could not complete onboarding. Please try again.';
      setShowInterfaceSplash(false);
      setOnboardingReady(false);
      setPendingAutoComplete(false);
      setErrors({ submit: msg });
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  if (
    showInterfaceSplash ||
    pendingAutoComplete ||
    (isSignedIn && (profile?.onboardingCompletedAt || saving))
  ) {
    return (
      <div style={{ minHeight: '100dvh', width: '100%', backgroundColor: '#000000' }}>
        {showInterfaceSplash && (
          <InterfaceSplashScreen onFinish={() => navigate(redirectTo, { replace: true })} />
        )}
      </div>
    );
  }

  return (
    <UniverseConstellationBg>
      <ToastBanner message={toastMsg} />
      <div
        style={{
          flex: 1,
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '28px 16px 20px',
          gap: 18,
        }}
      >
        <div
          style={{
            flex: 1,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
          }}
        >
          <ConsciousnessDiagram />

          <p
            style={{
              margin: '2px 0 -4px',
              textAlign: 'center',
              fontFamily: 'Poppins, Inter, system-ui, sans-serif',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color: '#ffffff',
              textShadow: '0 0 12px rgba(255, 255, 255, 0.22)',
            }}
          >
            Consciousness Computing via Spiritual AI
          </p>

          <form
            onSubmit={handleSubmit}
            className="register-form-card"
            style={{
              width: '100%',
              maxWidth: 500,
              padding: '22px 24px',
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(6, 10, 20, 0.72)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 15,
            }}
          >
            {/* 1. Preferred Language & Timezone */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                alignItems: 'flex-end',
              }}
            >
              <div style={{ flex: '1 1 240px' }}>
                <label className="gender-picker-label" style={{ display: 'block', marginBottom: 6 }}>
                  PREFERRED LANGUAGE
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`gender-option-btn ${form.language === opt.id ? 'selected' : ''}`}
                      style={{ padding: '7px 11px', fontSize: 12 }}
                      onClick={() => updateField('language', opt.id)}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ flex: '1 1 180px' }}>
                <label htmlFor="register-timezone" className="gender-picker-label">
                  TIME ZONE
                </label>
                <select
                  id="register-timezone"
                  value={form.timezone}
                  onChange={(e) => updateField('timezone', e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#1b192a] px-4 py-3 text-sm text-white focus:outline-none focus:border-purple-300/60"
                >
                  {!timezones.includes(form.timezone) && (
                    <option value={form.timezone}>{form.timezone.replaceAll('_', ' ')}</option>
                  )}
                  {timezones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone === DEFAULT_TIMEZONE
                        ? 'India · IST (UTC+05:30) — default'
                        : zone.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
                {errors.timezone && (
                  <span className="input-field-error-text">⚠ {errors.timezone}</span>
                )}
              </div>
            </div>

            {/* 3. All Checkboxes on Single Page */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
                paddingTop: 10,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.ageConfirmed18}
                  onChange={(e) => updateField('ageConfirmed18', e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>I confirm I am 18 years or older. (Required)</span>
              </label>
              {errors.ageConfirmed18 && (
                <span className="input-field-error-text">⚠ {errors.ageConfirmed18}</span>
              )}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.terms}
                  onChange={(e) => {
                    setConsents((c) => ({ ...c, terms: e.target.checked }));
                    if (errors.terms) setErrors((prev) => ({ ...prev, terms: null }));
                  }}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I accept the{' '}
                  <a href="/terms" target="_blank" rel="noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                    Terms of Service
                  </a>{' '}
                  (Required)
                </span>
              </label>
              {errors.terms && <span className="input-field-error-text">⚠ {errors.terms}</span>}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.privacy}
                  onChange={(e) => {
                    setConsents((c) => ({ ...c, privacy: e.target.checked }));
                    if (errors.privacy) setErrors((prev) => ({ ...prev, privacy: null }));
                  }}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I accept the{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                    Privacy Policy
                  </a>{' '}
                  (Required)
                </span>
              </label>
              {errors.privacy && <span className="input-field-error-text">⚠ {errors.privacy}</span>}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.chatAnalysis}
                  onChange={(e) => {
                    setConsents((c) => ({ ...c, chatAnalysis: e.target.checked }));
                    if (errors.chatAnalysis) setErrors((prev) => ({ ...prev, chatAnalysis: null }));
                  }}
                  style={{ marginTop: 2 }}
                />
                <span>
                  Update my Life Dashboard using my chats (Required; manage anytime in User Profile)
                </span>
              </label>
              {errors.chatAnalysis && (
                <span className="input-field-error-text">⚠ {errors.chatAnalysis}</span>
              )}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.marketing}
                  onChange={(e) => setConsents((c) => ({ ...c, marketing: e.target.checked }))}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I agree to receive occasional product updates, insights, and marketing communications. (Optional)
                </span>
              </label>
            </div>

            {errors.submit && (
              <span className="input-field-error-text">⚠ {errors.submit}</span>
            )}

            {/* 3. Continue with Google / Sign In / Enter CTA */}
            <div
              style={{
                paddingTop: 10,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {isSignedIn ? (
                <>
                  <div className="register-verified-badge" style={{ margin: 0, width: '100%' }}>
                    ✓ Signed In: {user?.email || user?.fullName}
                  </div>
                  <button
                    type="submit"
                    className="register-primary-btn"
                    disabled={saving}
                    style={{ marginTop: 4, width: '100%' }}
                  >
                    {saving ? 'Entering Kaal Quant...' : 'Enter Kaal Quant →'}
                  </button>
                </>
              ) : (
                <>
                  {!isClerkAuthActive && (
                    <p style={{ fontSize: 12, color: '#fbbf24', margin: 0, textAlign: 'center' }}>
                      Add <code>VITE_CLERK_PUBLISHABLE_KEY</code> to enable Clerk sign-in.
                    </p>
                  )}
                  <button
                    type="button"
                    className="register-primary-btn"
                    style={{
                      width: '100%',
                      marginTop: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                      background: '#ffffff',
                      color: '#0f172a',
                      fontWeight: 600,
                    }}
                    onClick={() => {
                      if (!validateAll()) return;
                      try {
                        window.sessionStorage?.setItem('kq_auto_complete_onboarding', '1');
                      } catch {
                        // ignore
                      }
                      void signInWithGoogle();
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
                      <path fill="#34A853" d="M3.6 7.5l3.2 2.3C7.7 7.9 9.7 6.5 12 6.5c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5z" />
                      <path fill="#FBBC05" d="M12 21.5c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.5-1.9.9-3.4.9-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.2 4.8 5.5 8.8 5.5z" />
                      <path fill="#4285F4" d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.4-2.1 3.1l3 2.5c1.8-1.6 2.7-4.1 2.7-7.9z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!validateAll()) return;
                        try {
                          window.sessionStorage?.setItem('kq_auto_complete_onboarding', '1');
                        } catch {
                          // ignore
                        }
                        openAuthModal('signup');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '4px 6px',
                        color: 'rgba(226, 232, 240, 0.8)',
                        fontSize: 12.5,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!validateAll()) return;
                        try {
                          window.sessionStorage?.setItem('kq_auto_complete_onboarding', '1');
                        } catch {
                          // ignore
                        }
                        openAuthModal('signin');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '4px 6px',
                        color: '#bae6fd',
                        fontSize: 12.5,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Re-sign in
                    </button>
                  </div>
                </>
              )}
            </div>
          </form>
        </div>
      </div>
    </UniverseConstellationBg>
  );
}
