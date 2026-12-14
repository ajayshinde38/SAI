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
    }, 2200);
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
          color: 'rgba(255, 255, 255, 0.8)',
        }}
      >
        STAGE 1
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        {/* Spiritualise AI Icon: white circulating halo + AI + fading smile */}
        <div
          style={{
            position: 'relative',
            width: 140,
            height: 120,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            className="navbar-halo-plane"
            style={{
              width: '74%',
              height: '74%',
              left: '13%',
              top: '-18%',
            }}
            aria-hidden="true"
          >
            <span className="spiritual-halo-ring" />
          </span>

          <span
            style={{
              fontFamily: 'Poppins, Inter, system-ui, sans-serif',
              fontSize: 64,
              fontWeight: 500,
              letterSpacing: '0.04em',
              color: '#ffffff',
              lineHeight: 1,
              marginTop: 14,
              textShadow: '0 0 18px rgba(255, 255, 255, 0.25)',
            }}
          >
            AI
          </span>

          <svg
            width="92"
            height="24"
            viewBox="0 0 92 24"
            aria-hidden="true"
            style={{
              marginTop: 2,
              animation: 'smile-fade-pulse 2.2s ease-in-out infinite',
            }}
          >
            <path
              d="M 8 5 Q 46 24 84 5"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 5 7 L 11 3 M 81 3 L 87 7"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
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
