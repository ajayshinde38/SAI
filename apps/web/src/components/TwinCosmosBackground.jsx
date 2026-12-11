import { useMemo } from 'react';

function createSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export default function TwinCosmosBackground({ active, animate = true }) {
  const stars = useMemo(() => {
    const rng = createSeededRandom(9091);
    return Array.from({ length: 75 }, (_, i) => ({
      id: i,
      left: `${rng() * 100}%`,
      top: `${rng() * 100}%`,
      size: i % 5 === 0 ? 2.4 : 1.4,
      isViolet: i % 4 === 0,
      isCyan: i % 7 === 0,
      duration: `${3 + (i % 4)}s`,
      delay: `${-(i % 5) * 0.8}s`,
    }));
  }, []);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: active ? 1 : 0,
        transition: 'opacity 0.65s ease',
        zIndex: 0,
        overflow: 'hidden',
        backgroundImage:
          'radial-gradient(125% 110% at 50% -10%, rgba(109, 40, 217, 0.32) 0%, rgba(30, 27, 75, 0.55) 38%, #070814 75%, #03040a 100%)',
      }}
      aria-hidden="true"
    >
      {/* Soft violet & cyan cosmic nebula glow */}
      <div
        style={{
          position: 'absolute',
          top: '-18%',
          left: '12%',
          width: '46%',
          height: '52%',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.18) 0%, transparent 70%)',
          filter: 'blur(48px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-15%',
          right: '10%',
          width: '44%',
          height: '48%',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(6, 182, 212, 0.14) 0%, transparent 70%)',
          filter: 'blur(48px)',
        }}
      />

      {stars.map((s) => (
        <span
          key={s.id}
          className="aurora-star"
          style={{
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            backgroundColor: s.isViolet ? '#d8b4fe' : s.isCyan ? '#a5f3fc' : '#ffffff',
            boxShadow: s.isViolet
              ? '0 0 8px rgba(168, 85, 247, 0.7)'
              : s.isCyan
                ? '0 0 8px rgba(0, 229, 255, 0.65)'
                : '0 0 4px rgba(255, 255, 255, 0.5)',
            animationDuration: s.duration,
            animationDelay: s.delay,
            animationPlayState: animate && active ? 'running' : 'paused',
          }}
        />
      ))}
    </div>
  );
}
