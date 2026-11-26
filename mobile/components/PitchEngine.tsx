import { useEffect } from 'react';
import { detectPitch, frequencyToNote, type NoteResult, type PitchResult } from '@/lib/pitch';

export type PitchReading = PitchResult & NoteResult;

export default function PitchEngine({
  samples,
  sampleRate = 48000,
  active = true,
  onResult,
}: {
  samples: Float32Array | null;
  sampleRate?: number;
  active?: boolean;
  onResult: (reading: PitchReading | null) => void;
}) {
  useEffect(() => {
    if (!active || !samples) {
      onResult(null);
      return;
    }
    const pitch = detectPitch(samples, sampleRate);
    if (!pitch) {
      onResult(null);
      return;
    }
    onResult({ ...pitch, ...frequencyToNote(pitch.frequency) });
  }, [samples, sampleRate, active, onResult]);

  return null;
}
