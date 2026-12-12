import React from 'react';
import StarfieldCanvas from './StarfieldCanvas';

export default function HealingBackdrop({ children, showFooter = true, accentColor = null }) {
  const backdropStyle = accentColor
    ? {
        background: `
          radial-gradient(ellipse 75% 65% at 50% 18%, ${accentColor}44 0%, transparent 65%),
          radial-gradient(ellipse 65% 60% at 15% 80%, ${accentColor}28 0%, transparent 70%),
          radial-gradient(ellipse 65% 60% at 85% 75%, ${accentColor}22 0%, transparent 70%),
          linear-gradient(180deg, #06060e 0%, #090714 100%)
        `,
        transition: 'background 0.8s ease',
      }
    : {
        background: `
          radial-gradient(ellipse 600px 600px at 15% 20%, rgba(88, 28, 135, 0.16) 0%, transparent 70%),
          radial-gradient(ellipse 600px 600px at 85% 75%, rgba(49, 46, 129, 0.16) 0%, transparent 70%),
          radial-gradient(ellipse 700px 700px at 50% 50%, rgba(22, 101, 120, 0.12) 0%, transparent 70%)
        `,
      };

  return (
    <div
      className={`relative w-full bg-[#06060E] text-white flex flex-col selection:bg-purple-500 selection:text-white font-['Poppins'] ${
        accentColor ? 'min-h-screen md:h-[100dvh] md:overflow-hidden' : 'min-h-screen overflow-x-hidden'
      }`}
    >
      <StarfieldCanvas />
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={backdropStyle}
      />
      <main
        className={
          accentColor
            ? 'flex-1 w-full max-w-none px-4 sm:px-6 lg:px-12 z-20 flex flex-col justify-center min-h-0'
            : 'flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 z-20 flex flex-col justify-center min-h-[calc(100vh-60px)]'
        }
        style={accentColor ? { paddingTop: 'clamp(72px, 9dvh, 84px)', paddingBottom: '12px' } : undefined}
      >
        {children}
      </main>
      {showFooter && (
        <footer className="fixed bottom-0 left-0 right-0 z-40 w-full bg-[#0A0910]/80 backdrop-blur-xl border-t border-white/10 py-3.5 px-6 flex items-center justify-center">
          <p className="font-semibold tracking-tight text-xs uppercase text-gray-300 font-['Poppins'] flex items-center justify-center gap-1.5 text-center">
            <span>🛡️</span>
            <span>I AM NOT PERFECT, LET&apos;S TRANSCEND CONSCIOUSNESS</span>
          </p>
        </footer>
      )}
    </div>
  );
}
