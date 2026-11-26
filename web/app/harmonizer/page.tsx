'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, Mic, Square } from 'lucide-react';
import { detectPitch, frequencyToNote } from '@/lib/pitch';
import { Notice, PageHeader } from '@/components/Ui';

type Status = 'idle' | 'requesting' | 'listening' | 'error';

export default function HarmonizerPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [frequency, setFrequency] = useState<number | null>(null);
  const [clarity, setClarity] = useState(0);
  const [error, setError] = useState('');
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bufferRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const frameRef = useRef<number | null>(null);
  const historyRef = useRef<number[]>([]);

  const tick = useCallback(() => {
    const analyser = analyserRef.current;
    const context = contextRef.current;
    const buffer = bufferRef.current;
    if (!analyser || !context || !buffer) return;

    analyser.getFloatTimeDomainData(buffer);
    const detected = detectPitch(buffer, context.sampleRate);
    if (detected) {
      const history = historyRef.current;
      history.push(detected.frequency);
      if (history.length > 5) history.shift();
      const sorted = [...history].sort((a, b) => a - b);
      setFrequency(sorted[Math.floor(sorted.length / 2)] ?? detected.frequency);
      setClarity(detected.clarity);
    } else {
      historyRef.current = [];
      setFrequency(null);
      setClarity(0);
    }
    frameRef.current = requestAnimationFrame(tick);
  }, []);

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    analyserRef.current = null;
    void contextRef.current?.close();
    contextRef.current = null;
    bufferRef.current = null;
    historyRef.current = [];
    setStatus('idle');
    setFrequency(null);
    setClarity(0);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof window.AudioContext === 'undefined') {
      setError('Este navegador no admite captura de audio.');
      setStatus('error');
      return;
    }
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const context = new AudioContext();
      await context.resume();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      streamRef.current = stream;
      contextRef.current = context;
      analyserRef.current = analyser;
      bufferRef.current = new Float32Array(analyser.fftSize);
      setStatus('listening');
      tick();
    } catch (caught) {
      const name = caught instanceof DOMException ? caught.name : '';
      setError(
        name === 'NotAllowedError'
          ? 'Permiso de micrófono denegado. Habilítalo en el navegador.'
          : name === 'NotFoundError'
            ? 'No se encontró un micrófono disponible.'
            : 'No se pudo iniciar el micrófono.',
      );
      setStatus('error');
    }
  };

  const note = useMemo(() => (frequency !== null ? frequencyToNote(frequency) : null), [frequency]);
  const rotation = note ? Math.max(-45, Math.min(45, note.cents * 0.9)) : 0;
  const markerPosition = note ? Math.max(2, Math.min(98, ((note.cents + 50) / 100) * 100)) : 50;

  return (
    <div className="space-y-5">
      <PageHeader title="Armonizador" subtitle="Afinación en tiempo real con tu micrófono." />

      <section className="card flex flex-col items-center gap-5 py-6" aria-label="Afinador">
        <div className="relative h-48 w-48 rounded-full border-2 border-line bg-panel shadow-inner">
          <div className="absolute inset-3 rounded-full border border-line/70" />
          <div className="absolute inset-8 rounded-full border border-dashed border-line/60" />
          <div
            className="absolute bottom-1/2 left-1/2 h-16 w-[3px] origin-bottom rounded-full bg-accent shadow-glow transition-transform duration-150"
            style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
          />
          <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
          <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-widest text-muted">
            A4 = 440 Hz
          </span>
        </div>

        <div className="text-center">
          <p className="font-mono text-6xl font-semibold tracking-tight text-ink">
            {note?.note ?? '—'}
          </p>
          <p className="mt-2 font-mono text-sm text-muted">
            {frequency !== null ? `${frequency.toFixed(1)} Hz` : 'Esperando sonido...'}
          </p>
        </div>

        <div className="w-full">
          <div className="mb-1 flex justify-between font-mono text-[11px] text-muted">
            <span>−50</span>
            <span className={note ? 'text-accent' : ''}>
              {note ? `${note.cents > 0 ? '+' : ''}${note.cents} cents` : '—'}
            </span>
            <span>+50</span>
          </div>
          <div className="relative h-2 rounded-full border border-line bg-panel">
            <div className="absolute left-1/2 top-0 h-full w-px bg-muted/70" />
            <div
              className="absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-glow transition-[left] duration-150"
              style={{ left: `${markerPosition}%` }}
            />
          </div>
          <p className="mt-2 text-center text-[11px] text-muted">
            Claridad: {Math.round(clarity * 100)}%
          </p>
        </div>

        {error ? <Notice message={error} error /> : null}
        {status === 'requesting' ? (
          <p className="text-xs text-muted">Solicitando acceso al micrófono...</p>
        ) : null}

        <button
          type="button"
          className={`btn w-full ${status === 'listening' ? '' : 'btn-primary'}`}
          onClick={() => (status === 'listening' ? stop() : void start())}
          disabled={status === 'requesting'}
        >
          {status === 'listening' ? (
            <>
              <Square size={16} /> Detener
            </>
          ) : (
            <>
              <Mic size={16} /> {status === 'idle' ? 'Iniciar micrófono' : 'Reintentar'}
            </>
          )}
        </button>
      </section>

      <div className="flex items-center gap-2 text-xs text-muted">
        <AudioLines size={14} className="text-accent" />
        <p>Usa YIN sobre 2048 muestras; habla o toca una nota sostenida para afinar.</p>
      </div>
    </div>
  );
}
