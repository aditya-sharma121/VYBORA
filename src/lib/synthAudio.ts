/**
 * VYBORA Original CC0 Procedural Audio Generator
 *
 * Generates real, playable stereo WAV Blob URLs in the browser so that the
 * initial catalogue works offline with genuine HTML5 <audio> playback,
 * accurate duration, seeking, volume, pause/resume, and Media Session controls
 * — with zero copyrighted content and zero broken external URLs.
 */

export interface SynthPreset {
  id: string;
  bpm: number;
  durationSeconds: number;
  chords: number[][]; // Frequencies in Hz
  bassPattern: number[]; // Frequencies in Hz
  leadScale: number[];
  kickIntensity: number;
  warmth: number;
}

export const SYNTH_PRESETS: Record<string, SynthPreset> = {
  'violet-drift': {
    id: 'violet-drift',
    bpm: 96,
    durationSeconds: 32,
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
    bassPattern: [110.0, 87.31, 98.0, 82.41],
    leadScale: [440, 523.25, 587.33, 659.25, 783.99],
    kickIntensity: 0.28,
    warmth: 0.65,
  },
  'midnight-pulse': {
    id: 'midnight-pulse',
    bpm: 112,
    durationSeconds: 30,
    chords: [
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [155.56, 196.0, 233.08, 293.66], // Ebmaj7
      [174.61, 220.0, 261.63, 349.23], // F
      [146.83, 174.61, 220.0, 293.66], // Dm7
    ],
    bassPattern: [98.0, 77.78, 87.31, 73.42],
    leadScale: [392, 466.16, 523.25, 587.33, 698.46],
    kickIntensity: 0.36,
    warmth: 0.55,
  },
  'amoled-echo': {
    id: 'amoled-echo',
    bpm: 84,
    durationSeconds: 34,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ],
    bassPattern: [65.41, 110.0, 87.31, 98.0],
    leadScale: [523.25, 587.33, 659.25, 783.99, 880.0],
    kickIntensity: 0.16,
    warmth: 0.8,
  },
  'neon-velvet': {
    id: 'neon-velvet',
    bpm: 120,
    durationSeconds: 28,
    chords: [
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0], // A
      [185.0, 220.0, 277.18, 329.63], // F#m7
    ],
    bassPattern: [123.47, 98.0, 110.0, 92.5],
    leadScale: [493.88, 587.33, 659.25, 739.99, 880.0],
    kickIntensity: 0.4,
    warmth: 0.5,
  },
  'obsidian-rain': {
    id: 'obsidian-rain',
    bpm: 78,
    durationSeconds: 36,
    chords: [
      [233.08, 277.18, 349.23, 415.3], // Bbm7
      [185.0, 233.08, 277.18, 349.23], // Gbmaj7
      [207.65, 261.63, 311.13, 392.0], // Abmaj7
      [174.61, 207.65, 261.63, 311.13], // Fm7
    ],
    bassPattern: [58.27, 92.5, 103.83, 87.31],
    leadScale: [466.16, 554.37, 622.25, 698.46, 830.61],
    kickIntensity: 0.14,
    warmth: 0.85,
  },
  'prism-horizon': {
    id: 'prism-horizon',
    bpm: 106,
    durationSeconds: 30,
    chords: [
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0], // A
    ],
    bassPattern: [73.42, 123.47, 98.0, 110.0],
    leadScale: [587.33, 659.25, 739.99, 880.0, 987.77],
    kickIntensity: 0.3,
    warmth: 0.62,
  },
};

const generatedUrlCache = new Map<string, string>();

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function getOrCreateSynthTrackUrl(presetId: string): string {
  const existing = generatedUrlCache.get(presetId);
  if (existing) return existing;

  const preset = SYNTH_PRESETS[presetId] ?? SYNTH_PRESETS['violet-drift'];
  const sampleRate = 22050; // Crisp yet lightweight (~1.3 MB per 30s track)
  const numChannels = 2;
  const bitsPerSample = 16;
  const totalSamples = Math.floor(sampleRate * preset.durationSeconds);
  const dataSize = totalSamples * numChannels * (bitsPerSample / 8);
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF WAVE header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const beatDuration = 60 / preset.bpm;
  const barDuration = beatDuration * 4;
  const fadeSamples = Math.floor(sampleRate * 1.6);

  let offset = 44;
  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const chordIndex = Math.floor(t / barDuration) % preset.chords.length;
    const chord = preset.chords[chordIndex];
    const barPos = (t % barDuration) / barDuration;
    const beatPos = (t % beatDuration) / beatDuration;
    const eighthPos = (t % (beatDuration / 2)) / (beatDuration / 2);

    // Warm evolving pad chord with gentle stereo detune
    let padL = 0;
    let padR = 0;
    const padEnv = Math.sin(Math.min(1, barPos * 3.5) * (Math.PI / 2)) * (0.72 + 0.28 * Math.cos(barPos * Math.PI * 2));
    for (let c = 0; c < chord.length; c += 1) {
      const f = chord[c];
      const wobble = 1 + 0.0025 * Math.sin(2 * Math.PI * (0.35 + c * 0.1) * t);
      padL += Math.sin(2 * Math.PI * f * wobble * t) * 0.11;
      padR += Math.sin(2 * Math.PI * f * (wobble + 0.0018) * t + 0.4) * 0.11;
    }
    padL *= padEnv * preset.warmth;
    padR *= padEnv * preset.warmth;

    // Deep sub bass
    const bassFreq = preset.bassPattern[chordIndex];
    const bassEnv = 0.7 + 0.3 * Math.exp(-beatPos * 5.0);
    const bass =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.22 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.05) *
      bassEnv;

    // Soft rhythmic kick pulse
    const kickPitch = 52 + 95 * Math.exp(-beatPos * 28);
    const kick =
      Math.sin(2 * Math.PI * kickPitch * (beatPos * beatDuration)) *
      Math.exp(-beatPos * 10) *
      preset.kickIntensity;

    // Gentle melodic arpeggio
    const stepIndex = Math.floor(t / (beatDuration / 2));
    const noteFreq = preset.leadScale[(stepIndex * 3 + chordIndex) % preset.leadScale.length];
    const arpEnv = Math.exp(-eighthPos * 6.5) * 0.085;
    const arpActive = stepIndex % 4 !== 3 ? 1 : 0.45;
    const arpL = Math.sin(2 * Math.PI * noteFreq * t) * arpEnv * arpActive * (stepIndex % 2 === 0 ? 1 : 0.6);
    const arpR = Math.sin(2 * Math.PI * noteFreq * t + 0.25) * arpEnv * arpActive * (stepIndex % 2 === 0 ? 0.6 : 1);

    // Subtle hi-hat air texture on offbeats
    const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1;
    const hatEnv = stepIndex % 2 === 1 ? Math.exp(-eighthPos * 26) * 0.032 : 0;
    const hat = noise * hatEnv;

    // Smooth fade-in and fade-out
    let master = 1;
    if (i < fadeSamples) master = i / fadeSamples;
    else if (i > totalSamples - fadeSamples) master = (totalSamples - i) / fadeSamples;

    const sampleL = Math.max(-1, Math.min(1, (padL + bass + kick + arpL + hat) * master));
    const sampleR = Math.max(-1, Math.min(1, (padR + bass + kick + arpR + hat) * master));

    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  generatedUrlCache.set(presetId, url);
  return url;
}
