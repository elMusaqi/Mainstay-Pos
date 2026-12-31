// Web Audio API synthesizer chime for POS incoming orders with HTML5 Audio fallback
let audioCtx: AudioContext | null = null;
let isUnlocked = false;

export type ChimeToneType = 'bell' | 'chime' | 'subtle' | 'ping' | 'marimba' | 'urgent';

export const CHIME_TONE_LABELS: Record<ChimeToneType, { label: string; desc: string; icon: string }> = {
  bell: {
    label: 'Counter Bell (Ding-Dong)',
    desc: 'Bunyi lonceng meja kafe klasik 2-nada (C6 & E6)',
    icon: '🔔'
  },
  chime: {
    label: 'Cafe Chime (3 Nada)',
    desc: 'Arpeggio harmonis 3-nada lembut & elegan (F5, A5, C6)',
    icon: '✨'
  },
  subtle: {
    label: 'Soft Triad (Halus)',
    desc: 'Triad nada lembut dengan peredaman halus',
    icon: '🎵'
  },
  ping: {
    label: 'Modern POS Ping',
    desc: 'Ping ganda jernih & minimalis (A5 + E6)',
    icon: '⚡'
  },
  marimba: {
    label: 'Cafe Marimba (4 Nada)',
    desc: 'Melodi marimba ceria 4-nada naik (C5, E5, G5, C6)',
    icon: '🥁'
  },
  urgent: {
    label: 'Double Bell (Tegas)',
    desc: 'Lonceng ganda ding-ding-dong untuk suasana kafe ramai',
    icon: '🚨'
  }
};

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

export async function resumeAudioContext(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
    isUnlocked = ctx?.state === 'running';
    return isUnlocked;
  } catch (err) {
    console.warn('Unable to resume AudioContext:', err);
    return false;
  }
}

export function isAudioContextRunning(): boolean {
  return audioCtx?.state === 'running' || isUnlocked;
}

export function isAudioContextUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return !!audioCtx && audioCtx.state === 'running';
}

// Global user gesture listener: auto-unlocks AudioContext on the first user interaction
if (typeof window !== 'undefined') {
  const handleUserInteraction = () => {
    resumeAudioContext().catch(() => {});
  };

  ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(eventName => {
    window.addEventListener(eventName, handleUserInteraction, { capture: true, passive: true });
  });
}

export interface PlayChimeOptions {
  type?: ChimeToneType;
  volume?: number; // 0.0 to 1.0
  repeat?: number; // 1 or 2
}

/**
 * Play a subtle, soft harmonic alert chime when a new customer order is received
 */
export async function playSubtleOrderAlert(volume = 0.45): Promise<void> {
  return playOrderChime({ type: 'subtle', volume });
}

/**
 * Generate a soft in-memory sine wave WAV data URI as fallback if Web Audio API is restricted
 */
function createBeepWavDataUri(freq = 1046.5, durationSec = 0.4): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  // RIFF identifier
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Write sine wave samples with exponential decay envelope
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-t * 6);
    const sample = Math.sin(2 * Math.PI * freq * t) * decay * 0.4;
    const intSample = Math.max(-32768, Math.min(32767, Math.floor(sample * 32767)));
    view.setInt16(44 + i * 2, intSample, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return 'data:audio/wav;base64,' + btoa(binary);
}

function playSingleChimeTone(type: ChimeToneType, volumeMultiplier: number): void {
  const ctx = getAudioContext();
  if (!ctx) {
    playFallbackAudio(volumeMultiplier);
    return;
  }

  // Ensure audio context is running before scheduling nodes
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;

  if (type === 'bell') {
    // Classic Cafe Service Bell: warm two-step ding-dong with rich overtones
    const bellSteps = [
      { freq: 1046.50, overtone: 2093.00, start: 0, duration: 0.45, gain: 0.35 }, // C6 + C7
      { freq: 1318.51, overtone: 2637.02, start: 0.16, duration: 0.75, gain: 0.40 } // E6 + E7
    ];

    bellSteps.forEach(step => {
      // Fundamental tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, now + step.start);

      gain.gain.setValueAtTime(0, now + step.start);
      gain.gain.linearRampToValueAtTime(step.gain * volumeMultiplier, now + step.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + step.start + step.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + step.start);
      osc.stop(now + step.start + step.duration + 0.05);

      // Gentle overtone harmonic for sparkling metallic brass sound
      const oscHarmonic = ctx.createOscillator();
      const gainHarmonic = ctx.createGain();
      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.setValueAtTime(step.overtone, now + step.start);

      gainHarmonic.gain.setValueAtTime(0, now + step.start);
      gainHarmonic.gain.linearRampToValueAtTime(0.08 * volumeMultiplier, now + step.start + 0.01);
      gainHarmonic.gain.exponentialRampToValueAtTime(0.0001, now + step.start + step.duration * 0.4);

      oscHarmonic.connect(gainHarmonic);
      gainHarmonic.connect(ctx.destination);

      oscHarmonic.start(now + step.start);
      oscHarmonic.stop(now + step.start + step.duration * 0.45);
    });
    return;
  }

  if (type === 'urgent') {
    // Double ding-dong bell (Ding-Ding-Dong) for noisy coffee shops
    const urgentSteps = [
      { freq: 1046.50, start: 0, duration: 0.25, gain: 0.32 },
      { freq: 1046.50, start: 0.14, duration: 0.25, gain: 0.35 },
      { freq: 1318.51, start: 0.32, duration: 0.85, gain: 0.45 }
    ];

    urgentSteps.forEach(step => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, now + step.start);

      gain.gain.setValueAtTime(0, now + step.start);
      gain.gain.linearRampToValueAtTime(step.gain * volumeMultiplier, now + step.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + step.start + step.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + step.start);
      osc.stop(now + step.start + step.duration + 0.05);
    });
    return;
  }

  if (type === 'ping') {
    // Modern minimalist soft ping (two harmonized sine notes)
    const frequencies = [880.0, 1318.51]; // A5 & E6
    frequencies.forEach(freq => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.32 * volumeMultiplier, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.7);
    });
    return;
  }

  if (type === 'marimba') {
    // Cheerful 4-note ascending marimba (C5 -> E5 -> G5 -> C6)
    const marimbaNotes = [523.25, 659.25, 783.99, 1046.50];
    marimbaNotes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.35 * volumeMultiplier, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.45);
    });
    return;
  }

  if (type === 'subtle') {
    // Gentle warm triad with softer attack and mellow decay (unobtrusive for quiet cafe environment)
    const subtleNotes = [
      { freq: 659.25, start: 0, duration: 0.42, gain: 0.22 }, // E5
      { freq: 880.00, start: 0.09, duration: 0.50, gain: 0.24 }, // A5
      { freq: 1046.50, start: 0.18, duration: 0.65, gain: 0.26 } // C6
    ];

    subtleNotes.forEach(step => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, now + step.start);

      gain.gain.setValueAtTime(0, now + step.start);
      gain.gain.linearRampToValueAtTime(step.gain * volumeMultiplier, now + step.start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + step.start + step.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + step.start);
      osc.stop(now + step.start + step.duration + 0.05);
    });
    return;
  }

  // Default: 'chime' - Gentle ascending harmonic triad (F5, A5, C6)
  const notes = [698.46, 880.00, 1046.50];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.28 * volumeMultiplier, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.6);
  });
}

/**
 * Play an order chime using the Web Audio API with automatic resume and HTML5 Audio fallback
 */
export async function playOrderChime(options?: PlayChimeOptions): Promise<void> {
  const type: ChimeToneType = options?.type || 'bell';
  const volumeMultiplier = Math.max(0.05, Math.min(1.0, options?.volume ?? 0.70));
  const repeatCount = Math.max(1, Math.min(3, options?.repeat ?? 1));

  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Fallback below
      }
    }

    playSingleChimeTone(type, volumeMultiplier);

    if (repeatCount > 1) {
      setTimeout(() => {
        try {
          playSingleChimeTone(type, volumeMultiplier);
        } catch {
          // Ignore repeat failure
        }
      }, 850);
    }
  } catch (err) {
    console.warn('Web Audio chime error, attempting fallback:', err);
    playFallbackAudio(volumeMultiplier);
  }
}

function playFallbackAudio(volume = 0.5) {
  try {
    const dataUri = createBeepWavDataUri(1046.5, 0.4);
    const audio = new Audio(dataUri);
    audio.volume = Math.max(0.05, Math.min(1.0, volume));
    audio.play().catch(() => {});
  } catch {
    // Ignore audio error
  }
}

