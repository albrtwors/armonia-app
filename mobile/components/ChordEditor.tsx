import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Trash2,
  WandSparkles,
} from 'lucide-react-native';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import SongLyrics from '@/components/SongLyrics';
import { Card, Chip, IconButton, Input, PrimaryButton, SectionTitle } from '@/components/Ui';
import {
  CHORD_SUFFIXES,
  COMMON_CHORDS,
  PARAGRAPH_TITLES,
  caretToLineIndex,
  emptyContent,
  getRepeatChords,
  lineIndexToOffset,
  parseContent,
  setRepeatChords,
} from '@/lib/chords';
import type { ChordMark, Paragraph, SongContent } from '@/lib/types';

type Caret = { line: number; index: number };
type Target = { kind: 'base' } | { kind: 'rep'; rep: number };
type SelectionKey = { paragraphId: string; targetKey: string; line: number; index: number };

const BASE_TARGET: Target = { kind: 'base' };

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function targetKey(target: Target) {
  return target.kind === 'base' ? 'base' : String(target.rep);
}

function getTargetMarks(paragraph: Paragraph, target: Target): ChordMark[] {
  return target.kind === 'base' ? paragraph.chords : getRepeatChords(paragraph, target.rep);
}

function applyTargetMarks(paragraph: Paragraph, target: Target, marks: ChordMark[]): Paragraph {
  return target.kind === 'base'
    ? { ...paragraph, chords: marks }
    : setRepeatChords(paragraph, target.rep, marks);
}

function parseSelectionKey(key: string): SelectionKey | null {
  const parts = key.split('|');
  if (parts.length !== 4) return null;
  const line = Number(parts[2]);
  const index = Number(parts[3]);
  if (!Number.isFinite(line) || !Number.isFinite(index)) return null;
  return { paragraphId: parts[0] ?? '', targetKey: parts[1] ?? '', line, index };
}

function createParagraph(): Paragraph {
  return { id: newId('p'), title: 'Estrofa', text: '', repetitions: 1, chords: [] };
}

export default function ChordEditor({
  initialContent,
  onChange,
}: {
  initialContent?: SongContent | string;
  onChange?: (content: SongContent) => void;
}) {
  const [content, setContent] = useState<SongContent>(() => {
    const parsed = parseContent(initialContent);
    return parsed.paragraphs.length ? parsed : emptyContent();
  });
  const [activeParagraphId, setActiveParagraphId] = useState<string>(
    () => parseContent(initialContent).paragraphs[0]?.id ?? '',
  );
  const [caret, setCaret] = useState<Caret>({ line: 0, index: 0 });
  const [target, setTarget] = useState<Target>(BASE_TARGET);
  const [chordInput, setChordInput] = useState('C');
  const [query, setQuery] = useState('');
  const [multiMode, setMultiMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [assistant, setAssistant] = useState(false);
  const [assistantIndex, setAssistantIndex] = useState(0);
  const [assistantChord, setAssistantChord] = useState('C');
  const [preview, setPreview] = useState(false);
  const [previewOffset, setPreviewOffset] = useState(-1);

  const emit = (next: SongContent) => {
    setContent(next);
    onChange?.(next);
  };

  const activeParagraph = content.paragraphs.find((item) => item.id === activeParagraphId) ?? null;

  const filteredChords = useMemo(() => {
    const term = query.trim().toLowerCase();
    return COMMON_CHORDS.filter((chord) => chord.toLowerCase().includes(term)).slice(0, 18);
  }, [query]);

  const selectedPositions = useMemo(() => {
    if (!activeParagraph) return [];
    return selected.filter((key) => {
      const parsed = parseSelectionKey(key);
      if (!parsed || parsed.paragraphId !== activeParagraph.id || parsed.targetKey !== targetKey(target)) {
        return false;
      }
      const line = activeParagraph.text.split('\n')[parsed.line];
      return line !== undefined && parsed.index <= line.length;
    });
  }, [selected, activeParagraph, target]);

  const assistantKey = selectedPositions[assistantIndex] ?? null;

  const updateParagraph = (paragraphId: string, update: (paragraph: Paragraph) => Paragraph) => {
    emit({
      ...content,
      paragraphs: content.paragraphs.map((paragraph) =>
        paragraph.id === paragraphId ? update(paragraph) : paragraph,
      ),
    });
  };

  const updateMarks = (
    paragraphId: string,
    currentTarget: Target,
    update: (marks: ChordMark[]) => ChordMark[],
  ) => {
    updateParagraph(paragraphId, (paragraph) =>
      applyTargetMarks(paragraph, currentTarget, update(getTargetMarks(paragraph, currentTarget))),
    );
  };

  const changeTarget = (paragraph: Paragraph, next: Target) => {
    setActiveParagraphId(paragraph.id);
    setTarget(next);
    setSelected([]);
    setAssistant(false);
    setAssistantIndex(0);
    setCaret({ line: 0, index: 0 });
  };

  const updateText = (paragraph: Paragraph, text: string) => {
    const offset = lineIndexToOffset(paragraph.text, caret.line, caret.index);
    updateParagraph(paragraph.id, (current) => ({ ...current, text }));
    if (activeParagraphId === paragraph.id) {
      setCaret(caretToLineIndex(text, offset));
    }
  };

  const insertChord = () => {
    const chord = chordInput.trim();
    if (!chord) return;
    const lines = (activeParagraph?.text ?? '').split('\n');
    const line = Math.max(0, Math.min(caret.line, lines.length - 1));
    const index = Math.max(0, Math.min(caret.index, lines[line]?.length ?? 0));
    const mark: ChordMark = { id: newId('chord'), chord, line, index };

    if (!activeParagraph) {
      const paragraph = applyTargetMarks(createParagraph(), target, [mark]);
      emit({ version: 2, paragraphs: [paragraph] });
      setActiveParagraphId(paragraph.id);
      return;
    }
    updateMarks(activeParagraph.id, target, (marks) => [...marks, mark]);
  };

  const applyChordsAt = (keys: string[], chord: string) => {
    const cleanChord = chord.trim();
    if (!cleanChord || !activeParagraph) return;
    const positions = new Map<number, Set<number>>();
    for (const key of keys) {
      const parsed = parseSelectionKey(key);
      if (!parsed) continue;
      const line = positions.get(parsed.line) ?? new Set<number>();
      line.add(parsed.index);
      positions.set(parsed.line, line);
    }
    updateMarks(activeParagraph.id, target, (marks) => {
      const kept = marks.filter((mark) => !positions.get(mark.line)?.has(mark.index));
      const added: ChordMark[] = Array.from(positions.entries()).flatMap(([line, indexes]) =>
        Array.from(indexes).map((index) => ({
          id: newId('chord'),
          chord: cleanChord,
          line,
          index,
        })),
      );
      return [...kept, ...added].sort((a, b) => a.line - b.line || a.index - b.index);
    });
  };

  const moveChord = (paragraph: Paragraph, currentTarget: Target, mark: ChordMark, delta: number, axis: 'x' | 'y') => {
    const lines = paragraph.text.split('\n');
    updateMarks(paragraph.id, currentTarget, (marks) =>
      marks.map((item) => {
        if (item.id !== mark.id) return item;
        if (axis === 'x') {
          const length = lines[item.line]?.length ?? 0;
          return { ...item, index: Math.max(0, Math.min(length, item.index + delta)) };
        }
        return { ...item, line: Math.max(0, Math.min(lines.length - 1, item.line + delta)) };
      }),
    );
  };

  const editChord = (paragraph: Paragraph, currentTarget: Target, mark: ChordMark) => {
    setActiveParagraphId(paragraph.id);
    setTarget(currentTarget);
    setChordInput(mark.chord);
    setCaret({ line: mark.line, index: mark.index });
    setMultiMode(false);
    setAssistant(false);
    setSelected([]);
  };

  const deleteChord = (paragraph: Paragraph, currentTarget: Target, mark: ChordMark) => {
    updateMarks(paragraph.id, currentTarget, (marks) => marks.filter((item) => item.id !== mark.id));
  };

  const addParagraph = () => {
    const paragraph = createParagraph();
    emit({ ...content, paragraphs: [...content.paragraphs, paragraph] });
    setActiveParagraphId(paragraph.id);
    setTarget(BASE_TARGET);
    setCaret({ line: 0, index: 0 });
    setSelected([]);
  };

  const removeParagraph = (paragraphId: string) => {
    const paragraphs = content.paragraphs.filter((paragraph) => paragraph.id !== paragraphId);
    emit({ ...content, paragraphs });
    if (activeParagraphId === paragraphId) {
      setActiveParagraphId(paragraphs[0]?.id ?? '');
      setSelected([]);
    }
  };

  const moveParagraph = (index: number, delta: number) => {
    const destination = index + delta;
    if (destination < 0 || destination >= content.paragraphs.length) return;
    const paragraphs = [...content.paragraphs];
    const [paragraph] = paragraphs.splice(index, 1);
    if (!paragraph) return;
    paragraphs.splice(destination, 0, paragraph);
    emit({ ...content, paragraphs });
  };

  const applyModifier = (modifier: string) => {
    const value = chordInput.trim() || 'C';
    if (modifier === '#' || modifier === 'b') {
      const match = /^([A-Ga-g])([#b]?)(.*)$/.exec(value);
      setChordInput(
        match ? `${match[1]}${match[2] === modifier ? '' : modifier}${match[3]}` : `${value}${modifier}`,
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

  return (
    <View className="gap-4">
      <Card>
        <SectionTitle>Acorde</SectionTitle>
        <Input
          label="Acorde actual"
          value={chordInput}
          onChangeText={setChordInput}
          placeholder="C, Am7, F#m..."
          autoCapitalize="none"
        />

        <View className="mb-2 flex-row flex-wrap gap-1.5">
          {CHORD_SUFFIXES.map((suffix) => (
            <Pressable
              key={suffix || 'root'}
              onPress={() => applyModifier(suffix)}
              className="rounded-lg border border-line bg-panel px-2 py-1"
            >
              <Text className="font-mono text-xs text-muted">{suffix || 'raíz'}</Text>
            </Pressable>
          ))}
          {['#', 'b'].map((modifier) => (
            <Pressable
              key={modifier}
              onPress={() => applyModifier(modifier)}
              className="rounded-lg border border-line bg-panel px-2 py-1"
            >
              <Text className="font-mono text-xs text-muted">{modifier}</Text>
            </Pressable>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
          <View className="flex-row gap-1.5">
            {filteredChords.map((chord) => (
              <Pressable
                key={chord}
                onPress={() => setChordInput(chord)}
                className={`rounded-lg border px-2 py-1 ${
                  chordInput === chord ? 'border-accent bg-accent/15' : 'border-line bg-panel'
                }`}
              >
                <Text className={`font-mono text-xs ${chordInput === chord ? 'text-accent' : 'text-muted'}`}>
                  {chord}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <Input
          label="Buscar acorde"
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar acorde..."
          autoCapitalize="none"
        />

        <PrimaryButton
          title="Insertar acorde"
          onPress={insertChord}
          icon={<Plus size={16} color="#0F141E" />}
        />

        <View className="mt-4 gap-3 border-t border-line pt-3">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-sm text-ink">Selección múltiple</Text>
              <Text className="text-xs text-muted">Elige posiciones sobre la letra</Text>
            </View>
            <Switch
              value={multiMode}
              onValueChange={(value) => {
                setMultiMode(value);
                setAssistant(false);
                setSelected([]);
              }}
              trackColor={{ false: '#2A354D', true: '#38BDF8' }}
              thumbColor="#F1F5F9"
            />
          </View>
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-sm text-ink">Previsualizar canción</Text>
              <Text className="text-xs text-muted">Muestra los acordes transpuestos</Text>
            </View>
            <Switch
              value={preview}
              onValueChange={setPreview}
              trackColor={{ false: '#2A354D', true: '#38BDF8' }}
              thumbColor="#F1F5F9"
            />
          </View>
          {preview ? (
            <View className="flex-row gap-2">
              <PrimaryButton
                title="−½"
                variant={previewOffset === -1 ? 'primary' : 'secondary'}
                onPress={() => setPreviewOffset(-1)}
              />
              <PrimaryButton
                title="+½"
                variant={previewOffset === 1 ? 'primary' : 'secondary'}
                onPress={() => setPreviewOffset(1)}
              />
            </View>
          ) : null}
          {!multiMode ? null : (
            <View className="gap-2">
              <PrimaryButton
                title={`Aplicar a todas (${selectedPositions.length})`}
                onPress={() => {
                  applyChordsAt(selectedPositions, chordInput);
                  setSelected([]);
                }}
                disabled={!selectedPositions.length || !chordInput.trim()}
                icon={<Check size={16} color="#0F141E" />}
              />
              <PrimaryButton
                title="Asistente 1 a 1"
                variant="secondary"
                onPress={() => {
                  setAssistant(!assistant);
                  setAssistantIndex(0);
                  setAssistantChord(chordInput || 'C');
                }}
                disabled={!selectedPositions.length}
                icon={<WandSparkles size={16} color="#38BDF8" />}
              />
              {assistant ? (
                <View className="rounded-xl border border-accent/40 bg-accent/10 p-3">
                  <Text className="mb-2 text-xs text-accent">
                    Marcador {assistantIndex + 1} de {selectedPositions.length}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <View className="flex-1">
                      <Input
                        value={assistantChord}
                        onChangeText={setAssistantChord}
                        placeholder="Acorde"
                        autoCapitalize="none"
                      />
                    </View>
                    <PrimaryButton title="Asignar" onPress={assignAssistant} />
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </Card>

      {content.paragraphs.map((paragraph, paragraphIndex) => {
        const isActive = paragraph.id === activeParagraphId;
        const currentTarget = isActive ? target : BASE_TARGET;
        const marks = getTargetMarks(paragraph, currentTarget);
        const overrideKey = String(currentTarget.kind === 'rep' ? currentTarget.rep - 1 : 0);
        const hasOverride = currentTarget.kind === 'rep' && Boolean(paragraph.repeatChords?.[overrideKey]);
        return (
          <Card key={paragraph.id} className={isActive ? 'border-accent/50' : ''}>
            <View className="mb-3 flex-row items-center justify-between gap-2">
              <Text className="text-xs uppercase tracking-widest text-muted">
                Párrafo {paragraphIndex + 1}
              </Text>
              <View className="flex-row items-center gap-1">
                <IconButton
                  label="Subir párrafo"
                  onPress={() => moveParagraph(paragraphIndex, -1)}
                  disabled={paragraphIndex === 0}
                >
                  <ArrowUp size={14} color="#94A3B8" />
                </IconButton>
                <IconButton
                  label="Bajar párrafo"
                  onPress={() => moveParagraph(paragraphIndex, 1)}
                  disabled={paragraphIndex === content.paragraphs.length - 1}
                >
                  <ArrowDown size={14} color="#94A3B8" />
                </IconButton>
                <IconButton label="Eliminar párrafo" onPress={() => removeParagraph(paragraph.id)}>
                  <Trash2 size={14} color="#94A3B8" />
                </IconButton>
              </View>
            </View>

            <Input
              label="Título"
              value={paragraph.title}
              onChangeText={(title) => updateParagraph(paragraph.id, (current) => ({ ...current, title }))}
              placeholder="Estrofa, Coro..."
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row gap-1.5">
                {PARAGRAPH_TITLES.map((title) => (
                  <Chip
                    key={title}
                    label={title}
                    active={paragraph.title === title}
                    onPress={() => updateParagraph(paragraph.id, (current) => ({ ...current, title }))}
                  />
                ))}
              </View>
            </ScrollView>

            <TextInput
              value={paragraph.text}
              onChangeText={(text) => updateText(paragraph, text)}
              onSelectionChange={(event) => {
                const start = event.nativeEvent.selection.start ?? 0;
                setActiveParagraphId(paragraph.id);
                setCaret(caretToLineIndex(paragraph.text, start));
              }}
              multiline
              numberOfLines={4}
              placeholder="Escribe la letra aquí..."
              placeholderTextColor="#64748B"
              className="mb-2 w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink"
              style={{ fontFamily: 'Courier', textAlignVertical: 'top', minHeight: 96 }}
            />

            <View className="mb-3 flex-row items-center justify-between rounded-xl border border-line bg-panel px-3 py-2">
              <Text className="text-xs text-muted">Repeticiones</Text>
              <View className="flex-row items-center gap-2">
                <PrimaryButton
                  title="−"
                  variant="secondary"
                  className="min-h-8 px-3 py-1"
                  onPress={() =>
                    updateParagraph(paragraph.id, (current) => ({
                      ...current,
                      repetitions: Math.max(1, current.repetitions - 1),
                    }))
                  }
                  disabled={paragraph.repetitions <= 1}
                />
                <Text className="w-6 text-center font-mono text-sm text-accent">{paragraph.repetitions}</Text>
                <PrimaryButton
                  title="+"
                  variant="secondary"
                  className="min-h-8 px-3 py-1"
                  onPress={() =>
                    updateParagraph(paragraph.id, (current) => ({
                      ...current,
                      repetitions: Math.min(20, current.repetitions + 1),
                    }))
                  }
                  disabled={paragraph.repetitions >= 20}
                />
              </View>
            </View>

            <SectionTitle>Objetivo de acordes</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1.5">
                <Chip
                  label="Base"
                  active={currentTarget.kind === 'base'}
                  onPress={() => changeTarget(paragraph, BASE_TARGET)}
                />
                {Array.from({ length: paragraph.repetitions }, (_, index) => index + 1).map((rep) => (
                  <Chip
                    key={rep}
                    label={`Rep ${rep}`}
                    active={currentTarget.kind === 'rep' && currentTarget.rep === rep}
                    onPress={() => changeTarget(paragraph, { kind: 'rep', rep })}
                  />
                ))}
              </View>
            </ScrollView>

            {currentTarget.kind === 'rep' ? (
              <View className="mb-3 gap-2">
                <Text className="text-xs text-muted">
                  {caret.line + 1}:{caret.index + 1} · {hasOverride ? `Repetición ${currentTarget.rep} personalizada` : 'Usando acordes base'}
                </Text>
                {hasOverride ? (
                  <PrimaryButton
                    title="Usar acordes base"
                    variant="secondary"
                    onPress={() =>
                      updateParagraph(paragraph.id, (current) => {
                        const repeatChords = { ...(current.repeatChords ?? {}) };
                        delete repeatChords[overrideKey];
                        return { ...current, repeatChords };
                      })
                    }
                  />
                ) : (
                  <PrimaryButton
                    title="Personalizar esta repetición"
                    variant="secondary"
                    onPress={() =>
                      updateParagraph(paragraph.id, (current) =>
                        setRepeatChords(current, currentTarget.rep, current.chords.map((mark) => ({ ...mark }))),
                      )
                    }
                  />
                )}
              </View>
            ) : null}

            <SectionTitle>Acordes en este objetivo</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1.5">
                {marks.map((mark) => (
                  <View
                    key={mark.id}
                    className="flex-row items-center gap-1 rounded-lg border border-accent/40 bg-accent/10 px-2 py-1"
                  >
                    <Text className="font-mono text-xs text-accent">
                      @{mark.line}:{mark.index} {mark.chord}
                    </Text>
                    <IconButton
                      label="Mover a la izquierda"
                      onPress={() => moveChord(paragraph, currentTarget, mark, -1, 'x')}
                    >
                      <ArrowLeft size={12} color="#94A3B8" />
                    </IconButton>
                    <IconButton
                      label="Mover a la derecha"
                      onPress={() => moveChord(paragraph, currentTarget, mark, 1, 'x')}
                    >
                      <ArrowRight size={12} color="#94A3B8" />
                    </IconButton>
                    <IconButton
                      label="Mover a la línea anterior"
                      onPress={() => moveChord(paragraph, currentTarget, mark, -1, 'y')}
                    >
                      <ArrowUp size={12} color="#94A3B8" />
                    </IconButton>
                    <IconButton
                      label="Mover a la línea siguiente"
                      onPress={() => moveChord(paragraph, currentTarget, mark, 1, 'y')}
                    >
                      <ArrowDown size={12} color="#94A3B8" />
                    </IconButton>
                    <IconButton label="Editar acorde" onPress={() => editChord(paragraph, currentTarget, mark)}>
                      <Pencil size={12} color="#94A3B8" />
                    </IconButton>
                    <IconButton label="Eliminar acorde" onPress={() => deleteChord(paragraph, currentTarget, mark)}>
                      <Trash2 size={12} color="#94A3B8" />
                    </IconButton>
                  </View>
                ))}
                {!marks.length ? <Text className="text-xs text-muted">Sin acordes en este objetivo</Text> : null}
              </View>
            </ScrollView>

            {multiMode && isActive ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
                <View className="gap-1">
                  {paragraph.text.split('\n').map((line, lineIndex) => (
                    <View key={lineIndex} className="flex-row">
                      {Array.from(line).map((char, charIndex) => {
                        const key = `${paragraph.id}|${targetKey(currentTarget)}|${lineIndex}|${charIndex}`;
                        const isSelected = selectedPositions.includes(key);
                        const isCurrent = assistant && assistantKey === key;
                        return (
                          <Pressable
                            key={key}
                            onPress={() => {
                              if (assistant && isCurrent) {
                                assignAssistant();
                                return;
                              }
                              togglePosition(key);
                              setCaret({ line: lineIndex, index: charIndex });
                            }}
                            accessibilityLabel={`Párrafo ${paragraphIndex + 1}, línea ${lineIndex + 1}, posición ${charIndex + 1}`}
                            className={`h-8 w-5 items-center justify-center rounded-sm ${
                              isCurrent ? 'bg-accent2' : isSelected ? 'bg-accent/30' : 'bg-transparent'
                            }`}
                          >
                            <Text
                              className={`font-mono text-sm ${isCurrent ? 'text-bg' : isSelected ? 'text-ink' : 'text-muted'}`}
                              style={{ fontFamily: 'Courier' }}
                            >
                              {char === ' ' ? '·' : char}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {!line ? <Text className="text-xs text-muted">Línea vacía</Text> : null}
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}
          </Card>
        );
      })}

      <PrimaryButton
        title="Añadir párrafo"
        variant="secondary"
        onPress={addParagraph}
        icon={<Plus size={16} color="#38BDF8" />}
      />

      {preview ? (
        <Card>
          <View className="mb-3 flex-row items-center justify-between">
            <SectionTitle>Previsualización</SectionTitle>
            <Text className="font-mono text-xs text-accent">
              {previewOffset > 0 ? '+½' : '−½'}
            </Text>
          </View>
          <SongLyrics content={content} offset={previewOffset} />
        </Card>
      ) : null}
    </View>
  );
}
