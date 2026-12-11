let audioCtx = null;
let activeOscillator = null;
let activeGain = null;

function ensureAudioContext() {
  try {
    const AudioContextClass =
      typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AudioContextClass) return null;
    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch (err) {
    console.warn('AudioContext init notice:', err);
    return null;
  }
}

export const stopSolfeggioTone = () => {
  try {
    if (activeGain && audioCtx && audioCtx.state !== 'closed') {
      try {
        activeGain.gain.setValueAtTime(activeGain.gain.value || 0.25, audioCtx.currentTime);
        activeGain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
      } catch {
        // ignore gain ramp error
      }
    }
    if (activeOscillator) {
      try {
        activeOscillator.stop();
        activeOscillator.disconnect();
      } catch {
        // ignore stop error
      }
      activeOscillator = null;
    }
    if (activeGain) {
      try {
        activeGain.disconnect();
      } catch {
        // ignore disconnect error
      }
      activeGain = null;
    }
  } catch {
    activeOscillator = null;
    activeGain = null;
  }
};

export const playSolfeggioTone = (frequency) => {
  try {
    stopSolfeggioTone();
    const ctx = ensureAudioContext();
    if (!ctx) return;

    activeOscillator = ctx.createOscillator();
    activeGain = ctx.createGain();
    activeOscillator.type = 'sine';
    activeOscillator.frequency.setValueAtTime(Number(frequency) || 528, ctx.currentTime);
    activeGain.gain.setValueAtTime(0.001, ctx.currentTime);
    activeGain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.3);
    activeOscillator.connect(activeGain);
    activeGain.connect(ctx.destination);
    activeOscillator.start();
  } catch (err) {
    console.warn('Audio play error:', err);
  }
};

export const playCompletionChime = () => {
  try {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.18, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.65);
  } catch {
    // ignore audio chime errors
  }
};

export const playHapticTone = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(432, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(864, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // ignore audio haptic errors
  }
};
