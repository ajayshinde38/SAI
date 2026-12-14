import React from 'react';
import { useSplashReady } from '../App';
import BrandMark from './BrandMark';

const MOVIE_STAGES = [
  {
    id: 'energy-icon',
    clip: 'inset(77% 96.2% 0% 0%)',
    delay: '0.2s',
    duration: '0.55s',
    anim: 'movie-stage-fade',
  },
  {
    id: 'energy-text',
    clip: 'inset(58% 90.5% 11% 2.8%)',
    delay: '0.65s',
    duration: '0.65s',
    anim: 'movie-wipe-ltr',
  },
  // 2. Film reel starts & sweeps smoothly box by box (1.3s -> 3.8s)
  {
    id: 'filmstrip',
    clip: 'inset(26% 47% 27% 6.5%)',
    delay: '1.3s',
    duration: '2.5s',
    anim: 'movie-wipe-ltr',
  },
  // 3. As music rises in the reel -> Space text & 3D cube appear
  {
    id: 'space',
    clip: 'inset(0% 78% 72% 4%)',
    delay: '2.15s',
    duration: '0.75s',
    anim: 'movie-wipe-ltr',
  },
  // 4. As music dips in the reel -> Time & gravity appear
  {
    id: 'time',
    clip: 'inset(72% 76% 0% 10%)',
    delay: '2.85s',
    duration: '0.85s',
    anim: 'movie-stage-fade',
  },
  // 5. Consciousness heading on top
  {
    id: 'consciousness-title',
    clip: 'inset(0% 54% 74% 21%)',
    delay: '4.1s',
    duration: '0.75s',
    anim: 'movie-wipe-ltr',
  },
  // 6. Three-faced Consciousness icon
  {
    id: 'consciousness-faces',
    clip: 'inset(5% 37% 36% 46%)',
    delay: '4.85s',
    duration: '0.9s',
    anim: 'movie-wipe-ltr',
  },
  // 7. Computing heading on top
  {
    id: 'computing-title',
    clip: 'inset(0% 10% 74% 62%)',
    delay: '5.75s',
    duration: '0.75s',
    anim: 'movie-wipe-ltr',
  },
  // 8. Thought, AI, Interface, Lightbulb, NFT & Marketplace
  {
    id: 'computing-flow',
    clip: 'inset(24% 0% 29% 59%)',
    delay: '6.5s',
    duration: '1.25s',
    anim: 'movie-wipe-ltr',
  },
];

export default function ConsciousnessDiagram() {
  const splashReady = useSplashReady();

  return (
    <div style={{ width: '100%', maxWidth: 680, margin: '0 auto', position: 'relative' }}>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-10% -6%',
          background:
            'radial-gradient(ellipse 90% 82% at 50% 50%, rgba(2, 3, 7, 0.86) 35%, rgba(2, 3, 7, 0.48) 68%, rgba(2, 3, 7, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
      <div
        key={splashReady ? 'ready' : 'waiting'}
        style={{
          width: '100%',
          position: 'relative',
          zIndex: 1,
          aspectRatio: '946 / 296',
          opacity: splashReady ? 1 : 0,
        }}
      >
        {splashReady && (
          <>
            {MOVIE_STAGES.map((stage) => (
              <div
                key={stage.id}
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: stage.clip,
                }}
              >
                <img
                  src="/consciousness-computing.png"
                  alt={stage.id === 'energy-icon' ? 'Consciousness Computing' : ''}
                  aria-hidden={stage.id !== 'energy-icon'}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    opacity: 0,
                    animation: `${stage.anim} ${stage.duration} cubic-bezier(0.25, 0.1, 0.25, 1) ${stage.delay} forwards`,
                  }}
                />
              </div>
            ))}

            {/* 4b. Crisp white vector Earth + Gravity down-arrows directly under TIME hourglass */}
            <svg
              viewBox="0 0 48 44"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '16%',
                top: '83.5%',
                width: '4.5%',
                height: 'auto',
                transform: 'translateX(-50%)',
                opacity: 0,
                animation: 'movie-stage-fade 0.85s cubic-bezier(0.25, 0.1, 0.25, 1) 2.85s forwards',
                filter: 'drop-shadow(0 0 4px rgba(255, 255, 255, 0.35))',
              }}
            >
              <path d="M12 3v14m0 0l-3.5-3.5M12 17l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M24 7v14m0 0l-3.5-3.5M24 21l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M36 3v14m0 0l-3.5-3.5M36 17l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M6 34a22 22 0 0 1 36 0" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              <path d="M14 35c3-2.5 7-3 10-1.5s6 1.5 10-.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.85" />
            </svg>

            {/* 9. Subtle underline */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '63.5%',
                top: '72.5%',
                width: '31%',
                height: 1.5,
                borderRadius: 999,
                background: 'linear-gradient(90deg, rgba(186, 230, 253, 0.15), rgba(186, 230, 253, 0.55), rgba(186, 230, 253, 0.15))',
                transformOrigin: 'left center',
                opacity: 0,
                animation: 'movie-line-draw 0.75s ease-out 7.75s forwards',
              }}
            />

            {/* 10. Live Kaal Quant icon only (no text) below the underline */}
            <div
              style={{
                position: 'absolute',
                left: '79%',
                top: '76%',
                transform: 'translateX(-50%)',
                opacity: 0,
                animation: 'movie-stage-fade 0.85s ease-out 8.35s forwards',
              }}
            >
              <BrandMark size={42} continuous />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
