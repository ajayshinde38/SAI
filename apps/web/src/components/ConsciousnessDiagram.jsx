import React from 'react';
import BrandMark from './BrandMark';

const MOVIE_STAGES = [
  // 1. Energy (bottom-left bolt + ENERGY)
  {
    id: 'energy',
    clip: 'inset(62% 93% 0% 0%)',
    delay: '0s',
    duration: '0.45s',
  },
  // 2. Filmstrip with music
  {
    id: 'filmstrip',
    clip: 'inset(26% 47% 27% 6%)',
    delay: '0.38s',
    duration: '0.65s',
  },
  // 3. Space with 3D axis cube icon
  {
    id: 'space',
    clip: 'inset(0% 78% 72% 4%)',
    delay: '0.95s',
    duration: '0.45s',
  },
  // 4. Time with bend/hourglass and Earth with gravity down-arrows
  {
    id: 'time-gravity',
    clip: 'inset(72% 76% 0% 10%)',
    delay: '1.35s',
    duration: '0.5s',
  },
  // 5. Consciousness heading & three-faced icon
  {
    id: 'consciousness',
    clip: 'inset(0% 37% 36% 22%)',
    delay: '1.8s',
    duration: '0.55s',
  },
  // 6. Computing heading, Thought, AI, Interface, Lightbulb, NFT & Marketplace
  {
    id: 'computing',
    clip: 'inset(0% 0% 29% 60%)',
    delay: '2.3s',
    duration: '0.65s',
  },
];

export default function ConsciousnessDiagram() {
  return (
    <div
      style={{
        width: '100%',
        maxWidth: 680,
        position: 'relative',
        aspectRatio: '946 / 296',
        margin: '0 auto',
      }}
    >
      {MOVIE_STAGES.map((stage) => (
        <div
          key={stage.id}
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: stage.clip,
            opacity: 0,
            animation: `movie-stage-fade ${stage.duration} cubic-bezier(0.22, 1, 0.36, 1) ${stage.delay} forwards`,
          }}
        >
          <img
            src="/consciousness-computing.png"
            alt={stage.id === 'energy' ? 'Consciousness Computing' : ''}
            aria-hidden={stage.id !== 'energy'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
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
          animation: 'movie-stage-fade 0.5s cubic-bezier(0.22, 1, 0.36, 1) 1.35s forwards',
          filter: 'drop-shadow(0 0 4px rgba(255, 255, 255, 0.35))',
        }}
      >
        {/* 3 downward gravity arrows */}
        <path d="M12 3v14m0 0l-3.5-3.5M12 17l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M24 7v14m0 0l-3.5-3.5M24 21l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M36 3v14m0 0l-3.5-3.5M36 17l3.5-3.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Earth horizon arc below arrows */}
        <path d="M6 34a22 22 0 0 1 36 0" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M14 35c3-2.5 7-3 10-1.5s6 1.5 10-.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.85" />
      </svg>

      {/* 7. Subtle underline */}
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
          animation: 'movie-line-draw 0.55s ease-out 2.85s forwards',
        }}
      />

      {/* 8. Live Kaal Quant icon only (no text) below the underline */}
      <div
        style={{
          position: 'absolute',
          left: '79%',
          top: '76%',
          transform: 'translateX(-50%)',
          opacity: 0,
          animation: 'movie-stage-fade 0.55s ease-out 3.25s forwards',
        }}
      >
        <BrandMark size={42} continuous />
      </div>
    </div>
  );
}
