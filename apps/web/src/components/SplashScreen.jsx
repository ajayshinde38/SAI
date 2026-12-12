import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function SplashScreen({ isOverlay = false, onFinish }) {
  const navigate = useNavigate();
  const [fadingOut, setFadingOut] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const triggeredRef = useRef(false);

  const dismiss = () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    setFadingOut(true);
    const targetRoute = '/soul-matrix';
    setTimeout(() => {
      if (onFinishRef.current) {
        onFinishRef.current(targetRoute);
      } else if (navigateRef.current) {
        navigateRef.current(targetRoute);
      }
    }, 350);
  };

  useEffect(() => {
    const t1 = setTimeout(() => dismiss(), 2200);
    const t2 = setTimeout(() => dismiss(), 3200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handleInteraction = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    dismiss();
  };

  return (
    <div
      className={`splash-wrapper ${fadingOut ? 'splash-fade-out' : ''}`}
      style={{
        backgroundColor: '#000000',
        minHeight: '100dvh',
        width: '100%',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
        opacity: fadingOut ? 0 : 1,
        transform: fadingOut ? 'scale(1.02)' : 'scale(1)',
        pointerEvents: fadingOut ? 'none' : 'auto',
      }}
    >
      <div
        className="splash-container"
        onClick={handleInteraction}
        onTouchEnd={handleInteraction}
        role="button"
        tabIndex={0}
        aria-label="Enter Kaal Quant"
      >
        <div className="splash-centered-content">
          <div className="entry-brand-glass splash-entry-brand">
          <div className="splash-logo-container">
            <img src="/splash_logo.png" alt="Spiritualise AI logo" style={{ width: 'clamp(140px, 26vh, 220px)', height: 'auto', display: 'block' }} />
          </div>

          <div className="splash-text-container">
            <h1 className="splash-title-text">SPIRITUALIZE AI</h1>
            <p className="splash-subtitle-text">Thought Realisation</p>
          </div>
          </div>

          <div className="splash-footer-container">
            <span className="splash-tap-hint">Tap anywhere to continue</span>
          </div>
        </div>
      </div>
    </div>
  );
}
