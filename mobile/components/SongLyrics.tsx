import { Pressable, ScrollView, Text, View } from 'react-native';
import { EmptyState } from '@/components/Ui';
import { getRepeatChords, transposeChord } from '@/lib/chords';
import type { SongContent } from '@/lib/types';

const CHAR_WIDTH = 9;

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
  if (!content.paragraphs.length) {
    return <EmptyState title="Sin letra" message="Esta versión aún no tiene letra." />;
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View className="min-w-full pr-4">
        {content.paragraphs.map((paragraph) => {
          const repetitions = Array.from(
            { length: Math.max(1, Math.min(20, paragraph.repetitions)) },
            (_, index) => index + 1,
          );
          return (
            <View key={paragraph.id} className="mb-5">
              <Text className="mb-2 font-titleSerif text-lg text-accent">
                {paragraph.title || 'Estrofa'}
              </Text>
              {repetitions.map((rep) => {
                const marks = getRepeatChords(paragraph, rep);
                return (
                  <View key={rep} className="mb-4 border-l border-line pl-3">
                    {paragraph.repetitions > 1 ? (
                      <Text className="mb-2 text-xs uppercase tracking-widest text-muted">
                        {paragraph.title || 'Estrofa'} · Repetición {rep}/{paragraph.repetitions}
                      </Text>
                    ) : null}
                    {paragraph.text.split('\n').map((line, lineIndex) => (
                      <View key={lineIndex} className="mb-3">
                        {showChords ? (
                          <View className="relative" style={{ height: 24 }}>
                            {marks
                              .filter((mark) => mark.line === lineIndex)
                              .map((mark) => {
                                const chord = transposeChord(mark.chord, offset);
                                const active = activeChord === chord;
                                return (
                                  <Pressable
                                    key={mark.id}
                                    onPress={() => onChordClick?.(chord)}
                                    accessibilityLabel={`Acorde ${chord}`}
                                    className={`absolute top-0 rounded px-1 ${
                                      active ? 'bg-accent' : 'bg-accent/10'
                                    }`}
                                    style={{ left: Math.max(0, mark.index) * CHAR_WIDTH }}
                                  >
                                    <Text
                                      className={`font-mono text-xs font-bold ${
                                        active ? 'text-bg' : 'text-accent'
                                      }`}
                                      style={{ fontFamily: 'Courier', fontSize: 11, lineHeight: 20 }}
                                    >
                                      {chord}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                          </View>
                        ) : null}
                        <Text
                          className="text-ink"
                          style={{ fontFamily: 'Courier', fontSize: 15, lineHeight: 24 }}
                        >
                          {line || ' '}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
