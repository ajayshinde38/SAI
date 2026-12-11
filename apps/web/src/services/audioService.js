const GAIN_FLOOR = 0.0001;
const MAX_GAIN = 0.35;

let audioCtx = null;
let activeOscillator = null;
let activeGain = null;
let activeAnalyser = null;
let analyserBuffer = null;
let currentVolume = 0.65;
let stopCleanupTimer = null;

function ensureAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function targetGainForVolume(volume) {
  const clamped = Math.max(0.02, Math.min(1, Number(volume) || 0.65));
  return Math.max(GAIN_FLOOR, clamped * MAX_GAIN);
}

function disconnectActiveNodes() {
  if (stopCleanupTimer) {
    clearTimeout(stopCleanupTimer);
    stopCleanupTimer = null;
  }
  if (activeOscillator) {
    try {
      activeOscillator.stop();
    } catch {
      // already stopped
    }
    try {
      activeOscillator.disconnect();
    } catch {
      // ignore
    }
    activeOscillator = null;
  }
  if (activeGain) {
    try {
      activeGain.disconnect();
    } catch {
      // ignore
    }
    activeGain = null;
  }
  if (activeAnalyser) {
    try {
      activeAnalyser.disconnect();
    } catch {
      // ignore
    }
    activeAnalyser = null;
  }
  analyserBuffer = null;
}

export const stopSolfeggioTone = () => {
  try {
    if (stopCleanupTimer) {
      clearTimeout(stopCleanupTimer);
      stopCleanupTimer = null;
    }
    if (activeGain && audioCtx && audioCtx.state !== 'closed') {
      const now = audioCtx.currentTime;
      const osc = activeOscillator;
      const gain = activeGain;
      const analyser = activeAnalyser;
      activeOscillator = null;
      activeGain = null;
      activeAnalyser = null;
      analyserBuffer = null;

      try {
        const currentVal = Math.max(GAIN_FLOOR, gain.gain.value || targetGainForVolume(currentVolume));
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(currentVal, now);
        gain.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.08);
      } catch {
        // fallback immediate disconnect
      }

      stopCleanupTimer = setTimeout(() => {
        try {
          osc?.stop();
        } catch {
          // ignore
        }
        try {
          osc?.disconnect();
          gain?.disconnect();
          analyser?.disconnect();
        } catch {
          // ignore
        }
        stopCleanupTimer = null;
      }, 95);
      return;
    }
    disconnectActiveNodes();
  } catch {
    disconnectActiveNodes();
  }
};

export const setSolfeggioVolume = (volume) => {
  currentVolume = Math.max(0.02, Math.min(1, Number(volume) || 0.65));
  if (activeGain && audioCtx && audioCtx.state !== 'closed') {
    const now = audioCtx.currentTime;
    const nextGain = targetGainForVolume(currentVolume);
    try {
      activeGain.gain.cancelScheduledValues(now);
      activeGain.gain.setValueAtTime(Math.max(GAIN_FLOOR, activeGain.gain.value), now);
      activeGain.gain.exponentialRampToValueAtTime(nextGain, now + 0.08);
    } catch {
      // ignore
    }
  }
};

export const playSolfeggioTone = (frequency, volume = currentVolume) => {
  try {
    disconnectActiveNodes();
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    currentVolume = Math.max(0.02, Math.min(1, Number(volume) || currentVolume));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.78;

    const now = ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Number(frequency) || 639, now);

    gain.gain.setValueAtTime(GAIN_FLOOR, now);
    gain.gain.exponentialRampToValueAtTime(targetGainForVolume(currentVolume), now + 0.25);

    osc.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);
    osc.start(now);

    activeOscillator = osc;
    activeGain = gain;
    activeAnalyser = analyser;
    analyserBuffer = new Uint8Array(analyser.frequencyBinCount);
    return true;
  } catch (err) {
    console.warn('Audio play notice:', err);
    return false;
  }
};

export const getVisualizerLevels = (barCount = 12, phase = 0) => {
  if (!activeAnalyser || !analyserBuffer) {
    return Array.from({ length: barCount }, () => 25);
  }
  try {
    activeAnalyser.getByteFrequencyData(analyserBuffer);
    const out = [];
    const len = analyserBuffer.length;
    for (let i = 0; i < barCount; i += 1) {
      const idx = Math.floor((i / barCount) * len);
      const raw = analyserBuffer[idx] ?? 0;
      const normalized = Math.round((raw / 255) * 100);
      // Add subtle gentle sine motion overlay so pure sine waves stay visually organic
      const harmonicWave = Math.round(28 + 38 * Math.abs(Math.sin(phase * 2.2 + i * 0.55)));
      out.push(Math.max(22, Math.min(100, Math.max(normalized, harmonicWave))));
    }
    return out;
  } catch {
    return Array.from({ length: barCount }, () => 30);
  }
};

export const playCompletionChime = () => {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 659.25, delay: 0, dur: 0.4, peak: 0.14 },
      { freq: 880, delay: 0.14, dur: 0.5, peak: 0.18 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(GAIN_FLOOR, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.delay + 0.04);
      gain.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + n.delay + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }
  } catch (err) {
    console.warn('Completion chime notice:', err);
  }
};

export const playHapticTone = (frequency = 440, durationMs = 60) => {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.03, (Number(durationMs) || 60) / 1000);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Number(frequency) || 440, now);
    gain.gain.setValueAtTime(GAIN_FLOOR, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  } catch {
    // ignore audio fallback
  }
};
