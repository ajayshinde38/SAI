import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import HealingBackdrop from '../components/HealingBackdrop';
import { apiClient } from '../lib/api';
import { pickEarlyFocusChakra } from '../utils/healingPreselect';

function OrbitalEnterButton({ onClick }) {
  return (
    <div className="relative group w-full max-w-sm mx-auto my-4 flex items-center justify-center text-center">
      <div
        className="absolute w-[112%] h-[95px] pointer-events-none z-0 flex items-center justify-center"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}
      >
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{ transform: 'rotateX(72deg) rotateZ(-22deg)', willChange: 'transform' }}
        >
          <svg className="w-full h-full overflow-visible" viewBox="0 0 360 100">
            <defs>
              <linearGradient id="cyanBeamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00f3ff" stopOpacity="1" />
                <stop offset="60%" stopColor="#00f3ff" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#00f3ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse
              cx="180"
              cy="50"
              rx="170"
              ry="42"
              fill="none"
              stroke="rgba(0, 243, 255, 0.2)"
              strokeWidth="1.5"
            />
            <ellipse
              cx="180"
              cy="50"
              rx="170"
              ry="42"
              fill="none"
              stroke="url(#cyanBeamGrad)"
              strokeWidth="3"
              strokeDasharray="110 630"
              strokeLinecap="round"
              className="travel-beam-1"
            />
          </svg>
        </div>

        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{ transform: 'rotateX(64deg) rotateZ(32deg)', willChange: 'transform' }}
        >
          <svg className="w-full h-full overflow-visible" viewBox="0 0 360 100">
            <defs>
              <linearGradient id="purpleBeamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f0abfc" stopOpacity="1" />
                <stop offset="60%" stopColor="#c084fc" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse
              cx="180"
              cy="50"
              rx="172"
              ry="44"
              fill="none"
              stroke="rgba(192, 132, 252, 0.2)"
              strokeWidth="1.5"
            />
            <ellipse
              cx="180"
              cy="50"
              rx="172"
              ry="44"
              fill="none"
              stroke="url(#purpleBeamGrad)"
              strokeWidth="3"
              strokeDasharray="95 645"
              strokeLinecap="round"
              className="travel-beam-2"
            />
          </svg>
        </div>

        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{ transform: 'rotateX(78deg) rotateZ(6deg)', willChange: 'transform' }}
        >
          <svg className="w-full h-full overflow-visible" viewBox="0 0 360 100">
            <defs>
              <linearGradient id="whiteBeamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="60%" stopColor="#e0e7ff" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse
              cx="180"
              cy="50"
              rx="165"
              ry="40"
              fill="none"
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth="1.5"
            />
            <ellipse
              cx="180"
              cy="50"
              rx="165"
              ry="40"
              fill="none"
              stroke="url(#whiteBeamGrad)"
              strokeWidth="2.5"
              strokeDasharray="85 640"
              strokeLinecap="round"
              className="travel-beam-3"
            />
          </svg>
        </div>
      </div>

      <button
        onClick={onClick}
        className="relative w-full py-4 px-6 rounded-full bg-gradient-to-r from-[#130b2c]/90 via-[#27154d]/90 to-[#130b2c]/90 border border-white/80 backdrop-blur-xl shadow-[0_0_25px_rgba(168,85,247,0.4),inset_0_0_15px_rgba(255,255,255,0.25)] flex items-center justify-center gap-3 text-white font-bold tracking-tight text-xs sm:text-sm uppercase transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] hover:shadow-[0_0_35px_rgba(192,132,252,0.6),inset_0_0_20px_rgba(255,255,255,0.4)] cursor-pointer font-['Poppins']"
      >
        <div className="flex-shrink-0 flex items-center justify-center text-cyan-300 drop-shadow-[0_0_8px_#00f3ff]">
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" />
            <ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(-28 12 12)" stroke="#a855f7" />
            <path d="M12 4l1 2.5L15.5 7.5 13 8.5 12 11l-1-2.5L8.5 7.5 11 6.5z" fill="#ffffff" stroke="none" />
          </svg>
        </div>
        <span className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] tracking-tight text-white font-bold font-['Poppins']">
          ENTER HEALING EXPERIENCE
        </span>
      </button>
    </div>
  );
}

export default function HealMePage() {
  const navigate = useNavigate();
  const latestQuery = useQuery({
    queryKey: ['telemetry', 'latest'],
    queryFn: () => apiClient.getTelemetryLatest(),
    staleTime: 60_000,
  });
  const recommendedChakra = pickEarlyFocusChakra(latestQuery.data?.snapshot);
  const handleProceed = (chakra) => {
    navigate(`/healing?chakra=${chakra || recommendedChakra}`);
  };

  return (
    <HealingBackdrop>
      <div className="w-full min-h-[calc(100vh-120px)] flex flex-col items-center justify-center text-center text-white select-none py-6">
        <div className="max-w-2xl mx-auto flex flex-col items-center justify-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-900/40 border border-purple-500/30 text-purple-300 text-xs font-bold uppercase tracking-widest font-['Poppins'] shadow-md">
            <span>⚙️ Universal Energy Sanctuary</span>
          </div>

          <div
            className="cursor-pointer flex flex-col items-center group my-2"
            onClick={() => handleProceed(recommendedChakra)}
          >
            <div className="relative flex items-center justify-center p-0 group-hover:scale-105 transition-transform bg-[#06060C] rounded-3xl overflow-hidden shadow-[0_0_60px_rgba(168,85,247,0.3)]">
              <img
                src="/heal_me_logo.png"
                alt="Heal Me Quickly Logo"
                className="w-56 h-48 md:w-64 md:h-52 lg:w-72 lg:h-56 object-cover mix-blend-screen scale-105"
                style={{
                  WebkitMaskImage: 'radial-gradient(circle at center, black 65%, transparent 100%)',
                  maskImage: 'radial-gradient(circle at center, black 65%, transparent 100%)',
                  filter: 'contrast(110%) brightness(105%)',
                }}
              />
            </div>
          </div>

          <div className="space-y-3 max-w-xl">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight font-['Poppins']">
              Harmonize Your Spirit &amp; Consciousness
            </h1>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed font-normal font-['Poppins']">
              It feels like your energy center could use some extra care and grounding. Experience
              real-time Solfeggio sound frequency therapy.
            </p>
          </div>

          <div className="w-full max-w-md mx-auto flex justify-center items-center pt-4">
            <OrbitalEnterButton onClick={() => handleProceed(recommendedChakra)} />
          </div>
        </div>
      </div>
    </HealingBackdrop>
  );
}
