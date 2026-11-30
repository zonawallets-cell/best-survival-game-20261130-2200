// Tiny synthesised sound effects, made with the Web Audio API — no audio files.
// The context is created lazily on the first user gesture, so nothing plays
// before the player has interacted, and everything is a no-op without audio.
let context = null;

function audio() {
  if (context === null) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

function tone(frequency, duration, type, volume, slideTo) {
  const ctx = audio();
  if (ctx === null) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  } catch {
    // Audio is decoration: a failure here never stops the game.
  }
}

/** Warm the audio context up from a user gesture (a click or key press). */
export function unlockAudio() {
  audio();
}

export const sfx = {
  gather() {
    tone(520, 0.09, 'triangle', 0.12, 760);
  },
  chop() {
    tone(180, 0.07, 'square', 0.08, 120);
  },
  craft() {
    tone(392, 0.1, 'triangle', 0.12);
    setTimeout(() => tone(523, 0.14, 'triangle', 0.12), 90);
  },
  eat() {
    tone(660, 0.08, 'sine', 0.14, 880);
  },
  hit() {
    tone(140, 0.22, 'sawtooth', 0.16, 70);
  },
  wolf() {
    tone(95, 0.5, 'sawtooth', 0.1, 60);
  },
  dawn() {
    tone(523, 0.16, 'sine', 0.1);
    setTimeout(() => tone(784, 0.22, 'sine', 0.1), 140);
  },
  win() {
    [523, 659, 784, 1047].forEach((frequency, index) => {
      setTimeout(() => tone(frequency, 0.25, 'triangle', 0.12), index * 130);
    });
  },
};
