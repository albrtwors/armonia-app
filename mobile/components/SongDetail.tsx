import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Download, Eye, EyeOff, Pencil, Plus, Save } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import CommentsPanel from '@/components/CommentsPanel';
import SongLyrics from '@/components/SongLyrics';
import { Card, Chip, EmptyState, Input, LoadingState, Modal, Notice, PrimaryButton, SectionTitle } from '@/components/Ui';
import { authHeaders, get, pdfEndpoint, post, remove } from '@/lib/api';
import { collectChords, emptyContent, parseContent, transposeChord } from '@/lib/chords';
import type { KeyPreset, SongDetailResponse } from '@/lib/types';

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

export default function SongDetail({
  songId,
  initialVersionId,
  initialPresetId,
  embedded = false,
}: {
  songId: string;
  initialVersionId?: string | null;
  initialPresetId?: string | null;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<SongDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeVersionId, setActiveVersionId] = useState('');
  const [offset, setOffset] = useState(0);
  const [showChords, setShowChords] = useState(true);
  const [activeChord, setActiveChord] = useState<string | null>(null);
  const [presetOpen, setPresetOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await get<SongDetailResponse>(`/songs/${songId}`);
      setData(payload);
      const preferred = payload.versions.find((version) => version.id === initialVersionId);
      setActiveVersionId(preferred?.id ?? payload.versions[0]?.id ?? '');
      const preset = payload.presets.find((item) => item.id === initialPresetId);
      setOffset(preset?.semitoneOffset ?? 0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la canción');
    } finally {
      setLoading(false);
    }
  }, [songId, initialVersionId, initialPresetId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const activeVersion =
    data?.versions.find((version) => version.id === activeVersionId) ?? data?.versions[0];
  const content = useMemo(
    () => (activeVersion ? parseContent(activeVersion.contentJson) : emptyContent()),
    [activeVersion],
  );
  const diagramChords = useMemo(
    () => Array.from(new Set(collectChords(content).map((chord) => transposeChord(chord, offset)))),
    [content, offset],
  );
  const currentKey = transposeChord(activeVersion?.baseKey || data?.song.defaultKey || 'C', offset);

  const savePreset = async () => {
    const name = presetName.trim();
    if (!name || !data) return;
    setSaving(true);
    setError('');
    try {
      const result = await post<{ preset: KeyPreset }>(`/songs/${songId}/presets`, {
        presetName: name,
        semitoneOffset: offset,
      });
      setData({ ...data, presets: [...data.presets, result.preset] });
      setPresetOpen(false);
      setPresetName('');
      setMessage(`Preset «${result.preset.presetName}» guardado`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el preset');
    } finally {
      setSaving(false);
    }
  };

  const deletePreset = async (preset: KeyPreset) => {
    if (!data) return;
    try {
      await remove(`/presets/${preset.id}`);
      setData({ ...data, presets: data.presets.filter((item) => item.id !== preset.id) });
      if (offset === preset.semitoneOffset) setOffset(0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el preset');
    }
  };

  const downloadPdf = async () => {
    setPdfBusy(true);
    setError('');
    try {
      const directory = FileSystem.cacheDirectory;
      if (!directory) throw new Error('No se pudo preparar la descarga');
      const fileUri = `${directory}song-${songId}-${activeVersion?.id ?? 'latest'}.pdf`;
      const headers = await authHeaders();
      await FileSystem.downloadAsync(
        pdfEndpoint(songId, activeVersion?.id, offset),
        fileUri,
        { headers },
      );
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('La compartición de archivos no está disponible en este dispositivo');
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/pdf',
        dialogTitle: data?.song.title ?? 'Partitura',
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo descargar el PDF');
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) return <LoadingState label="Cargando canción..." />;
  if (error && !data) return <Notice message={error} error />;
  if (!data) return null;

  return (
    <View className="gap-4">
      <View>
        <Text className={`font-titleSerif text-ink ${embedded ? 'text-3xl' : 'text-4xl'}`}>{data.song.title}</Text>
        <Text className="mt-1 text-sm text-muted">{data.song.artist}</Text>
        {data.song.authors?.length || data.song.genres?.length ? (
          <View className="mt-2 flex-row flex-wrap gap-1.5">
            {(data.song.authors ?? []).map((author) => (
              <Chip key={`author-${author}`} label={author} />
            ))}
            {(data.song.genres ?? []).map((genre) => (
              <Chip key={`genre-${genre}`} label={genre} active />
            ))}
          </View>
        ) : null}
        {data.presets.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
            <View className="flex-row gap-2">
              {data.presets.map((preset) => (
                <Chip
                  key={preset.id}
                  label={`${preset.presetName} ${signed(preset.semitoneOffset)}`}
                  active={offset === preset.semitoneOffset}
                  mono
                  onPress={() => setOffset(preset.semitoneOffset)}
                  onRemove={() => void deletePreset(preset)}
                />
              ))}
            </View>
          </ScrollView>
        ) : null}
      </View>

      {message ? <Notice message={message} /> : null}
      {error ? <Notice message={error} error /> : null}

      <Card className="gap-4">
        {!embedded ? (
          <View className="flex-row flex-wrap gap-2">
            <PrimaryButton
              title="Editar"
              variant="secondary"
              onPress={() => router.push(`/songs/${songId}/edit`)}
              icon={<Pencil size={14} color="#38BDF8" />}
            />
            <PrimaryButton
              title="Nueva versión"
              variant="secondary"
              onPress={() => router.push(`/songs/${songId}/edit?new=1`)}
              icon={<Plus size={14} color="#38BDF8" />}
            />
            <View className="flex-1" />
            <PrimaryButton
              title="Descargar PDF"
              variant="secondary"
              onPress={() => void downloadPdf()}
              loading={pdfBusy}
              icon={<Download size={14} color="#38BDF8" />}
            />
            <PrimaryButton
              title={showChords ? 'Ocultar acordes' : 'Mostrar acordes'}
              variant="ghost"
              onPress={() => setShowChords(!showChords)}
              icon={showChords ? <EyeOff size={14} color="#94A3B8" /> : <Eye size={14} color="#94A3B8" />}
            />
          </View>
        ) : null}

        {embedded ? (
          <View className="flex-row flex-wrap gap-2">
            <PrimaryButton
              title="Descargar PDF"
              variant="secondary"
              onPress={() => void downloadPdf()}
              loading={pdfBusy}
              icon={<Download size={14} color="#38BDF8" />}
            />
            <PrimaryButton
              title={showChords ? 'Ocultar acordes' : 'Mostrar acordes'}
              variant="ghost"
              onPress={() => setShowChords(!showChords)}
            />
          </View>
        ) : null}

        <View>
          <SectionTitle>Versión</SectionTitle>
          {data.versions.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {data.versions.map((version) => (
                  <Chip
                    key={version.id}
                    label={`${version.versionName} · ${version.baseKey}`}
                    active={activeVersion?.id === version.id}
                    onPress={() => {
                      setActiveVersionId(version.id);
                      setActiveChord(null);
                    }}
                  />
                ))}
              </View>
            </ScrollView>
          ) : (
            <EmptyState title="Sin versiones" message="Crea una versión para añadir letra y acordes." />
          )}
        </View>

        <View className="rounded-xl border border-line bg-panel p-3">
          <View className="mb-3">
            <SectionTitle>Tonalidad</SectionTitle>
            <Text className="font-mono text-2xl text-accent">
              {currentKey}
              <Text className="ml-2 text-xs text-muted">{signed(offset)} semitonos</Text>
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            <PrimaryButton
              title="−½"
              variant="secondary"
              onPress={() => setOffset(Math.max(-12, offset - 1))}
              disabled={offset <= -12 || !activeVersion}
            />
            <PrimaryButton
              title="+½"
              variant="secondary"
              onPress={() => setOffset(Math.min(12, offset + 1))}
              disabled={offset >= 12 || !activeVersion}
            />
            <PrimaryButton
              title="Guardar tonalidad"
              onPress={() => {
                setPresetName(`${currentKey} ${activeVersion?.versionName ?? ''}`.trim());
                setPresetOpen(true);
              }}
              disabled={!activeVersion}
              icon={<Save size={14} color="#0F141E" />}
            />
          </View>
        </View>

        {activeVersion ? (
          <View className="border-t border-line pt-3">
            <SongLyrics
              content={content}
              offset={offset}
              showChords={showChords}
              activeChord={activeChord}
              onChordClick={(chord) => setActiveChord((current) => (current === chord ? null : chord))}
            />
          </View>
        ) : null}

        {diagramChords.length ? (
          <View>
            <SectionTitle>Acordes</SectionTitle>
            <View className="flex-row flex-wrap gap-2">
              {diagramChords.map((chord) => (
                <Chip key={chord} label={chord} mono active={activeChord === chord} onPress={() => setActiveChord(activeChord === chord ? null : chord)} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      <CommentsPanel targetType="song" targetId={songId} />

      <Modal open={presetOpen} onClose={() => setPresetOpen(false)} title="Guardar tonalidad">
        <View className="gap-3">
          <Input label="Nombre del preset" value={presetName} onChangeText={setPresetName} placeholder="Ej. Voz alta" />
          <Text className="text-xs text-muted">
            Se guardará con desplazamiento de {signed(offset)} semitonos ({currentKey}).
          </Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <PrimaryButton title="Cancelar" variant="secondary" onPress={() => setPresetOpen(false)} />
            </View>
            <View className="flex-1">
              <PrimaryButton title="Guardar" onPress={() => void savePreset()} disabled={!presetName.trim()} loading={saving} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
