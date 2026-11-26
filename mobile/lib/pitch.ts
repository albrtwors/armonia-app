const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export type PitchResult = {
  frequency: number;
  clarity: number;
  rms: number;
};

export type NoteResult = {
  note: string;
  midi: number;
  cents: number;
};

export function detectPitch(buffer: Float32Array, sampleRate: number): PitchResult | null {
  const size = buffer.length;
  if (size < 512) return null;

  let energy = 0;
  for (let i = 0; i < size; i += 1) energy += buffer[i]! * buffer[i]!;
  const rms = Math.sqrt(energy / size);
  if (rms < 0.012) return null;

  const minLag = Math.max(2, Math.floor(sampleRate / 1200));
  const maxLag = Math.min(Math.floor(sampleRate / 70), Math.floor(size / 2));
  if (maxLag <= minLag) return null;

  const difference = new Float64Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag += 1) {
    let sum = 0;
    for (let i = 0; i < size - lag; i += 1) {
      const delta = buffer[i]! - buffer[i + lag]!;
      sum += delta * delta;
    }
    difference[lag] = sum;
  }

  const cmnd = new Float64Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag += 1) {
    running += difference[lag]!;
    cmnd[lag] = running > 0 ? (difference[lag]! * lag) / running : 1;
  }

  let lag = minLag;
  while (lag <= maxLag && cmnd[lag]! > 0.15) lag += 1;
  if (lag > maxLag) return null;

  let bestLag = lag;
  if (lag > minLag && lag < maxLag) {
    const before = cmnd[lag - 1]!;
    const current = cmnd[lag]!;
    const after = cmnd[lag + 1]!;
    const denominator = before - 2 * current + after;
    if (denominator !== 0) {
      const adjustment = (after - before) / (2 * denominator);
      if (Math.abs(adjustment) < 1) bestLag = lag + adjustment;
    }
  }

  return {
    frequency: sampleRate / bestLag,
    clarity: 1 - cmnd[lag]!,
    rms,
  };
}

export function frequencyToNote(frequency: number): NoteResult {
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  const reference = 440 * Math.pow(2, (midi - 69) / 12);
  const cents = Math.round(1200 * Math.log2(frequency / reference));
  return {
    midi,
    cents,
    note: `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
  };
}
