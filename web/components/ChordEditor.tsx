'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  WandSparkles,
} from 'lucide-react';
import {
  CHORD_SUFFIXES,
  COMMON_CHORDS,
  caretToLineIndex,
  emptyContent,
  getRepeatChords,
  parseContent,
  setRepeatChords,
} from '@/lib/chords';
import type { ChordMark, Paragraph, SongContent } from '@/lib/types';
import SongLyrics from '@/components/SongLyrics';
import { Modal } from '@/components/Ui';

const QUICK_TITLES = ['Estrofa', 'Coro', 'Puente', 'Intro', 'Outro', 'Instrumental'];

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function clampFabPosition(pos: { right: number; bottom: number }) {
  if (typeof window === 'undefined') return pos;
  return {
    right: clamp(pos.right, 8, Math.max(8, window.innerWidth - 64)),
    bottom: clamp(pos.bottom, 80, Math.max(80, window.innerHeight - 88)),
  };
}

function splitPastedParagraphs(raw: string): string[] {
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  return normalized
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function fitMarks(text: string, marks: ChordMark[]): ChordMark[] {
  const lines = text.split('\n');
  return marks
    .filter((mark) => mark.line >= 0 && mark.line < lines.length)
    .map((mark) => ({ ...mark, index: Math.min(mark.index, lines[mark.line]!.length) }));
}

function shiftMarksFromLine(marks: ChordMark[], line: number): ChordMark[] {
  return marks.map((mark) => ({ ...mark, line: mark.line >= line ? mark.line + 1 : mark.line }));
}

function ensureParagraphs(content: SongContent): SongContent {
  return content.paragraphs.length ? content : emptyContent();
}

function parsePosition(key: string): { paragraphId: string; line: number; index: number } | null {
  const parts = key.split(':');
  if (parts.length !== 3) return null;
  const line = Number(parts[1]);
  const index = Number(parts[2]);
  if (!Number.isInteger(line) || !Number.isInteger(index)) return null;
  return { paragraphId: parts[0]!, line, index };
}

export default function ChordEditor({
  initialContent,
  onChange,
}: {
  initialContent?: SongContent | string;
  onChange?: (content: SongContent) => void;
}) {
  const [content, setContent] = useState<SongContent>(() => ensureParagraphs(parseContent(initialContent)));
  const [activeParagraphId, setActiveParagraphId] = useState<string | null>(null);
  const [targets, setTargets] = useState<Record<string, number | null>>({});
  const [caret, setCaret] = useState<{ line: number; index: number } | null>(null);
  const [chordInput, setChordInput] = useState('C');
  const [query, setQuery] = useState('');
  const [multiMode, setMultiMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [assistant, setAssistant] = useState(false);
  const [assistantIndex, setAssistantIndex] = useState(0);
  const [assistantChord, setAssistantChord] = useState('C');
  const [preview, setPreview] = useState(false);
  const [previewOffset, setPreviewOffset] = useState(0);
  const [fabPos, setFabPos] = useState({ right: 20, bottom: 96 });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const fabDrag = useRef<{ x: number; y: number; right: number; bottom: number; moved: boolean } | null>(null);

  useEffect(() => {
    const onResize = () => setFabPos((current) => clampFabPosition(current));
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const emit = (next: SongContent) => {
    setContent(next);
    onChange?.(next);
  };

  const activeParagraph =
    content.paragraphs.find((paragraph) => paragraph.id === activeParagraphId) ?? content.paragraphs[0] ?? null;

  const targetFor = (paragraph: Paragraph) => {
    const value = targets[paragraph.id] ?? null;
    return value !== null && value <= paragraph.repetitions ? value : null;
  };
  const target = activeParagraph ? targetFor(activeParagraph) : null;
  const setTargetFor = (paragraphId: string, next: number | null) =>
    setTargets((current) => ({ ...current, [paragraphId]: next }));
  const setTarget = (next: number | null) => {
    if (activeParagraph) setTargetFor(activeParagraph.id, next);
  };
  const marksFor = (paragraph: Paragraph, rep: number | null = targetFor(paragraph)) =>
    rep === null ? paragraph.chords : getRepeatChords(paragraph, rep);

  const filteredChords = useMemo(() => {
    const term = query.trim().toLowerCase();
    return COMMON_CHORDS.filter((chord) => chord.toLowerCase().includes(term)).slice(0, 18);
  }, [query]);

  const selectedPositions = useMemo(
    () =>
      selected.filter((key) => {
        const position = parsePosition(key);
        if (!position) return false;
        const paragraph = content.paragraphs.find((item) => item.id === position.paragraphId);
        if (!paragraph) return false;
        const lines = paragraph.text.split('\n');
        return (
          position.line >= 0 &&
          position.line < lines.length &&
          position.index >= 0 &&
          position.index <= lines[position.line]!.length
        );
      }),
    [selected, content],
  );

  const assistantKey = selectedPositions[assistantIndex] ?? null;

  const updateParagraph = (id: string, update: (paragraph: Paragraph) => Paragraph) => {
    emit({
      version: 2,
      paragraphs: content.paragraphs.map((paragraph) => (paragraph.id === id ? update(paragraph) : paragraph)),
    });
  };

  const writeMarks = (paragraph: Paragraph, rep: number | null, marks: ChordMark[]) => {
    updateParagraph(paragraph.id, (current) =>
      rep === null ? { ...current, chords: marks } : setRepeatChords(current, rep, marks),
    );
  };

  const focusParagraph = (paragraph: Paragraph) => {
    if (activeParagraphId !== paragraph.id) {
      setActiveParagraphId(paragraph.id);
      setCaret(null);
    }
  };

  const pasteParagraphs = (paragraph: Paragraph, raw: string) => {
    const blocks = splitPastedParagraphs(raw);
    if (!blocks.length) return;
    const created: Paragraph[] = blocks.map((text, index) => ({
      id: newId('paragraph'),
      title: index === 0 ? paragraph.title || 'Estrofa' : 'Estrofa',
      text,
      repetitions: index === 0 ? paragraph.repetitions : 1,
      chords: [],
    }));
    const index = content.paragraphs.findIndex((item) => item.id === paragraph.id);
    const paragraphs = [...content.paragraphs];
    paragraphs.splice(index < 0 ? paragraphs.length : index, 1, ...created);
    emit({ version: 2, paragraphs });
    setActiveParagraphId(created[0]!.id);
    setTargetFor(created[0]!.id, null);
    setCaret(null);
  };

  const updateText = (paragraph: Paragraph, text: string, selectionStart: number) => {
    updateParagraph(paragraph.id, (current) => {
      const next: Paragraph = {
        ...current,
        text,
        chords: fitMarks(text, current.chords),
      };
      if (current.repeatChords) {
        next.repeatChords = Object.fromEntries(
          Object.entries(current.repeatChords).map(([key, marks]) => [key, fitMarks(text, marks)]),
        );
      }
      return next;
    });
    setCaret(caretToLineIndex(text, selectionStart));
  };

  const insertChordGap = (paragraph: Paragraph) => {
    const lines = paragraph.text.split('\n');
    const line = clamp(caret?.line ?? lines.length - 1, 0, lines.length - 1) + 1;
    updateParagraph(paragraph.id, (current) => {
      const nextLines = current.text.split('\n');
      nextLines.splice(line, 0, '');
      const shift = (marks: ChordMark[]) => shiftMarksFromLine(marks, line);
      const next: Paragraph = { ...current, text: nextLines.join('\n'), chords: shift(current.chords) };
      if (current.repeatChords) {
        next.repeatChords = Object.fromEntries(
          Object.entries(current.repeatChords).map(([key, marks]) => [key, shift(marks)]),
        );
      }
      return next;
    });
    setActiveParagraphId(paragraph.id);
    setCaret({ line, index: 0 });
  };

  const insertChord = () => {
    const chord = chordInput.trim();
    if (!chord || !activeParagraph) return;
    const lines = activeParagraph.text.split('\n');
    const line = clamp(caret?.line ?? 0, 0, lines.length - 1);
    const index = clamp(caret?.index ?? 0, 0, lines[line]!.length);
    const rep = targetFor(activeParagraph);
    writeMarks(activeParagraph, rep, [
      ...marksFor(activeParagraph, rep),
      { id: newId('chord'), chord, line, index },
    ]);
  };

  const applyChordsAt = (keys: string[], chord: string) => {
    const cleanChord = chord.trim();
    if (!cleanChord) return;
    const groups = new Map<string, Set<string>>();
    for (const key of keys) {
      const position = parsePosition(key);
      if (!position) continue;
      const positions = groups.get(position.paragraphId) ?? new Set<string>();
      positions.add(`${position.line}:${position.index}`);
      groups.set(position.paragraphId, positions);
    }
    if (!groups.size) return;
    emit({
      version: 2,
      paragraphs: content.paragraphs.map((paragraph) => {
        const positions = groups.get(paragraph.id);
        if (!positions) return paragraph;
        const rep = targetFor(paragraph);
        const kept = marksFor(paragraph, rep).filter((mark) => !positions.has(`${mark.line}:${mark.index}`));
        const added = Array.from(positions).flatMap((position) => {
          const [lineText, indexText] = position.split(':');
          const line = Number(lineText);
          const index = Number(indexText);
          if (!Number.isInteger(line) || !Number.isInteger(index)) return [];
          return [{ id: newId('chord'), chord: cleanChord, line, index }];
        });
        const next = [...kept, ...added].sort((a, b) => a.line - b.line || a.index - b.index);
        return rep === null ? { ...paragraph, chords: next } : setRepeatChords(paragraph, rep, next);
      }),
    });
  };

  const moveMark = (paragraphId: string, markId: string, axis: 'index' | 'line', delta: number) => {
    const paragraph = content.paragraphs.find((item) => item.id === paragraphId);
    if (!paragraph) return;
    const rep = targetFor(paragraph);
    const lines = paragraph.text.split('\n');
    const next = marksFor(paragraph, rep).map((mark) => {
      if (mark.id !== markId) return mark;
      if (axis === 'index') {
        return { ...mark, index: clamp(mark.index + delta, 0, lines[mark.line]?.length ?? 0) };
      }
      return { ...mark, line: clamp(mark.line + delta, 0, lines.length - 1) };
    });
    writeMarks(paragraph, rep, next);
  };

  const editMark = (paragraph: Paragraph, mark: ChordMark) => {
    focusParagraph(paragraph);
    setCaret({ line: mark.line, index: mark.index });
    setChordInput(mark.chord);
    setMultiMode(false);
    setAssistant(false);
  };

  const deleteMark = (paragraph: Paragraph, markId: string) => {
    const rep = targetFor(paragraph);
    writeMarks(
      paragraph,
      rep,
      marksFor(paragraph, rep).filter((mark) => mark.id !== markId),
    );
  };

  const addParagraph = (afterIndex: number) => {
    const paragraph: Paragraph = {
      id: newId('paragraph'),
      title: 'Estrofa',
      text: '',
      repetitions: 1,
      chords: [],
    };
    const paragraphs = [...content.paragraphs];
    paragraphs.splice(afterIndex + 1, 0, paragraph);
    emit({ version: 2, paragraphs });
    setActiveParagraphId(paragraph.id);
    setTargetFor(paragraph.id, null);
    setCaret({ line: 0, index: 0 });
  };

  const removeParagraph = (index: number) => {
    if (content.paragraphs.length <= 1) return;
    const removed = content.paragraphs[index];
    emit({ version: 2, paragraphs: content.paragraphs.filter((_, position) => position !== index) });
    if (removed && removed.id === activeParagraphId) {
      setActiveParagraphId(null);
      setTargetFor(removed.id, null);
    }
  };

  const moveParagraph = (index: number, delta: number) => {
    const destination = index + delta;
    if (destination < 0 || destination >= content.paragraphs.length) return;
    const paragraphs = [...content.paragraphs];
    const [paragraph] = paragraphs.splice(index, 1);
    if (!paragraph) return;
    paragraphs.splice(destination, 0, paragraph);
    emit({ version: 2, paragraphs });
  };

  const customizeRepetition = () => {
    if (!activeParagraph || target === null) return;
    const copy = activeParagraph.chords.map((mark) => ({ ...mark, id: newId('chord') }));
    updateParagraph(activeParagraph.id, (paragraph) => setRepeatChords(paragraph, target, copy));
  };

  const useBaseChords = () => {
    if (!activeParagraph || target === null) return;
    updateParagraph(activeParagraph.id, (paragraph) => {
      const repeatChords = { ...(paragraph.repeatChords ?? {}) };
      delete repeatChords[String(target - 1)];
      const next: Paragraph = { ...paragraph };
      if (Object.keys(repeatChords).length) next.repeatChords = repeatChords;
      else delete next.repeatChords;
      return next;
    });
  };

  const applyModifier = (modifier: string) => {
    const value = chordInput.trim() || 'C';
    if (modifier === '#' || modifier === 'b') {
      const match = /^([A-Ga-g])([#b]?)(.*)$/.exec(value);
      setChordInput(
        match
          ? `${match[1]}${match[2] === modifier ? '' : modifier}${match[3]}`
          : `${value}${modifier}`,
      );
      return;
    }
    const match = /^([A-Ga-g][#b]?)(.*)$/.exec(value);
    setChordInput(match ? `${match[1]}${modifier}` : `${value}${modifier}`);
  };

  const togglePosition = (key: string) => {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const assignAssistant = () => {
    if (!assistantKey) return;
    applyChordsAt([assistantKey], assistantChord);
    if (assistantIndex + 1 >= selectedPositions.length) {
      setAssistant(false);
      setAssistantIndex(0);
      setSelected([]);
    } else {
      setAssistantIndex(assistantIndex + 1);
    }
  };

  const onChordKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (assistant) assignAssistant();
    else if (!multiMode) insertChord();
  };

  const onFabPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    fabDrag.current = {
      x: event.clientX,
      y: event.clientY,
      right: fabPos.right,
      bottom: fabPos.bottom,
      moved: false,
    };
  };

  const onFabPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = fabDrag.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    setFabPos(clampFabPosition({ right: drag.right - dx, bottom: drag.bottom - dy }));
  };

  const onFabPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = fabDrag.current;
    fabDrag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag && !drag.moved) setPaletteOpen(true);
  };

  const isCustomized =
    target !== null &&
    !!activeParagraph?.repeatChords &&
    Object.prototype.hasOwnProperty.call(activeParagraph.repeatChords, String(target - 1));

  const renderPalette = (idPrefix: string) => (
    <section className="card space-y-3" aria-labelledby={`${idPrefix}-chord-selector-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${idPrefix}-chord-selector-title`} className="section-title">
          Acorde
        </h3>
        <button
          type="button"
          role="switch"
          aria-checked={multiMode}
          className={`chip transition ${multiMode ? 'border-accent text-accent' : ''}`}
          onClick={() => {
            setMultiMode(!multiMode);
            setAssistant(false);
          }}
        >
          <WandSparkles size={13} />
          Modo selección múltiple
        </button>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
        <input
          className="input pl-9 font-mono"
          value={chordInput}
          onChange={(event) => setChordInput(event.target.value)}
          onKeyDown={onChordKeyDown}
          aria-label="Acorde actual"
          placeholder="C, Am7, F#m..."
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHORD_SUFFIXES.map((suffix) => (
          <button
            key={suffix || 'root'}
            type="button"
            className="rounded-lg border border-line bg-panel px-2 py-1 font-mono text-xs text-muted transition hover:border-accent/50 hover:text-accent"
            onClick={() => applyModifier(suffix)}
          >
            {suffix || 'raíz'}
          </button>
        ))}
        {['#', 'b'].map((modifier) => (
          <button
            key={modifier}
            type="button"
            className="rounded-lg border border-line bg-panel px-2 py-1 font-mono text-xs text-muted transition hover:border-accent/50 hover:text-accent"
            onClick={() => applyModifier(modifier)}
          >
            {modifier}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filteredChords.map((chord) => (
          <button
            key={chord}
            type="button"
            onClick={() => setChordInput(chord)}
            className={`rounded-lg border px-2 py-1 font-mono text-xs transition ${
              chordInput === chord
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-line bg-panel text-muted hover:text-ink'
            }`}
          >
            {chord}
          </button>
        ))}
      </div>

      <div className="relative">
        <input
          className="input pl-9"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Buscar acorde"
          placeholder="Buscar acorde..."
        />
        <Search size={15} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
      </div>

      {!multiMode ? (
        <button type="button" className="btn btn-primary w-full" onClick={insertChord}>
          <Plus size={16} /> Insertar acorde en el cursor
        </button>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            className="btn w-full"
            disabled={!selectedPositions.length || !chordInput.trim()}
            onClick={() => applyChordsAt(selectedPositions, chordInput)}
          >
            <Check size={16} /> Aplicar a todas las posiciones ({selectedPositions.length})
          </button>
          <button
            type="button"
            className={`btn w-full ${assistant ? 'border-accent text-accent' : ''}`}
            disabled={!selectedPositions.length}
            onClick={() => {
              setAssistant(!assistant);
              setAssistantIndex(0);
              setAssistantChord(chordInput || 'C');
            }}
          >
            <WandSparkles size={16} /> Asistente paso a paso
          </button>
          {assistant ? (
            <div className="rounded-xl border border-accent/40 bg-accent/10 p-3">
              <p className="mb-2 text-xs text-accent">
                Marcador {Math.min(assistantIndex + 1, selectedPositions.length)} de {selectedPositions.length}
              </p>
              <div className="flex gap-2">
                <input
                  className="input font-mono"
                  value={assistantChord}
                  onChange={(event) => setAssistantChord(event.target.value)}
                  onKeyDown={onChordKeyDown}
                  aria-label="Acorde del asistente"
                />
                <button type="button" className="btn btn-primary shrink-0" onClick={assignAssistant}>
                  Asignar
                </button>
              </div>
              <p className="mt-2 text-[11px] text-muted">
                Pulsa Enter o haz clic en el carácter resaltado.
              </p>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      <section className="card space-y-3" aria-labelledby="target-title">
        <h3 id="target-title" className="section-title">
          Destino de acordes
        </h3>
        <p className="text-xs text-muted">
          {activeParagraph
            ? `Párrafo ${content.paragraphs.indexOf(activeParagraph) + 1} · ${activeParagraph.title || 'Estrofa'}`
            : 'Sin párrafos'}
          {caret ? ` · cursor @${caret.line}:${caret.index}` : ''}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={`chip transition ${target === null ? 'border-accent text-accent' : ''}`}
            onClick={() => setTarget(null)}
            aria-pressed={target === null}
          >
            Base
          </button>
          {activeParagraph
            ? Array.from({ length: activeParagraph.repetitions }, (_, position) => position + 1).map((rep) => (
                <button
                  key={rep}
                  type="button"
                  className={`chip transition ${target === rep ? 'border-accent text-accent' : ''}`}
                  onClick={() => setTarget(rep)}
                  aria-pressed={target === rep}
                >
                  Rep {rep}
                </button>
              ))
            : null}
        </div>
        {target !== null && activeParagraph ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn text-xs"
              disabled={isCustomized}
              onClick={customizeRepetition}
            >
              <Plus size={13} /> Personalizar esta repetición
            </button>
            <button type="button" className="btn text-xs" disabled={!isCustomized} onClick={useBaseChords}>
              Usar acordes base
            </button>
          </div>
        ) : null}
      </section>

      {renderPalette('inline')}

      <section className="space-y-3" aria-labelledby="paragraphs-title">
        <div className="flex items-center justify-between">
          <h3 id="paragraphs-title" className="section-title">
            Letra y acordes
          </h3>
          <span className="text-xs text-muted">{content.paragraphs.length} párrafos</span>
        </div>

        {content.paragraphs.map((paragraph, paragraphIndex) => {
          const rep = targetFor(paragraph);
          const marks = marksFor(paragraph, rep);
          const isActive = activeParagraph?.id === paragraph.id;
          return (
            <div
              key={paragraph.id}
              className={`card space-y-3 ${isActive ? 'border-accent/50' : ''}`}
              onFocus={() => focusParagraph(paragraph)}
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="input font-script text-xl"
                  value={paragraph.title}
                  onChange={(event) =>
                    updateParagraph(paragraph.id, (current) => ({ ...current, title: event.target.value }))
                  }
                  onFocus={() => focusParagraph(paragraph)}
                  aria-label={`Título del párrafo ${paragraphIndex + 1}`}
                  placeholder="Título de sección"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TITLES.map((title) => (
                  <button
                    key={title}
                    type="button"
                    className={`chip transition ${paragraph.title === title ? 'border-accent text-accent' : ''}`}
                    onClick={() =>
                      updateParagraph(paragraph.id, (current) => ({ ...current, title }))
                    }
                  >
                    {title}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-28">
                  <label className="label" htmlFor={`repetitions-${paragraph.id}`}>
                    Repeticiones
                  </label>
                  <input
                    id={`repetitions-${paragraph.id}`}
                    className="input"
                    type="number"
                    min={1}
                    max={20}
                    value={paragraph.repetitions}
                    onChange={(event) => {
                      const repetitions = clamp(Number(event.target.value) || 1, 1, 20);
                      updateParagraph(paragraph.id, (current) => ({ ...current, repetitions }));
                      const currentTarget = targetFor(paragraph);
                      if (currentTarget !== null && currentTarget > repetitions) setTargetFor(paragraph.id, null);
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pb-2.5" aria-label="Sección de acordes de este párrafo">
                  <button
                    type="button"
                    className={`chip transition ${rep === null ? 'border-accent text-accent' : ''}`}
                    onClick={() => {
                      focusParagraph(paragraph);
                      setTargetFor(paragraph.id, null);
                    }}
                    aria-pressed={rep === null}
                  >
                    Base
                  </button>
                  {Array.from({ length: paragraph.repetitions }, (_, position) => position + 1).map((position) => (
                    <button
                      key={position}
                      type="button"
                      className={`chip transition ${rep === position ? 'border-accent text-accent' : ''}`}
                      onClick={() => {
                        focusParagraph(paragraph);
                        setTargetFor(paragraph.id, position);
                      }}
                      aria-pressed={rep === position}
                    >
                      Rep {position}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex min-h-6 flex-wrap items-center gap-1.5">
                {marks.length ? (
                  marks.map((mark) => (
                    <span
                      key={mark.id}
                      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] text-accent"
                    >
                      <span className="text-muted/70">@{mark.line}:{mark.index}</span>
                      {mark.chord}
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-ink"
                        onClick={() => moveMark(paragraph.id, mark.id, 'index', -1)}
                        aria-label={`Mover ${mark.chord} a la izquierda`}
                      >
                        <ArrowLeft size={12} />
                      </button>
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-ink"
                        onClick={() => moveMark(paragraph.id, mark.id, 'index', 1)}
                        aria-label={`Mover ${mark.chord} a la derecha`}
                      >
                        <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-ink"
                        onClick={() => moveMark(paragraph.id, mark.id, 'line', -1)}
                        aria-label={`Mover ${mark.chord} a la línea anterior`}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-ink"
                        onClick={() => moveMark(paragraph.id, mark.id, 'line', 1)}
                        aria-label={`Mover ${mark.chord} a la línea siguiente`}
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-ink"
                        onClick={() => editMark(paragraph, mark)}
                        aria-label={`Editar ${mark.chord}`}
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        className="rounded p-0.5 hover:text-red-300"
                        onClick={() => deleteMark(paragraph, mark.id)}
                        aria-label={`Eliminar ${mark.chord}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-muted/60">Sin acordes en este destino</span>
                )}
              </div>

              {multiMode ? (
                <div className="space-y-1">
                  {paragraph.text.split('\n').map((lineText, lineIndex) => (
                    <div
                      key={lineIndex}
                      className="overflow-x-auto whitespace-pre font-mono text-[15px] leading-7"
                    >
                      <span className="mr-2 text-[10px] text-muted">{lineIndex + 1}</span>
                      {Array.from(lineText).map((char, charIndex) => {
                        const key = `${paragraph.id}:${lineIndex}:${charIndex}`;
                        const isSelected = selectedPositions.includes(key);
                        const isCurrent = assistant && assistantKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              focusParagraph(paragraph);
                              if (assistant && isCurrent) {
                                assignAssistant();
                                return;
                              }
                              togglePosition(key);
                              setCaret({ line: lineIndex, index: charIndex });
                            }}
                            aria-label={`Párrafo ${paragraphIndex + 1}, línea ${lineIndex + 1}, posición ${charIndex}, ${char === ' ' ? 'espacio' : char}`}
                            aria-pressed={isSelected}
                            className={`inline-flex h-7 w-[1ch] items-center justify-center rounded-sm transition ${
                              isCurrent
                                ? 'bg-accent2 text-bg ring-1 ring-accent'
                                : isSelected
                                  ? 'bg-accent/30 text-ink'
                                  : 'hover:bg-line'
                            }`}
                          >
                            {char === ' ' ? '·' : char}
                          </button>
                        );
                      })}
                      {!lineText ? (
                        <button
                          key={`${paragraph.id}:${lineIndex}:gap`}
                          type="button"
                          onClick={() => {
                            focusParagraph(paragraph);
                            const gapKey = `${paragraph.id}:${lineIndex}:0`;
                            if (assistant && assistantKey === gapKey) {
                              assignAssistant();
                              return;
                            }
                            togglePosition(gapKey);
                            setCaret({ line: lineIndex, index: 0 });
                          }}
                          aria-label={`Párrafo ${paragraphIndex + 1}, línea ${lineIndex + 1}, hueco de acordes`}
                          className="inline-flex h-7 w-8 items-center justify-center rounded-sm border border-dashed border-line text-muted transition hover:border-accent hover:text-accent"
                        >
                          ·
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <textarea
                  className="input min-h-24 resize-y font-mono text-[15px] leading-7"
                  value={paragraph.text}
                  onChange={(event) =>
                    updateText(paragraph, event.target.value, event.target.selectionStart ?? event.target.value.length)
                  }
                  onPaste={(event) => {
                    const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
                    if (!/\n\s*\n/.test(text)) return;
                    event.preventDefault();
                    pasteParagraphs(paragraph, text);
                  }}
                  onSelect={(event) => {
                    focusParagraph(paragraph);
                    setCaret(caretToLineIndex(event.currentTarget.value, event.currentTarget.selectionStart ?? 0));
                  }}
                  aria-label={`Texto del párrafo ${paragraphIndex + 1}`}
                  placeholder={`Escribe la letra del párrafo ${paragraphIndex + 1}`}
                  rows={Math.max(2, paragraph.text.split('\n').length)}
                />
              )}

              <div className="flex items-center gap-1 border-t border-line pt-2">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => moveParagraph(paragraphIndex, -1)}
                  disabled={paragraphIndex === 0}
                  aria-label={`Subir párrafo ${paragraphIndex + 1}`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => moveParagraph(paragraphIndex, 1)}
                  disabled={paragraphIndex === content.paragraphs.length - 1}
                  aria-label={`Bajar párrafo ${paragraphIndex + 1}`}
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  className="btn ml-1 text-xs"
                  onClick={() => addParagraph(paragraphIndex)}
                  aria-label={`Añadir párrafo después de ${paragraphIndex + 1}`}
                >
                  <Plus size={13} /> Añadir
                </button>
                <button
                  type="button"
                  className="btn text-xs"
                  onClick={() => insertChordGap(paragraph)}
                  title="Línea vacía para colocar acordes o marcar un corte"
                  aria-label={`Añadir hueco de acordes en el párrafo ${paragraphIndex + 1}`}
                >
                  <Plus size={13} /> Hueco de acordes
                </button>
                <button
                  type="button"
                  className="icon-btn ml-auto hover:text-red-300"
                  onClick={() => removeParagraph(paragraphIndex)}
                  disabled={content.paragraphs.length <= 1}
                  aria-label={`Eliminar párrafo ${paragraphIndex + 1}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}

        <button type="button" className="btn w-full" onClick={() => addParagraph(content.paragraphs.length - 1)}>
          <Plus size={16} /> Añadir párrafo
        </button>
      </section>

      <section className="card space-y-3" aria-labelledby="preview-title">
        <button
          type="button"
          className="btn w-full"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          <Eye size={15} /> {preview ? 'Ocultar previsualización' : 'Previsualizar canción'}
        </button>
        {preview ? (
          <div className="space-y-3 rounded-xl border border-line bg-panel p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 id="preview-title" className="section-title">
                Vista previa
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn"
                  disabled={previewOffset <= -12}
                  onClick={() => setPreviewOffset(Math.max(-12, previewOffset - 1))}
                  aria-label="Bajar medio tono en la vista previa"
                >
                  −½
                </button>
                <span className="w-8 text-center font-mono text-xs text-muted">
                  {previewOffset > 0 ? '+' : ''}
                  {previewOffset}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={previewOffset >= 12}
                  onClick={() => setPreviewOffset(Math.min(12, previewOffset + 1))}
                  aria-label="Subir medio tono en la vista previa"
                >
                  +½
                </button>
              </div>
            </div>
            <SongLyrics content={content} offset={previewOffset} showChords />
          </div>
        ) : null}
      </section>

      <button
        type="button"
        className="fixed z-40 flex h-14 w-14 touch-none items-center justify-center rounded-full bg-accent text-bg shadow-phone ring-1 ring-accent/50"
        style={{ right: fabPos.right, bottom: fabPos.bottom }}
        onPointerDown={onFabPointerDown}
        onPointerMove={onFabPointerMove}
        onPointerUp={onFabPointerUp}
        onPointerCancel={() => {
          fabDrag.current = null;
        }}
        aria-label="Abrir selector de acordes flotante"
        title="Arrastra para mover · toca para abrir"
      >
        <WandSparkles size={22} />
      </button>

      <Modal open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Selector rápido">
        <div className="max-h-[70vh] overflow-y-auto pr-1">{renderPalette('fab')}</div>
      </Modal>
    </div>
  );
}
