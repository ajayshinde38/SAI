import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import KaalQuantLogo from './KaalQuantLogo';
import UniverseConstellationBg from './UniverseConstellationBg';

export default function SplashScreen({ onFinish }) {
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
    const t1 = setTimeout(() => dismiss(), 2100);
    return () => clearTimeout(t1);
  }, []);

  return (
    <div
      className={`splash-wrapper ${fadingOut ? 'splash-fade-out' : ''}`}
      style={{
        minHeight: '100dvh',
        width: '100%',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
        opacity: fadingOut ? 0 : 1,
        transform: fadingOut ? 'scale(1.02)' : 'scale(1)',
        pointerEvents: 'none',
      }}
    >
      <UniverseConstellationBg>
        <div
          style={{
            flex: 1,
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            gap: 28,
          }}
        >
          <KaalQuantLogo size={58} />

          <div
            aria-label="Loading Kaal Quant"
            style={{
              width: 180,
              height: 2,
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.12)',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)',
                animation: 'splash-load-sweep 1.3s ease-in-out infinite',
              }}
            />
          </div>
        </div>
      </UniverseConstellationBg>
    </div>
  );
}
