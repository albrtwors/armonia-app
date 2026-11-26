'use client';

import { useMemo } from 'react';
import { chordIntervals, chordRootPitchClass } from '@/lib/chords';

type Shape = number[];

const GUITAR_SHAPES: Record<string, Shape> = {
  C: [-1, 3, 2, 0, 1, 0],
  D: [-1, -1, 0, 2, 3, 2],
  E: [0, 2, 2, 1, 0, 0],
  F: [1, 3, 3, 2, 1, 1],
  G: [3, 2, 0, 0, 0, 3],
  A: [-1, 0, 2, 2, 2, 0],
  B: [-1, 2, 4, 4, 4, 2],
  Am: [-1, 0, 2, 2, 1, 0],
  Dm: [-1, -1, 0, 2, 3, 1],
  Em: [0, 2, 2, 0, 0, 0],
  Fm: [1, 3, 3, 1, 1, 1],
  Gm: [3, 5, 5, 3, 3, 3],
  Bm: [-1, 2, 4, 4, 3, 2],
  Bb: [-1, 1, 3, 3, 3, 1],
  Eb: [-1, 3, 5, 5, 5, 3],
  Ab: [4, 6, 6, 5, 4, 4],
  C7: [-1, 3, 2, 3, 1, 0],
  G7: [3, 2, 0, 0, 0, 1],
  A7: [-1, 0, 2, 0, 2, 0],
  D7: [-1, -1, 0, 2, 1, 2],
  E7: [0, 2, 0, 1, 0, 0],
  F7: [1, 3, 1, 2, 1, 1],
  B7: [-1, 2, 1, 2, 0, 2],
  Am7: [-1, 0, 2, 0, 1, 0],
  Dm7: [-1, -1, 0, 2, 1, 1],
  Em7: [0, 2, 0, 0, 0, 0],
  Cmaj7: [-1, 3, 2, 0, 0, 0],
  Fmaj7: [-1, -1, 3, 2, 1, 0],
  Gmaj7: [3, 2, 0, 0, 0, 2],
  Csus4: [-1, 3, 3, 0, 1, 1],
  Gsus4: [3, 3, 0, 0, 1, 3],
  Asus4: [-1, 0, 2, 2, 3, 0],
  Cadd9: [-1, 3, 2, 0, 3, 3],
  Gadd9: [3, 2, 0, 0, 0, 3],
  'F#m': [2, 4, 4, 2, 2, 2],
  'C#m': [-1, 4, 6, 6, 5, 4],
  'G#m': [4, 6, 6, 4, 4, 4],
};

const WHITE_KEYS = [
  { note: 'C', pitch: 0 },
  { note: 'D', pitch: 2 },
  { note: 'E', pitch: 4 },
  { note: 'F', pitch: 5 },
  { note: 'G', pitch: 7 },
  { note: 'A', pitch: 9 },
  { note: 'B', pitch: 11 },
];

const BLACK_KEYS = [
  { note: 'C#', pitch: 1, after: 0 },
  { note: 'D#', pitch: 3, after: 1 },
  { note: 'F#', pitch: 6, after: 3 },
  { note: 'G#', pitch: 8, after: 4 },
  { note: 'A#', pitch: 10, after: 5 },
];

function GuitarDiagram({ shape }: { shape: Shape }) {
  const strings = shape.length === 6 ? shape : [0, 0, 0, 0, 0, 0];
  return (
    <svg viewBox="0 0 96 118" className="h-[118px] w-24" role="img" aria-label="Diagrama de guitarra">
      <rect x="0" y="0" width="96" height="118" rx="8" fill="#131926" />
      {[0, 1, 2, 3, 4, 5].map((string) => (
        <line
          key={`s${string}`}
          x1={10 + string * 15}
          x2={10 + string * 15}
          y1={12}
          y2={112}
          stroke="#2A354D"
          strokeWidth="1.5"
        />
      ))}
      {[0, 1, 2, 3, 4, 5].map((fret) => (
        <line
          key={`f${fret}`}
          x1={9}
          x2={85}
          y1={20 + fret * 17}
          y2={20 + fret * 17}
          stroke="#2A354D"
          strokeWidth={fret === 0 ? 3 : 1}
        />
      ))}
      {strings.map((fret, string) => {
        const x = 10 + string * 15;
        if (fret === -1) {
          return (
            <g key={`m${string}`}>
              <line x1={x - 4} y1={8} x2={x + 4} y2={16} stroke="#94A3B8" strokeWidth="1.5" />
              <line x1={x + 4} y1={8} x2={x - 4} y2={16} stroke="#94A3B8" strokeWidth="1.5" />
            </g>
          );
        }
        if (fret === 0) {
          return <circle key={`o${string}`} cx={x} cy={11} r="4" fill="none" stroke="#38BDF8" strokeWidth="1.8" />;
        }
        return <circle key={`p${string}`} cx={x} cy={19 + (fret - 0.5) * 17} r="4.5" fill="#38BDF8" />;
      })}
    </svg>
  );
}

function PianoDiagram({ chord }: { chord: string }) {
  const root = chordRootPitchClass(chord);
  const intervals = chordIntervals(chord);
  const highlighted = useMemo(() => {
    if (root === null) return new Set<number>();
    const bassMatch = /\/([A-Ga-g][#b]?)/.exec(chord);
    const bassRoot = bassMatch ? chordRootPitchClass(bassMatch[1]!) : null;
    const set = new Set(intervals.map((interval) => (root + interval) % 12));
    if (bassRoot !== null) set.add(bassRoot);
    return set;
  }, [chord, intervals, root]);

  return (
    <div className="relative h-16 w-[196px]" role="img" aria-label={`Piano para ${chord}`}>
      <div className="flex">
        {WHITE_KEYS.map((key) => (
          <div
            key={key.note}
            className={`flex h-16 w-7 items-end justify-center rounded-b border border-line text-[9px] pb-1 font-mono ${
              highlighted.has(key.pitch) ? 'bg-accent/80 text-bg' : 'bg-ink text-panel'
            }`}
          >
            {key.note}
          </div>
        ))}
      </div>
      {BLACK_KEYS.map((key) => (
        <div
          key={key.note}
          style={{ left: (key.after + 1) * 28 - 9 }}
          className={`absolute top-0 flex h-10 w-[18px] items-end justify-center rounded-b border border-line pb-1 text-[8px] font-mono ${
            highlighted.has(key.pitch) ? 'bg-accent2 text-bg' : 'bg-[#0B1018] text-muted'
          }`}
        >
          {key.note}
        </div>
      ))}
    </div>
  );
}

export default function ChordDiagrams({ chords }: { chords: string[] }) {
  const visible = chords.slice(0, 8);
  if (!visible.length) return null;

  return (
    <section aria-labelledby="diagrams-title" className="mt-6">
      <h2 id="diagrams-title" className="section-title mb-3">
        Diagramas
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {visible.map((chord) => {
          const shape = GUITAR_SHAPES[chord];
          return (
            <div key={chord} className="rounded-2xl border border-line bg-surface p-3">
              <p className="mb-2 text-center font-mono text-sm font-semibold text-accent">{chord}</p>
              <div className="flex flex-col items-center gap-3">
                <GuitarDiagram shape={shape ?? [0, 0, 0, 0, 0, 0]} />
                {!shape ? <p className="text-[10px] text-muted">Formación genérica</p> : null}
                <PianoDiagram chord={chord} />
              </div>
            </div>
          );
        })}
      </div>
      {chords.length > visible.length ? (
        <p className="mt-2 text-center text-xs text-muted">Mostrando los primeros {visible.length} acordes</p>
      ) : null}
    </section>
  );
}
