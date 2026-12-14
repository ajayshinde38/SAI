import React, { useEffect, useState } from 'react';
import { useSplashReady } from '../App';
import BrandMark from './BrandMark';

const MOVIE_STAGES = [
  {
    id: 'energy-icon',
    clip: 'inset(77% 96.2% 0% 0%)',
    delay: '0.2s',
    duration: '0.6s',
    anim: 'movie-stage-fade',
  },
  {
    id: 'energy-text',
    clip: 'inset(58% 90.5% 11% 2.8%)',
    delay: '0.75s',
    duration: '0.7s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'filmstrip',
    clip: 'inset(26% 47% 27% 6.5%)',
    delay: '1.45s',
    duration: '1.55s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'space',
    clip: 'inset(0% 78% 72% 4%)',
    delay: '2.95s',
    duration: '0.85s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'time',
    clip: 'inset(72% 76% 0% 10%)',
    delay: '3.75s',
    duration: '0.95s',
    anim: 'movie-stage-fade',
  },
  {
    id: 'consciousness-title',
    clip: 'inset(0% 54% 74% 21%)',
    delay: '4.7s',
    duration: '0.8s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'consciousness-faces',
    clip: 'inset(5% 37% 36% 46%)',
    delay: '5.45s',
    duration: '0.95s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'computing-title',
    clip: 'inset(0% 10% 74% 62%)',
    delay: '6.4s',
    duration: '0.8s',
    anim: 'movie-wipe-ltr',
  },
  {
    id: 'computing-flow',
    clip: 'inset(24% 0% 29% 59%)',
    delay: '7.15s',
    duration: '1.3s',
    anim: 'movie-wipe-ltr',
  },
];

const NARRATION_CUES = [
  { atMs: 200, text: 'Everything begins as pure Energy…' },
  { atMs: 1450, text: 'Unfolding frame by frame, like a living melody…' },
  { atMs: 2950, text: 'Across Space, bent by Time and Earth’s Gravity…' },
  { atMs: 4700, text: 'Witnessed by Consciousness — the observer within…' },
  { atMs: 6400, text: 'Translated through Thought, AI, Interface & Value…' },
  { atMs: 8800, text: 'Distilled into Kaal Quant.' },
];

export default function ConsciousnessDiagram() {
  const splashReady = useSplashReady();
  const [captionIndex, setCaptionIndex] = useState(0);

  useEffect(() => {
    if (!splashReady) return;
    setCaptionIndex(0);
    const timers = NARRATION_CUES.map((cue, idx) =>
      setTimeout(() => setCaptionIndex(idx), cue.atMs)
    );
    return () => timers.forEach(clearTimeout);
  }, [splashReady]);

  return (
    <div style={{ width: '100%', maxWidth: 680, margin: '0 auto' }}>
      <div
        key={splashReady ? 'ready' : 'waiting'}
        style={{
          width: '100%',
          position: 'relative',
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
                animation: 'movie-stage-fade 0.95s cubic-bezier(0.25, 0.1, 0.25, 1) 3.75s forwards',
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
                animation: 'movie-line-draw 0.8s ease-out 8.35s forwards',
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
                animation: 'movie-stage-fade 0.9s ease-out 8.95s forwards',
              }}
            >
              <BrandMark size={42} continuous />
            </div>
          </>
        )}
      </div>

      {splashReady && (
        <p
          key={captionIndex}
          style={{
            margin: '6px 0 0',
            minHeight: 18,
            textAlign: 'center',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 12,
            fontStyle: 'italic',
            letterSpacing: '0.04em',
            color: 'rgba(186, 230, 253, 0.72)',
            animation: 'caption-fade 0.45s ease-out forwards',
          }}
        >
          {NARRATION_CUES[captionIndex]?.text}
        </p>
      )}
    </div>
  );
}
