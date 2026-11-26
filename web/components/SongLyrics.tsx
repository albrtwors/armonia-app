'use client';

import { getRepeatChords, transposeChord } from '@/lib/chords';
import type { SongContent } from '@/lib/types';

export default function SongLyrics({
  content,
  offset = 0,
  showChords = true,
  activeChord,
  onChordClick,
}: {
  content: SongContent;
  offset?: number;
  showChords?: boolean;
  activeChord?: string | null;
  onChordClick?: (chord: string) => void;
}) {
  const paragraphs = content.paragraphs;
  if (!paragraphs.length || paragraphs.every((paragraph) => !paragraph.text.trim())) {
    return <p className="py-8 text-center text-sm text-muted">Esta versión aún no tiene letra.</p>;
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div className="min-w-max space-y-5">
        {paragraphs.map((paragraph) => (
          <section key={paragraph.id} className="space-y-2">
            <h3 className="section-title text-accent/80">{paragraph.title || 'Estrofa'}</h3>
            {Array.from({ length: paragraph.repetitions }, (_, position) => position + 1).map((rep) => {
              const marks = getRepeatChords(paragraph, rep);
              const lines = paragraph.text.split('\n');
              return (
                <div key={rep} className="space-y-0.5">
                  {paragraph.repetitions > 1 ? (
                    <p className="text-[11px] uppercase tracking-wider text-muted/70">
                      {paragraph.title || 'Estrofa'} · Repetición {rep}/{paragraph.repetitions}
                    </p>
                  ) : null}
                  {lines.map((text, lineIndex) => {
                    const lineMarks = marks.filter((mark) => mark.line === lineIndex);
                    return (
                      <div key={lineIndex} className="relative min-h-[2.4rem] py-0.5">
                        {showChords
                          ? lineMarks.map((mark) => {
                              const chord = transposeChord(mark.chord, offset);
                              const active = activeChord === chord;
                              return (
                                <button
                                  key={mark.id}
                                  type="button"
                                  style={{ left: `calc(${mark.index} * 1ch)` }}
                                  onClick={() => onChordClick?.(chord)}
                                  aria-pressed={active}
                                  aria-label={`Acorde ${chord}`}
                                  className={`absolute top-0 z-10 rounded px-1 font-mono text-[11px] font-semibold leading-5 transition ${
                                    active ? 'bg-accent text-bg' : 'text-accent hover:bg-accent/20'
                                  }`}
                                >
                                  {chord}
                                </button>
                              );
                            })
                          : null}
                        <p
                          className={`whitespace-pre font-mono text-[15px] leading-8 text-ink ${
                            showChords && lineMarks.length ? 'pt-4' : ''
                          }`}
                        >
                          {text || '\u00A0'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
