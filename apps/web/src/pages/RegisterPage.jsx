import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { InputField, StepIndicator } from '../components/FormControls';
import ToastBanner from '../components/ToastBanner';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';

const DRAFT_KEY = '@sai_onboarding_draft';
const CONSENT_VERSION = '2026-12';

const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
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

  const [step, setStep] = useState(() => (typeof draft?.step === 'number' ? draft.step : 0));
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

  // Persist wizard progress if user leaves mid-onboarding
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage && step < 3) {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            step,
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
  }, [step, form.firstName, form.lastName, form.ageConfirmed18, form.timezone, form.language, consents]);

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
    if (isSignedIn && profile?.onboardingCompletedAt && step < 3) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(DRAFT_KEY);
        }
      } catch {
        // ignore
      }
      navigate(redirectTo, { replace: true });
    }
  }, [isSignedIn, profile?.onboardingCompletedAt, step, navigate, redirectTo]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const goToStep = (nextStep) => {
    setErrors({});
    setStep(nextStep);
  };

  const validateStep0 = () => {
    const nextErrors = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'First name is required';
    if (!form.ageConfirmed18) {
      nextErrors.ageConfirmed18 = 'You must confirm you are 18 years or older to use SAI';
    }
    if (!form.timezone.trim()) nextErrors.timezone = 'Timezone is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleStep0Continue = () => {
    if (validateStep0()) {
      goToStep(1);
    }
  };

  const handleCompleteOnboarding = async () => {
    const nextErrors = {};
    if (!consents.terms) nextErrors.terms = 'Terms acceptance is required';
    if (!consents.privacy) nextErrors.privacy = 'Privacy Policy acceptance is required';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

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
      goToStep(3);
    } catch (err) {
      const msg = err?.message || 'Could not complete onboarding. Please try again.';
      setErrors({ submit: msg });
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuroraBackground>
      <ToastBanner message={toastMsg} />
      <div className="register-container">
        <div className="register-header">
          <img src="/logo.png" alt="Kaal Quant Logo" className="register-logo-img" />
          <h1 className="register-header-title">KAAL QUANT</h1>
          <span className="register-header-divider">— ✦ —</span>
          <p className="register-header-subtitle">Begin Within</p>
        </div>

        <StepIndicator currentStep={step} totalSteps={4} />

        {step === 0 && (
          <div style={{ width: '100%' }}>
            <h2 className="register-step-title">Begin Your Journey</h2>
            <p className="register-step-subtitle">
              &quot;Know thyself&quot; — the first step to transformation
            </p>
            <div className="register-form-card">
              <div className="register-name-row">
                <InputField
                  label="✧ FIRST NAME"
                  value={form.firstName}
                  onChangeText={(v) => updateField('firstName', v)}
                  placeholder="Your first name"
                  error={errors.firstName}
                />
                <InputField
                  label="✧ LAST NAME"
                  value={form.lastName}
                  onChangeText={(v) => updateField('lastName', v)}
                  placeholder="Optional"
                  error={errors.lastName}
                />
              </div>

              <InputField
                label="🌐 TIMEZONE"
                value={form.timezone}
                onChangeText={(v) => updateField('timezone', v)}
                placeholder="Asia/Kolkata"
                error={errors.timezone}
              />

              <div className="gender-picker-container">
                <label className="gender-picker-label">✦ PREFERRED LANGUAGE</label>
                <div className="gender-options-row">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`gender-option-btn ${form.language === opt.id ? 'selected' : ''}`}
                      onClick={() => updateField('language', opt.id)}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  marginTop: 14,
                  fontSize: 13,
                  color: '#e5e7eb',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={form.ageConfirmed18}
                  onChange={(e) => updateField('ageConfirmed18', e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>I confirm I am 18 years or older.</span>
              </label>
              {errors.ageConfirmed18 && (
                <span className="input-field-error-text">⚠ {errors.ageConfirmed18}</span>
              )}
            </div>
            <button className="register-primary-btn" onClick={handleStep0Continue}>
              Continue →
            </button>
            {!isSignedIn && (
              <div style={{ marginTop: 14, textAlign: 'center' }}>
                <button
                  type="button"
                  className="register-secondary-btn"
                  onClick={() => openAuthModal('signin')}
                >
                  Already have an account? Sign In
                </button>
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div style={{ width: '100%' }}>
            <h2 className="register-step-title">Sign In or Create Account</h2>
            <p className="register-step-subtitle">
              Secured by Clerk — verify your email or continue with your account
            </p>
            <div className="register-form-card">
              {isSignedIn ? (
                <div style={{ textAlign: 'center', padding: '12px 0' }}>
                  <div className="register-verified-badge">
                    ✓ Signed In: {user?.email || user?.fullName}
                  </div>
                  <button
                    className="register-primary-btn"
                    onClick={() => goToStep(2)}
                    style={{ marginTop: 16 }}
                  >
                    Continue to Consents →
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {!isClerkAuthActive && (
                    <p style={{ fontSize: 12, color: '#fbbf24', margin: 0, textAlign: 'center' }}>
                      Add <code>VITE_CLERK_PUBLISHABLE_KEY</code> to <code>.env</code> to enable Clerk sign-up/sign-in.
                    </p>
                  )}
                  <button
                    type="button"
                    className="register-primary-btn"
                    onClick={() => openAuthModal('signup')}
                  >
                    Create Account with Clerk →
                  </button>
                  <button
                    type="button"
                    className="register-secondary-btn"
                    style={{ marginTop: 0 }}
                    onClick={() => openAuthModal('signin')}
                  >
                    Already have an account? Sign In
                  </button>
                </div>
              )}
            </div>
            <button className="register-back-btn" onClick={() => goToStep(0)}>
              ← Back
            </button>
          </div>
        )}

        {step === 2 && (
          <div style={{ width: '100%' }}>
            <h2 className="register-step-title">Privacy &amp; Consents</h2>
            <p className="register-step-subtitle">
              You stay in full control of your data and insights
            </p>
            <div className="register-form-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ display: 'flex', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.terms}
                  onChange={(e) => setConsents((c) => ({ ...c, terms: e.target.checked }))}
                />
                <span>
                  I accept the{' '}
                  <a href="/terms" target="_blank" rel="noreferrer" style={{ color: '#00e5ff', textDecoration: 'underline' }}>
                    Terms of Service
                  </a>{' '}
                  (Required)
                </span>
              </label>
              {errors.terms && <span className="input-field-error-text">⚠ {errors.terms}</span>}

              <label style={{ display: 'flex', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.privacy}
                  onChange={(e) => setConsents((c) => ({ ...c, privacy: e.target.checked }))}
                />
                <span>
                  I accept the{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer" style={{ color: '#00e5ff', textDecoration: 'underline' }}>
                    Privacy Policy
                  </a>{' '}
                  (Required)
                </span>
              </label>
              {errors.privacy && <span className="input-field-error-text">⚠ {errors.privacy}</span>}

              <label style={{ display: 'flex', gap: 10, fontSize: 13, color: '#e5e7eb', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consents.chatAnalysis}
                  onChange={(e) => setConsents((c) => ({ ...c, chatAnalysis: e.target.checked }))}
                />
                <span>
                  Allow SAI to analyze my conversations to build my Life Dashboard (Optional; can be
                  revoked anytime in Settings)
                </span>
              </label>

              <p style={{ fontSize: 11, color: '#9ca3af', lineHeight: 1.5, margin: '4px 0 0' }}>
                SAI is a Consciousness Computing guide for self-reflection — not a licensed
                therapist, medical device, or clinical diagnosis tool.
              </p>

              {errors.submit && (
                <span className="input-field-error-text">⚠ {errors.submit}</span>
              )}

              <button
                className="register-primary-btn"
                onClick={handleCompleteOnboarding}
                disabled={saving}
                style={{ marginTop: 8 }}
              >
                {saving ? 'Saving Preferences...' : 'Complete Onboarding →'}
              </button>
            </div>
            <button className="register-back-btn" onClick={() => goToStep(1)}>
              ← Back
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="register-success-container">
            <span className="register-success-symbol">☽</span>
            <span className="register-lotus-icon">✦ ⬟ ✦</span>
            <h2 className="register-success-title">Welcome, {form.firstName || 'Seeker'}</h2>
            <p className="register-success-subtitle">Your journey of self-discovery begins now</p>

            <div className="register-success-card">
              <div className="register-success-row">
                <span className="register-success-label">Name</span>
                <span className="register-success-value">
                  {`${form.firstName} ${form.lastName}`.trim() || 'Seeker'}
                </span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Language</span>
                <span className="register-success-value">{form.language}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Timezone</span>
                <span className="register-success-value">{form.timezone}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Dashboard Analysis</span>
                <span className="register-success-verified">
                  {consents.chatAnalysis ? '✓ Enabled' : 'Disabled'}
                </span>
              </div>
            </div>

            <button
              className="register-primary-btn"
              onClick={() => navigate('/soul-matrix')}
            >
              Proceed to Life on Dashboard →
            </button>
          </div>
        )}
      </div>
    </AuroraBackground>
  );
}
