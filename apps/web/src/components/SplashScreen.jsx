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
    const t1 = setTimeout(() => dismiss(), 2400);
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
            position: 'relative',
          }}
        >
          <KaalQuantLogo size={188} subtitle="Consciousness Computing via Spiritual AI" />
        </div>
      </UniverseConstellationBg>
    </div>
  );
}
