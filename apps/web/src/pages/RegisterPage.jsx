import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { InputField } from '../components/FormControls';
import ToastBanner from '../components/ToastBanner';
import UniverseConstellationBg from '../components/UniverseConstellationBg';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';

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
  const { isSignedIn, user, profile, isClerkAuthActive, refreshProfile, openAuthModal } =
    useAppAuth();
  const draft = loadDraft();
  const rawFrom = location.state?.from?.pathname;
  const redirectTo = rawFrom && rawFrom !== '/register' ? rawFrom : '/soul-matrix';

  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const [form, setForm] = useState(() => ({
    firstName: draft?.firstName || user?.firstName || '',
    lastName: draft?.lastName || user?.lastName || '',
    ageConfirmed18: Boolean(draft?.ageConfirmed18 || profile?.ageConfirmed18),
    timezone: draft?.timezone || profile?.timezone || getDefaultTimezone(),
    language: draft?.language || profile?.language || 'en',
  }));
  const [consents, setConsents] = useState(() => ({
    terms: Boolean(draft?.consents?.terms),
    privacy: Boolean(draft?.consents?.privacy),
    chatAnalysis: draft?.consents?.chatAnalysis ?? true,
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
            firstName: form.firstName,
            lastName: form.lastName,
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
  }, [form.firstName, form.lastName, form.ageConfirmed18, form.timezone, form.language, consents]);

  useEffect(() => {
    if (user?.firstName && !form.firstName) {
      setForm((prev) => ({
        ...prev,
        firstName: prev.firstName || user.firstName || '',
        lastName: prev.lastName || user.lastName || '',
      }));
    }
  }, [user?.firstName, user?.lastName, form.firstName]);

  useEffect(() => {
    if (isSignedIn && profile?.onboardingCompletedAt) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(DRAFT_KEY);
        }
      } catch {
        // ignore
      }
      navigate(redirectTo, { replace: true });
    }
  }, [isSignedIn, profile?.onboardingCompletedAt, navigate, redirectTo]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const validateAll = () => {
    const nextErrors = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'First name is required';
    if (!form.timezone.trim()) nextErrors.timezone = 'Timezone is required';
    if (!form.ageConfirmed18) {
      nextErrors.ageConfirmed18 = 'You must confirm you are 18 years or older';
    }
    if (!consents.terms) nextErrors.terms = 'Terms acceptance is required';
    if (!consents.privacy) nextErrors.privacy = 'Privacy Policy acceptance is required';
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

      const displayName = `${form.firstName} ${form.lastName}`.trim() || 'Seeker';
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
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = err?.message || 'Could not complete onboarding. Please try again.';
      setErrors({ submit: msg });
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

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
          <div
            style={{
              width: '100%',
              maxWidth: 680,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '4px 0',
            }}
          >
            <img
              src="/consciousness-computing.png"
              alt="Consciousness Computing"
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                filter: 'invert(1) hue-rotate(180deg) contrast(1.12) brightness(1.06)',
                mixBlendMode: 'screen',
                animation: 'reveal-left-to-right 2.8s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              }}
            />
          </div>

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
            {/* 1. Clerk Sign-In / Account Status */}
            <div
              style={{
                paddingBottom: 12,
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {isSignedIn ? (
                <div className="register-verified-badge" style={{ margin: 0, width: '100%' }}>
                  ✓ Signed In: {user?.email || user?.fullName}
                </div>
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
                    style={{ width: '100%', marginTop: 0 }}
                    onClick={() => openAuthModal('signup')}
                  >
                    Sign Up with Clerk
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '4px 8px',
                      color: '#bae6fd',
                      fontSize: 12.5,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Already have an account? Sign In
                  </button>
                </>
              )}
            </div>

            {/* 2. Profile Fields */}
            <div className="register-name-row">
              <InputField
                label="FIRST NAME"
                value={form.firstName}
                onChangeText={(v) => updateField('firstName', v)}
                placeholder="Your first name"
                error={errors.firstName}
              />
              <InputField
                label="LAST NAME"
                value={form.lastName}
                onChangeText={(v) => updateField('lastName', v)}
                placeholder="Optional"
                error={errors.lastName}
              />
            </div>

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

              <div style={{ flex: '1 1 160px' }}>
                <InputField
                  label="TIMEZONE"
                  value={form.timezone}
                  onChangeText={(v) => updateField('timezone', v)}
                  placeholder="Asia/Kolkata"
                  error={errors.timezone}
                />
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
                  onChange={(e) => setConsents((c) => ({ ...c, chatAnalysis: e.target.checked }))}
                  style={{ marginTop: 2 }}
                />
                <span>
                  Update my Life Dashboard using my chats (Optional; toggle anytime in User Profile)
                </span>
              </label>
            </div>

            {errors.submit && (
              <span className="input-field-error-text">⚠ {errors.submit}</span>
            )}

            {/* 4. Single Enter CTA (shown once signed in) */}
            {isSignedIn && (
              <button
                type="submit"
                className="register-primary-btn"
                disabled={saving}
                style={{ marginTop: 2 }}
              >
                {saving ? 'Entering Kaal Quant...' : 'Enter Kaal Quant →'}
              </button>
            )}
          </form>
        </div>

        <p
          style={{
            margin: 0,
            textAlign: 'center',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'rgba(186, 230, 253, 0.55)',
          }}
        >
          Consciousness Computing via Spiritual AI
        </p>
      </div>
    </UniverseConstellationBg>
  );
}
