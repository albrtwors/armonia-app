import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter, Redirect } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ChordEditor from '@/components/ChordEditor';
import StringListInput from '@/components/StringListInput';
import { Card, Chip, Input, LoadingState, Notice, PrimaryButton, ScreenHeader, SectionTitle } from '@/components/Ui';
import { get, patch, post, remove } from '@/lib/api';
import { emptyContent, parseContent } from '@/lib/chords';
import { useAuth } from '@/lib/auth';
import type { SongContent, SongDetailResponse, SongVersion } from '@/lib/types';

type VersionState = {
  activeVersionId: string;
  versionName: string;
  baseKey: string;
  content: SongContent;
  isNewVersion: boolean;
};

function versionState(version: SongVersion | null, fallbackKey: string, forceNew: boolean): VersionState {
  if (forceNew || !version) {
    return {
      activeVersionId: '',
      versionName: 'Nueva versión',
      baseKey: fallbackKey || 'C',
      content: emptyContent(),
      isNewVersion: true,
    };
  }
  return {
    activeVersionId: version.id,
    versionName: version.versionName,
    baseKey: version.baseKey,
    content: parseContent(version.contentJson),
    isNewVersion: false,
  };
}

export default function EditSongScreen() {
  const { id, new: newParam } = useLocalSearchParams<{ id: string; new?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<SongDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [defaultKey, setDefaultKey] = useState('C');
  const [editor, setEditor] = useState<VersionState>(() => versionState(null, 'C', true));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const result = await get<SongDetailResponse>(`/songs/${id}`);
      setData(result);
      setTitle(result.song.title);
      setArtist(result.song.artist);
      setAuthors(result.song.authors ?? []);
      setGenres(result.song.genres ?? []);
      setDefaultKey(result.song.defaultKey);
      setEditor(versionState(result.versions[0] ?? null, result.song.defaultKey, newParam === '1'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la canción');
    } finally {
      setLoading(false);
    }
  }, [id, newParam]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const selectVersion = (version: SongVersion | null) => {
    setEditor(versionState(version, defaultKey, !version));
  };

  const save = async () => {
    if (!id) return;
    setBusy(true);
    setError('');
    try {
      await patch(`/songs/${id}`, {
        title: title.trim(),
        artist: artist.trim(),
        authors,
        genres,
        defaultKey: defaultKey.trim() || 'C',
      });
      if (editor.isNewVersion) {
        await post(`/songs/${id}/versions`, {
          versionName: editor.versionName.trim(),
          contentJson: editor.content,
          baseKey: editor.baseKey.trim() || 'C',
        });
      } else {
        await patch(`/versions/${editor.activeVersionId}`, {
          versionName: editor.versionName.trim(),
          contentJson: editor.content,
          baseKey: editor.baseKey.trim() || 'C',
        });
      }
      router.replace(`/songs/${id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };

  const deleteVersion = () => {
    if (!editor.activeVersionId) return;
    Alert.alert('Eliminar versión', '¿Eliminar esta versión de forma permanente?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await remove(`/versions/${editor.activeVersionId}`);
            await load();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No se pudo eliminar la versión');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (!user) return <Redirect href="/login" />;
  if (!id) return null;
  if (loading) return <LoadingState label="Cargando editor..." />;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <ScreenHeader title="Editar canción" subtitle={title || 'Canción'} />
        <View className="gap-4">
          {error ? <Notice message={error} error /> : null}

          <Card className="gap-2">
            <SectionTitle>Metadatos</SectionTitle>
            <Input label="Título" value={title} onChangeText={setTitle} placeholder="Título" />
            <Input label="Artista" value={artist} onChangeText={setArtist} placeholder="Artista" />
            <StringListInput label="Autores" value={authors} onChange={setAuthors} placeholder="Autor, otro autor..." />
            <StringListInput label="Géneros" value={genres} onChange={setGenres} placeholder="Género, otro género..." />
            <Input label="Tonalidad" value={defaultKey} onChangeText={setDefaultKey} placeholder="C" autoCapitalize="none" />
          </Card>

          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <SectionTitle>Versión</SectionTitle>
              <Text className="text-xs text-muted">{editor.isNewVersion ? 'Nueva' : 'Existente'}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {data?.versions.map((version) => (
                  <Chip
                    key={version.id}
                    label={`${version.versionName} · ${version.baseKey}`}
                    active={!editor.isNewVersion && editor.activeVersionId === version.id}
                    onPress={() => selectVersion(version)}
                  />
                ))}
                <Chip label="+ Nueva" active={editor.isNewVersion} onPress={() => selectVersion(null)} />
              </View>
            </ScrollView>
            <Input label="Nombre de la versión" value={editor.versionName} onChangeText={(value) => setEditor({ ...editor, versionName: value })} placeholder="Versión" />
            <Input label="Tonalidad base" value={editor.baseKey} onChangeText={(value) => setEditor({ ...editor, baseKey: value })} placeholder="C" autoCapitalize="none" />
          </Card>

          <ChordEditor
            key={editor.activeVersionId || 'new'}
            initialContent={editor.content}
            onChange={(content) => setEditor((current) => ({ ...current, content }))}
          />

          <View className="flex-row gap-2">
            <View className="flex-1">
              <PrimaryButton
                title="Guardar"
                onPress={() => void save()}
                loading={busy}
                disabled={!title.trim() || !artist.trim() || !editor.versionName.trim()}
              />
            </View>
            {!editor.isNewVersion ? (
              <PrimaryButton title="Eliminar versión" variant="danger" onPress={deleteVersion} disabled={busy} icon={<Trash2 size={14} color="#FCA5A5" />} />
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
