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
    }, 3000);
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
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            marginBottom: 4,
          }}
        >
          <span
            style={{
              fontFamily: 'Poppins, Inter, system-ui, sans-serif',
              fontSize: 10.5,
              fontWeight: 600,
              letterSpacing: '0.36em',
              textTransform: 'uppercase',
              color: 'rgba(255, 255, 255, 0.62)',
            }}
          >
            STAGE 1
          </span>

          <span
            aria-hidden="true"
            style={{
              width: 28,
              height: 1,
              background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent)',
            }}
          />

          <p
            style={{
              margin: 0,
              textAlign: 'center',
              fontFamily: 'Poppins, Inter, system-ui, sans-serif',
              fontStyle: 'italic',
              fontSize: 15,
              fontWeight: 400,
              letterSpacing: '0.08em',
              color: 'rgba(255, 255, 255, 0.94)',
              textShadow: '0 0 14px rgba(255, 255, 255, 0.24)',
            }}
          >
            Thought Realisation
          </p>
        </div>

        {/* Original /splash_logo.png proportions with white circulating halo & fading smile */}
        <div
          style={{
            position: 'relative',
            width: 'clamp(165px, 28vh, 230px)',
          }}
        >
          {/* AI + smile in original aspect ratio (no effect on smile) */}
          <img
            src="/splash_logo.png"
            alt="Spiritualise AI"
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              clipPath: 'inset(37% 0% 0% 0%)',
            }}
          />

          {/* White halo rotating horizontally once on entry */}
          <span
            className="navbar-halo-plane"
            style={{
              width: '78%',
              height: '72%',
              left: '11%',
              top: '-14%',
            }}
            aria-hidden="true"
          >
            <span className="spiritual-halo-ring" />
          </span>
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
