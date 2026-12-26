let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, { type = 'sine', volume = 0.08, delay = 0, glideTo = null } = {}) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (glideTo) {
    osc.frequency.exponentialRampToValueAtTime(glideTo, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(name, muted = false) {
  if (muted) return;
  try {
    switch (name) {
      case 'water':
        playTone(460, 0.12, { type: 'sine', glideTo: 690, volume: 0.06 });
        playTone(620, 0.1, { type: 'sine', glideTo: 820, volume: 0.04, delay: 0.06 });
        break;
      case 'plant':
        playTone(180, 0.12, { type: 'triangle', glideTo: 120, volume: 0.08 });
        playTone(320, 0.1, { type: 'sine', volume: 0.04, delay: 0.07 });
        break;
      case 'swat':
        playTone(280, 0.06, { type: 'square', glideTo: 120, volume: 0.04 });
        break;
      case 'harvest':
        playTone(523.25, 0.14, { type: 'triangle', volume: 0.07, delay: 0 });
        playTone(659.25, 0.14, { type: 'triangle', volume: 0.07, delay: 0.08 });
        playTone(783.99, 0.22, { type: 'triangle', volume: 0.08, delay: 0.16 });
        playTone(1046.5, 0.28, { type: 'sine', volume: 0.06, delay: 0.24 });
        break;
      case 'buy':
        playTone(660, 0.08, { type: 'sine', volume: 0.05 });
        playTone(880, 0.12, { type: 'sine', volume: 0.05, delay: 0.06 });
        break;
      case 'cloudy':
        playTone(190, 0.35, { type: 'sawtooth', glideTo: 95, volume: 0.04 });
        break;
      case 'golden':
        playTone(392, 0.4, { type: 'triangle', volume: 0.06 });
        playTone(493.88, 0.4, { type: 'triangle', volume: 0.06, delay: 0.1 });
        playTone(587.33, 0.5, { type: 'triangle', volume: 0.07, delay: 0.2 });
        playTone(783.99, 0.65, { type: 'sine', volume: 0.07, delay: 0.3 });
        break;
      case 'move':
        playTone(260, 0.07, { type: 'sine', glideTo: 340, volume: 0.04 });
        break;
      default:
        break;
    }
  } catch {
    // Ignore audio errors on restricted environments
  }
}
