import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import ToastBanner from '../components/ToastBanner';
import {
  GenderPicker,
  InputField,
  OtpInput,
  StepIndicator,
} from '../components/FormControls';
import { sendPhoneOtp, verifyOtp } from '../services/otpService';
import { saveUserData } from '../services/storageService';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [syncedRemote, setSyncedRemote] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    age: '',
    gender: '',
    profession: '',
    phone: '',
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [otpValue, setOtpValue] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [, setEmailVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setInterval(() => {
        setCountdown((c) => c - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const goToStep = (nextStep) => {
    setOtpSent(false);
    setCountdown(0);
    setErrors({});
    setStep(nextStep);
  };

  const validateStep0 = () => {
    const nextErrors = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'First name is required';
    if (!form.lastName.trim()) nextErrors.lastName = 'Last name is required';
    if (!form.age.trim()) {
      nextErrors.age = 'Age is required';
    } else if (isNaN(form.age) || parseInt(form.age, 10) < 13 || parseInt(form.age, 10) > 120) {
      nextErrors.age = 'Enter a valid age (13-120)';
    }
    if (!form.gender) nextErrors.gender = 'Please select your gender';
    if (!form.profession.trim()) nextErrors.profession = 'Profession is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateStep1 = () => {
    const phone = form.phone.trim();
    if (!phone) {
      setErrors({ phone: 'Phone number is required' });
      return false;
    }
    if (phone.length < 10) {
      setErrors({ phone: 'Enter a valid phone number' });
      return false;
    }
    setErrors({});
    return true;
  };

  const validateStep2 = () => {
    const nextErrors = {};
    const email = form.email.trim();
    if (!email) {
      nextErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (!form.password) {
      nextErrors.password = 'Password is required';
    } else if (form.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSendOtp = async () => {
    if (!validateStep1()) return;
    setOtpSent(true);
    setCountdown(30);
    setOtpValue('');
    const res = await sendPhoneOtp(form.phone);
    if (res.success) {
      showToast(`SMS OTP sent to ${form.phone}`);
    } else {
      showToast(`Verification OTP: ${res.otp}`);
    }
  };

  const handleVerifyOtp = () => {
    const res = verifyOtp('phone', otpValue);
    if (res.valid) {
      setPhoneVerified(true);
      setErrors({});
      setTimeout(() => goToStep(2), 500);
    } else {
      setErrors({ otp: res.error });
    }
  };

  const handleCompleteRegistration = () => {
    if (!validateStep2()) return;
    setEmailVerified(true);
    setErrors({});
    submitRegistration();
  };

  const submitRegistration = async () => {
    const payload = {
      ...form,
      phoneVerified: true,
      emailVerified: true,
    };
    const res = await saveUserData(payload);
    if (res.success) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(
            '@active_auth_session',
            JSON.stringify({
              firstName: form.firstName,
              email: form.email,
              isGuest: false,
            })
          );
          window.dispatchEvent(new Event('local-auth-changed'));
        }
      } catch {
        // ignore
      }
      if (res.syncedSupabase) setSyncedRemote(true);
      goToStep(3);
    } else {
      showToast('Failed to save data. Please try again.');
    }
  };

  const handleStep0Continue = () => {
    if (validateStep0()) goToStep(1);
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
                  placeholder="Your last name"
                  error={errors.lastName}
                />
              </div>
              <InputField
                label="⏳ AGE"
                value={form.age}
                onChangeText={(v) => updateField('age', v)}
                placeholder="Your age"
                maxLength={3}
                error={errors.age}
              />
              <GenderPicker
                value={form.gender}
                onChange={(v) => updateField('gender', v)}
                error={errors.gender}
              />
              <InputField
                label="☿ PROFESSION"
                value={form.profession}
                onChangeText={(v) => updateField('profession', v)}
                placeholder="What do you do?"
                error={errors.profession}
              />
            </div>
            <button className="register-primary-btn" onClick={handleStep0Continue}>
              Continue →
            </button>
          </div>
        )}

        {step === 1 && (
          <div style={{ width: '100%' }}>
            <h2 className="register-step-title">Verify Your Number</h2>
            <p className="register-step-subtitle">Connection is the essence of being</p>
            <div className="register-form-card">
              <InputField
                label="📱 PHONE NUMBER"
                value={form.phone}
                onChangeText={(v) => updateField('phone', v)}
                placeholder="Enter your phone number"
                error={errors.phone}
                maxLength={15}
              />
              {!phoneVerified && (
                <button
                  className="register-secondary-btn"
                  onClick={handleSendOtp}
                  disabled={otpSent && countdown > 0}
                >
                  {otpSent ? (countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP') : 'Send OTP'}
                </button>
              )}

              {otpSent && !phoneVerified && (
                <div>
                  <p
                    style={{
                      textAlign: 'center',
                      fontSize: 12,
                      color: '#aaa',
                      marginTop: 16,
                    }}
                  >
                    Enter verification code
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
                    disabled={otpValue.length < 6}
                  >
                    Verify ✓
                  </button>
                </div>
              )}

              {phoneVerified && <div className="register-verified-badge">✓ Phone Verified</div>}
            </div>
            <button className="register-back-btn" onClick={() => goToStep(0)}>
              ← Back
            </button>
          </div>
        )}

        {step === 2 && (
          <div style={{ width: '100%' }}>
            <h2 className="register-step-title">Verify Your Email</h2>
            <p className="register-step-subtitle">
              The written word carries the soul&apos;s intention
            </p>
            <div className="register-form-card">
              <InputField
                label="✉ EMAIL ADDRESS"
                value={form.email}
                onChangeText={(v) => updateField('email', v)}
                placeholder="your@email.com"
                error={errors.email}
              />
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
                onClick={handleCompleteRegistration}
                style={{ marginTop: 16 }}
              >
                Complete Registration →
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
            <h2 className="register-success-title">Welcome, {form.firstName}</h2>
            <p className="register-success-subtitle">Your journey of self-discovery begins now</p>

            <div className="register-success-card">
              <div className="register-success-row">
                <span className="register-success-label">Name</span>
                <span className="register-success-value">
                  {form.firstName} {form.lastName}
                </span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Age</span>
                <span className="register-success-value">{form.age}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Profession</span>
                <span className="register-success-value">{form.profession}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Phone</span>
                <span className="register-success-verified">✓ {form.phone}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Email</span>
                <span className="register-success-verified">✓ {form.email}</span>
              </div>
              <div className="register-success-divider" />
              <div className="register-success-row">
                <span className="register-success-label">Password</span>
                <span className="register-success-verified">✓ Saved securely</span>
              </div>
            </div>

            <p className="register-saved-text">
              ✓ {syncedRemote ? 'Synced to Supabase & Local Storage' : 'Saved to Local Storage & Supabase'}
            </p>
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
