import React from 'react';
import { useSplashReady } from '../App';
import BrandMark from './BrandMark';

const MOVIE_STAGES = [
  // 1a. Energy thunder icon first
  {
    id: 'energy-icon',
    clip: 'inset(77% 96.2% 0% 0%)',
    delay: '0.15s',
    duration: '0.55s',
    anim: 'movie-stage-fade',
  },
  // 1b. ENERGY text right after
  {
    id: 'energy-text',
    clip: 'inset(58% 90.5% 11% 2.8%)',
    delay: '0.65s',
    duration: '0.65s',
    anim: 'movie-wipe-ltr',
  },
  // 2. Filmstrip with music sweeping left-to-right like a film
  {
    id: 'filmstrip',
    clip: 'inset(26% 47% 27% 6.5%)',
    delay: '1.3s',
    duration: '1.45s',
    anim: 'movie-wipe-ltr',
  },
  // 3. Space with 3D axis cube icon
  {
    id: 'space',
    clip: 'inset(0% 78% 72% 4%)',
    delay: '2.7s',
    duration: '0.8s',
    anim: 'movie-wipe-ltr',
  },
  // 4. Time with bend/hourglass
  {
    id: 'time',
    clip: 'inset(72% 76% 0% 10%)',
    delay: '3.45s',
    duration: '0.9s',
    anim: 'movie-stage-fade',
  },
  // 5. Consciousness heading on top
  {
    id: 'consciousness-title',
    clip: 'inset(0% 54% 74% 21%)',
    delay: '4.35s',
    duration: '0.75s',
    anim: 'movie-wipe-ltr',
  },
  // 6. Consciousness three-faced icon & curved label
  {
    id: 'consciousness-faces',
    clip: 'inset(5% 37% 36% 46%)',
    delay: '5.05s',
    duration: '0.9s',
    anim: 'movie-wipe-ltr',
  },
  // 7. Computing heading on top
  {
    id: 'computing-title',
    clip: 'inset(0% 10% 74% 62%)',
    delay: '5.95s',
    duration: '0.75s',
    anim: 'movie-wipe-ltr',
  },
  // 8. Thought, AI, Interface, Lightbulb, NFT & Marketplace
  {
    id: 'computing-flow',
    clip: 'inset(24% 0% 29% 59%)',
    delay: '6.65s',
    duration: '1.25s',
    anim: 'movie-wipe-ltr',
  },
];

export default function ConsciousnessDiagram() {
  const splashReady = useSplashReady();

  return (
    <div
      key={splashReady ? 'ready' : 'waiting'}
      style={{
        width: '100%',
        maxWidth: 680,
        position: 'relative',
        aspectRatio: '946 / 296',
        margin: '0 auto',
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
                  animation: `${stage.anim} ${stage.duration} cubic-bezier(0.22, 1, 0.36, 1) ${stage.delay} forwards`,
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
              animation: 'movie-stage-fade 0.9s cubic-bezier(0.22, 1, 0.36, 1) 3.45s forwards',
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
              animation: 'movie-line-draw 0.75s ease-out 7.85s forwards',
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
              animation: 'movie-stage-fade 0.85s ease-out 8.55s forwards',
            }}
          >
            <BrandMark size={42} continuous />
          </div>
        </>
      )}
    </div>
  );
}
