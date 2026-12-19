import { Howl, Howler } from 'howler';

const MUTE_STORAGE_KEY = 'secret_santa_muted_v1';

export function getPersistedMute(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(MUTE_STORAGE_KEY);
    // Muted by default until the user interacts and unmutes
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function persistMute(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Generates an in-memory PCM WAV data URI so festive chimes work cleanly offline.
 */
function createChimeWavDataUri(frequencies: number[], noteDurationSec = 0.14): string {
  const sampleRate = 22050;
  const samplesPerNote = Math.floor(sampleRate * noteDurationSec);
  const totalSamples = samplesPerNote * frequencies.length;
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let sampleIndex = 0;
  for (const freq of frequencies) {
    for (let i = 0; i < samplesPerNote; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-t * 10);
      const val = Math.sin(2 * Math.PI * freq * t) * envelope * 0.25;
      view.setInt16(44 + sampleIndex * 2, Math.max(-1, Math.min(1, val)) * 32767, true);
      sampleIndex++;
    }
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

let jingleSound: Howl | null = null;
let unwrapSound: Howl | null = null;
let sleighBellsSound: Howl | null = null;

function ensureSounds(): void {
  if (typeof window === 'undefined') return;
  if (!jingleSound) {
    jingleSound = new Howl({
      src: [createChimeWavDataUri([659.25, 659.25, 659.25, 783.99, 523.25, 587.33, 659.25], 0.12)],
      volume: 0.35,
    });
  }
  if (!unwrapSound) {
    unwrapSound = new Howl({
      src: [createChimeWavDataUri([523.25, 659.25, 783.99, 1046.5], 0.15)],
      volume: 0.45,
    });
  }
  if (!sleighBellsSound) {
    sleighBellsSound = new Howl({
      src: [createChimeWavDataUri([1318.5, 1567.98, 1318.5, 1760.0, 1567.98, 2093.0], 0.1)],
      volume: 0.25,
    });
  }
}

export function setAudioMuted(muted: boolean): void {
  persistMute(muted);
  Howler.mute(muted);
}

export function playJingle(muted: boolean): void {
  if (muted) return;
  try {
    ensureSounds();
    jingleSound?.play();
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function playSleighBells(muted: boolean): void {
  if (muted) return;
  try {
    ensureSounds();
    sleighBellsSound?.play();
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function playUnwrap(muted: boolean): void {
  if (muted) return;
  try {
    ensureSounds();
    unwrapSound?.play();
  } catch {
    // Ignore audio context autoplay restrictions
  }
}
