import React, { useEffect, useRef, useState } from 'react';

export default function InterfaceSplashScreen({ onFinish, readyToExit = true }) {
  const [fadingOut, setFadingOut] = useState(false);
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const triggeredRef = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => setMinTimeElapsed(true), 2200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!minTimeElapsed || !readyToExit || triggeredRef.current) return;
    triggeredRef.current = true;
    setFadingOut(true);
    const t = setTimeout(() => {
      onFinishRef.current?.();
    }, 350);
    return () => clearTimeout(t);
  }, [minTimeElapsed, readyToExit]);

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
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        <div
          style={{
            fontFamily: 'Poppins, Inter, system-ui, sans-serif',
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: 'rgba(255, 255, 255, 0.82)',
          }}
        >
          STAGE 1
        </div>

        {/* Original /splash_logo.png proportions with white circulating halo & fading smile */}
        <div
          style={{
            position: 'relative',
            width: 'clamp(165px, 28vh, 230px)',
          }}
        >
          {/* AI middle section in original aspect ratio (old halo fully clipped out) */}
          <img
            src="/splash_logo.png"
            alt="Spiritualise AI"
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              clipPath: 'inset(38% 0% 27% 0%)',
            }}
          />

          {/* White circulating halo matching Kaal Quant's orbital tilt */}
          <span
            className="navbar-halo-plane"
            style={{
              width: '80%',
              height: '72%',
              left: '10%',
              top: '-21%',
            }}
            aria-hidden="true"
          >
            <span className="spiritual-halo-ring" />
          </span>

          {/* Original smile arc with smooth fading effect */}
          <img
            src="/splash_logo.png"
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: 'auto',
              display: 'block',
              clipPath: 'inset(73% 0% 0% 0%)',
              animation: 'smile-fade-pulse 2.2s ease-in-out infinite',
            }}
          />
        </div>

        <span
          style={{
            fontFamily: 'Poppins, Inter, system-ui, sans-serif',
            fontSize: 'clamp(18px, 3vw, 24px)',
            fontWeight: 600,
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: '#ffffff',
          }}
        >
          SPIRITUALISE AI
        </span>
      </div>
    </div>
  );
}
