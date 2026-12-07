const SAMPLE_RATE = 44100;
const DURATION_SECONDS = 14;
const DEMO_FILENAME = "Nada Uji Studio (Synth Lokal).wav";

/**
 * Create a deterministic 16-bit mono PCM WAV file in memory containing a
 * layered studio test track across low, mid, and high frequency bands.
 * @returns {File|Blob}
 */
export function createDemoAudioFile() {
  const totalSamples = SAMPLE_RATE * DURATION_SECONDS;
  const pcmData = new Float32Array(totalSamples);

  const chordProgression = [
    [130.81, 196.0, 246.94, 329.63], // C3, G3, B3, E4
    [110.0, 164.81, 220.0, 293.66], // A2, E3, A3, D4
    [174.61, 220.0, 261.63, 349.23], // F3, A3, C4, F4
    [146.83, 196.0, 246.94, 392.0], // D3, G3, B3, G4
  ];

  const arpNotes = [523.25, 659.25, 783.99, 987.77, 1174.66, 987.77, 783.99, 659.25];
  const bassNotes = [65.41, 55.0, 87.31, 73.42]; // C2, A1, F2, D2

  let seed = 0x5f3759df;
  const nextRandom = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };

  let prevNoise = 0;
  let highPassNoise = 0;
  let peak = 0;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    const barDuration = DURATION_SECONDS / chordProgression.length;
    const barIndex = Math.min(chordProgression.length - 1, Math.floor(t / barDuration));
    const barProgress = (t - barIndex * barDuration) / barDuration;

    // 1. Low band (40-250 Hz): warm pulsing sub-bass + fundamental
    const bassFreq = bassNotes[barIndex];
    const beatPhase = (t * 2) % 1;
    const bassEnv = 0.55 + 0.45 * Math.exp(-beatPhase * 3.8);
    const subBass =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.72 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.28) *
      bassEnv *
      0.42;

    // 2. Mid band (250 Hz-2 kHz): warm synth pad chord + rhythmic arpeggio
    const chord = chordProgression[barIndex];
    const padEnv = Math.sin(Math.min(1, barProgress * 6) * (Math.PI / 2)) * 0.9 + 0.1;
    let padSum = 0;

    for (let c = 0; c < chord.length; c += 1) {
      const f = chord[c];
      padSum += Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t);
    }

    const pad = (padSum / chord.length) * padEnv * 0.28;

    const stepIndex = Math.floor(t * 4);
    const stepPhase = (t * 4) % 1;
    const arpFreq = arpNotes[stepIndex % arpNotes.length];
    const arpEnv = Math.exp(-stepPhase * 6.5) * Math.min(1, stepPhase * 45);
    const arp =
      (Math.sin(2 * Math.PI * arpFreq * t) * 0.78 +
        Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.22) *
      arpEnv *
      0.24;

    // 3. High band (2-8 kHz): crisp shimmer overtone + deterministic hi-hat pulse
    const eighthPhase = (t * 4) % 1;
    const hatEnv = Math.exp(-eighthPhase * 28) * Math.min(1, eighthPhase * 120);
    const white = nextRandom() * 2;
    highPassNoise = white - prevNoise * 0.92;
    prevNoise = white;

    const shimmerFreq = 3135.96 + Math.sin(2 * Math.PI * 0.5 * t) * 240;
    const shimmer =
      Math.sin(2 * Math.PI * shimmerFreq * t) *
      (0.08 + 0.06 * Math.sin(2 * Math.PI * 2 * t));
    const hiHat = highPassNoise * hatEnv * 0.16;

    // Smooth global fade-in (120ms) and fade-out (350ms)
    const fadeIn = Math.min(1, t / 0.12);
    const fadeOut = Math.min(1, Math.max(0, (DURATION_SECONDS - t) / 0.35));
    const sample = (subBass + pad + arp + shimmer + hiHat) * fadeIn * fadeOut;

    pcmData[i] = sample;

    const abs = Math.abs(sample);
    if (abs > peak) {
      peak = abs;
    }
  }

  const normalizeScale = peak > 0 ? 0.82 / peak : 1;
  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < totalSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, pcmData[i] * normalizeScale));
    const intSample = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  const wavBlob = new Blob([buffer], { type: "audio/wav" });

  if (typeof File === "function") {
    return new File([wavBlob], DEMO_FILENAME, {
      type: "audio/wav",
      lastModified: Date.now(),
    });
  }

  wavBlob.name = DEMO_FILENAME;
  return wavBlob;
}

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
