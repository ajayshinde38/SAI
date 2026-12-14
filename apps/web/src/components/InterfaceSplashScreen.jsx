import React, { useEffect, useRef, useState } from 'react';

export default function InterfaceSplashScreen({ onFinish }) {
  const [fadingOut, setFadingOut] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const triggeredRef = useRef(false);

  useEffect(() => {
    const t1 = setTimeout(() => {
      if (triggeredRef.current) return;
      triggeredRef.current = true;
      setFadingOut(true);
      setTimeout(() => {
        onFinishRef.current?.();
      }, 350);
    }, 2000);
    return () => clearTimeout(t1);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999998,
        backgroundColor: '#000000',
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
        opacity: fadingOut ? 0 : 1,
        transform: fadingOut ? 'scale(1.02)' : 'scale(1)',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 'max(28px, env(safe-area-inset-top, 28px))',
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: 'Poppins, Inter, system-ui, sans-serif',
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: '0.28em',
          textTransform: 'uppercase',
          color: 'rgba(255, 255, 255, 0.78)',
        }}
      >
        STAGE 1
      </div>

      <img
        src="/splash_logo.png"
        alt="Spiritualise AI"
        style={{
          width: 'clamp(160px, 28vh, 240px)',
          height: 'auto',
          display: 'block',
        }}
      />
    </div>
  );
}
