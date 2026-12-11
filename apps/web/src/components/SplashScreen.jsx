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
          <div className="splash-logo-container">
            <img
              src="/splash_logo.png"
              alt="Spiritualize AI Logo"
              className="splash-logo-img"
            />
          </div>

          <div className="splash-text-container">
            <h1 className="splash-title-text">SPIRITUALIZE AI</h1>
            <p className="splash-subtitle-text">Thought Realisation</p>
          </div>

          <div className="splash-footer-container">
            <div className="splash-wave-row">
              <div className="splash-wave-item">
                <svg height="30" width="24" viewBox="0 0 28 35">
                  <path
                    d="M 6 8 L 20 17.5 L 6 27"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="splash-wave-item">
                <svg height="30" width="24" viewBox="0 0 28 35">
                  <path
                    d="M 6 8 L 20 17.5 L 6 27"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="splash-wave-item">
                <svg height="30" width="24" viewBox="0 0 28 35">
                  <path
                    d="M 22 8 L 8 17.5 L 22 27"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="splash-wave-item">
                <svg height="42" width="14" viewBox="0 0 16 48">
                  <path
                    d="M 3 3 H 12 V 45 H 3"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  />
                </svg>
              </div>
              <div className="splash-wave-item">
                <svg height="30" width="24" viewBox="0 0 28 35">
                  <path
                    d="M 6 8 L 20 17.5 L 6 27"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
            <span className="splash-tap-hint">Tap anywhere to continue</span>
          </div>
        </div>
      </div>
    </div>
  );
}
