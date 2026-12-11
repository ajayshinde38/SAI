import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { InputField, OtpInput, StepIndicator } from '../components/FormControls';
import ToastBanner from '../components/ToastBanner';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { isSupabaseAuthConfigured, supabaseAuth } from '../lib/supabase';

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
  const { isSignedIn, user, profile, refreshProfile, openAuthModal } = useAppAuth();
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
    email: draft?.email || user?.email || '',
    password: '',
  }));
  const [consents, setConsents] = useState(() => ({
    terms: Boolean(draft?.consents?.terms),
    privacy: Boolean(draft?.consents?.privacy),
    chatAnalysis: draft?.consents?.chatAnalysis ?? true,
  }));
  const [authMode, setAuthMode] = useState('otp'); // 'otp' | 'password'
  const [otpValue, setOtpValue] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [errors, setErrors] = useState({});

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Persist wizard progress if user leaves mid-onboarding (never stores password)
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
            email: form.email,
            consents,
          })
        );
      }
    } catch {
      // ignore
    }
  }, [step, form.firstName, form.lastName, form.ageConfirmed18, form.timezone, form.language, form.email, consents]);

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (user?.email && !form.email) {
      setForm((prev) => ({ ...prev, email: user.email }));
    }
  }, [user?.email, form.email]);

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

  const handleSendOtp = async () => {
    const cleanEmail = form.email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrors({ email: 'Enter a valid email address' });
      return;
    }
    if (!isSupabaseAuthConfigured || !supabaseAuth) {
      setErrors({
        email: 'Supabase Auth is not configured. Use Dev Mode or configure VITE_SUPABASE_URL.',
      });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const { error } = await supabaseAuth.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: { display_name: `${form.firstName} ${form.lastName}`.trim() || 'Seeker' },
        },
      });
      if (error) throw error;
      setOtpSent(true);
      setCountdown(30);
      setOtpValue('');
      showToast(`Verification code / magic link sent to ${cleanEmail}`);
    } catch (err) {
      setErrors({ email: err?.message || 'Failed to send verification code' });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!supabaseAuth) return;
    setSaving(true);
    setErrors({});
    try {
      const { error } = await supabaseAuth.auth.verifyOtp({
        email: form.email.trim(),
        token: otpValue.trim(),
        type: 'email',
      });
      if (error) throw error;
      await refreshProfile();
      goToStep(2);
    } catch (err) {
      setErrors({ otp: err?.message || 'Invalid or expired OTP' });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordAuth = async () => {
    const cleanEmail = form.email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrors({ email: 'Enter a valid email address' });
      return;
    }
    if (!form.password || form.password.length < 6) {
      setErrors({ password: 'Password must be at least 6 characters' });
      return;
    }
    if (!isSupabaseAuthConfigured || !supabaseAuth) {
      setErrors({ email: 'Supabase Auth is not configured.' });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const displayName = `${form.firstName} ${form.lastName}`.trim() || 'Seeker';
      const { data, error } = await supabaseAuth.auth.signUp({
        email: cleanEmail,
        password: form.password,
        options: { data: { display_name: displayName } },
      });
      if (error) {
        const signIn = await supabaseAuth.auth.signInWithPassword({
          email: cleanEmail,
          password: form.password,
        });
        if (signIn.error) throw signIn.error;
      } else if (!data.session) {
        showToast(`Confirmation email sent to ${cleanEmail}. Verify your inbox to continue.`);
        return;
      }
      await refreshProfile();
      goToStep(2);
    } catch (err) {
      setErrors({ email: err?.message || 'Authentication failed' });
    } finally {
      setSaving(false);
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
      setErrors({ submit: err?.message || 'Could not complete onboarding. Please try again.' });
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
            <h2 className="register-step-title">Verify Your Email</h2>
            <p className="register-step-subtitle">
              The written word carries the soul&apos;s intention
            </p>
            <div className="register-form-card">
              {isSignedIn ? (
                <div style={{ textAlign: 'center', padding: '12px 0' }}>
                  <div className="register-verified-badge">✓ Signed In: {user?.email}</div>
                  <button
                    className="register-primary-btn"
                    onClick={() => goToStep(2)}
                    style={{ marginTop: 16 }}
                  >
                    Continue to Consents →
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                    <button
                      type="button"
                      className="register-secondary-btn"
                      style={{
                        flex: 1,
                        marginTop: 0,
                        borderColor: authMode === 'otp' ? '#00e5ff' : undefined,
                      }}
                      onClick={() => setAuthMode('otp')}
                    >
                      Email OTP / Link
                    </button>
                    <button
                      type="button"
                      className="register-secondary-btn"
                      style={{
                        flex: 1,
                        marginTop: 0,
                        borderColor: authMode === 'password' ? '#00e5ff' : undefined,
                      }}
                      onClick={() => setAuthMode('password')}
                    >
                      Email &amp; Password
                    </button>
                  </div>

                  <InputField
                    label="✉ EMAIL ADDRESS"
                    value={form.email}
                    onChangeText={(v) => updateField('email', v)}
                    placeholder="you@example.com"
                    error={errors.email}
                  />

                  {authMode === 'otp' ? (
                    <>
                      <button
                        className="register-secondary-btn"
                        onClick={handleSendOtp}
                        disabled={saving || (otpSent && countdown > 0)}
                      >
                        {otpSent
                          ? countdown > 0
                            ? `Resend in ${countdown}s`
                            : 'Resend OTP'
                          : 'Send Verification Code'}
                      </button>

                      {otpSent && (
                        <div>
                          <p
                            style={{
                              textAlign: 'center',
                              fontSize: 12,
                              color: '#aaa',
                              marginTop: 16,
                            }}
                          >
                            Enter 6-digit email verification code
                          </p>
                          <OtpInput value={otpValue} onChange={setOtpValue} />
                          {errors.otp && (
                            <p style={{ color: '#ff4d4d', textAlign: 'center', fontSize: 12 }}>
                              ⚠ {errors.otp}
                            </p>
                          )}
                          <button
                            className="register-primary-btn"
                            onClick={handleVerifyOtp}
                            disabled={saving || otpValue.length < 6}
                          >
                            {saving ? 'Verifying...' : 'Verify ✓'}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <InputField
                        label="🔒 PASSWORD"
                        type="password"
                        value={form.password}
                        onChangeText={(v) => updateField('password', v)}
                        placeholder="•••••••• (Min 6 characters)"
                        error={errors.password}
                      />
                      <button
                        className="register-primary-btn"
                        onClick={handlePasswordAuth}
                        disabled={saving}
                        style={{ marginTop: 16 }}
                      >
                        {saving ? 'Please wait...' : 'Continue with Password →'}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="register-secondary-btn"
                    onClick={() => openAuthModal('signin')}
                    style={{ marginTop: 12 }}
                  >
                    Already have an account? Sign In
                  </button>
                </>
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
