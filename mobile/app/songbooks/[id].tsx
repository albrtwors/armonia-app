import { useCallback, useState } from 'react';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react-native';
import { Alert, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CommentsPanel from '@/components/CommentsPanel';
import { Card, EmptyState, IconButton, Input, LoadingState, Modal, Notice, PrimaryButton, ScreenHeader } from '@/components/Ui';
import { get, patch, post, remove } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { MessageResponse, Song, SongbookDetailResponse, SongbookSong } from '@/lib/types';

export default function SongbookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<SongbookDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [songs, setSongs] = useState<Song[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const result = await get<SongbookDetailResponse>(`/songbooks/${id}`);
      setData(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar el cancionero');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadSongs = useCallback(async () => {
    try {
      const result = await get<{ songs: Song[] }>(`/songs?query=${encodeURIComponent(query.trim())}`);
      setSongs(result.songs);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las canciones');
    }
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openPicker = () => {
    setQuery('');
    setPickerOpen(true);
    void loadSongs();
  };

  const addSong = async (songId: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await post(`/songbooks/${id}/songs`, { songId });
      setPickerOpen(false);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo añadir la canción');
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, delta: number) => {
    if (!id || !data) return;
    const target = index + delta;
    if (target < 0 || target >= data.songs.length) return;
    const ordered = [...data.songs];
    const [item] = ordered.splice(index, 1);
    if (!item) return;
    ordered.splice(target, 0, item);
    try {
      const result = await patch<{ songs: SongbookSong[] }>(`/songbooks/${id}/order`, {
        orderedSongIds: ordered.map((song) => song.id),
      });
      setData({ ...data, songs: result.songs });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo reordenar');
    }
  };

  const removeSong = (song: SongbookSong) => {
    if (!id) return;
    Alert.alert('Quitar canción', `¿Quitar «${song.title}» del cancionero?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          try {
            await remove<MessageResponse>(`/songbooks/${id}/songs/${song.id}`);
            await load();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No se pudo quitar la canción');
          }
        },
      },
    ]);
  };

  if (!user) return <Redirect href="/login" />;
  if (!id) return null;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="flex-1 px-5 pt-3">
        <ScreenHeader
          title={data?.songbook.title ?? 'Cancionero'}
          subtitle={data?.songbook.description}
          action={<IconButton label="Añadir canción" onPress={openPicker}><Plus size={16} color="#38BDF8" /></IconButton>}
        />
        {data?.songbook.date ? (
          <Text className="mb-3 text-xs text-accent">Fecha: {data.songbook.date}</Text>
        ) : null}
        {error ? <Notice message={error} error /> : null}
        {loading ? (
          <LoadingState label="Cargando cancionero..." />
        ) : (
          <FlatList
            data={data?.songs ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingBottom: 96, gap: 10 }}
            ListEmptyComponent={<EmptyState title="Sin canciones" message="Añade canciones a este cancionero." />}
            ListFooterComponent={
              id && !loading ? (
                <View className="mt-4">
                  <CommentsPanel targetType="songbook" targetId={id} />
                </View>
              ) : undefined
            }
            renderItem={({ item, index }) => (
              <Card>
                <Pressable onPress={() => router.push(`/songs/${item.id}`)}>
                  <View className="flex-row items-start gap-3">
                    <Text className="mt-1 w-5 font-mono text-xs text-accent">{String(index + 1).padStart(2, '0')}</Text>
                    <View className="flex-1">
                      <Text className="font-titleSerif text-xl text-ink">{item.title}</Text>
                      <Text className="mt-1 text-xs text-muted">{item.artist}</Text>
                    </View>
                  </View>
                </Pressable>
                <View className="mt-3 flex-row justify-end gap-1">
                  <IconButton label="Subir" onPress={() => void move(index, -1)} disabled={index === 0}>
                    <ArrowUp size={14} color="#94A3B8" />
                  </IconButton>
                  <IconButton label="Bajar" onPress={() => void move(index, 1)} disabled={index === (data?.songs.length ?? 0) - 1}>
                    <ArrowDown size={14} color="#94A3B8" />
                  </IconButton>
                  <IconButton label="Quitar" onPress={() => removeSong(item)}>
                    <Trash2 size={14} color="#94A3B8" />
                  </IconButton>
                </View>
              </Card>
            )}
          />
        )}
      </View>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Añadir canción">
        <View className="gap-3">
          <Input label="Buscar" value={query} onChangeText={setQuery} placeholder="Título o artista..." autoCapitalize="none" />
          <PrimaryButton title="Buscar" variant="secondary" onPress={() => void loadSongs()} />
          <ScrollView>
            {songs.map((song) => (
              <Pressable key={song.id} onPress={() => void addSong(song.id)} disabled={busy} className="border-b border-line py-3">
                <Text className="font-titleSerif text-lg text-ink">{song.title}</Text>
                <Text className="text-xs text-muted">{song.artist}</Text>
              </Pressable>
            ))}
            {!songs.length ? <Text className="py-4 text-center text-sm text-muted">Sin resultados</Text> : null}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
