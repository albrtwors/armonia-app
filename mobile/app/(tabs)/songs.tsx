import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Chip, EmptyState, Input, LoadingState, Notice, PageHeader, PrimaryButton, SectionTitle } from '@/components/Ui';
import { get } from '@/lib/api';
import type { Song } from '@/lib/types';

export default function SongsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedAuthors, setSelectedAuthors] = useState<string[]>([]);
  const [filters, setFilters] = useState({ query: '', genres: '', authors: '' });
  const [songs, setSongs] = useState<Song[]>([]);
  const [catalogue, setCatalogue] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters({
        query: query.trim(),
        genres: selectedGenres.join(','),
        authors: selectedAuthors.join(','),
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, selectedGenres, selectedAuthors]);

  const loadCatalogue = useCallback(async () => {
    try {
      const result = await get<{ songs: Song[] }>('/songs');
      setCatalogue(result.songs);
    } catch {
      setCatalogue([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        query: filters.query,
        genres: filters.genres,
        authors: filters.authors,
      });
      const result = await get<{ songs: Song[] }>(`/songs?${params.toString()}`);
      setSongs(result.songs);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las canciones');
    } finally {
      setLoading(false);
    }
  }, [filters.query, filters.genres, filters.authors]);

  useFocusEffect(
    useCallback(() => {
      void loadCatalogue();
      void load();
    }, [loadCatalogue, load]),
  );

  const genres = Array.from(
    new Set(catalogue.flatMap((song) => song.genres ?? []).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'es'));
  const authors = Array.from(
    new Set(catalogue.flatMap((song) => song.authors ?? []).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const toggle = (value: string, current: string[], set: (next: string[]) => void) => {
    set(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="flex-1 px-5 pt-3">
        <PageHeader
          title="Canciones"
          subtitle="Busca por título, artista o letra."
          action={
            <PrimaryButton
              title="Nueva"
              onPress={() => router.push('/songs/new')}
              icon={<Plus size={16} color="#0F141E" />}
            />
          }
        />
        <Input label="Buscar" value={query} onChangeText={setQuery} placeholder="Título, artista o letra..." autoCapitalize="none" />

        {genres.length ? (
          <View className="mb-3">
            <SectionTitle>Géneros</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {genres.map((genre) => (
                  <Chip
                    key={genre}
                    label={genre}
                    active={selectedGenres.includes(genre)}
                    onPress={() => toggle(genre, selectedGenres, setSelectedGenres)}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}

        {authors.length ? (
          <View className="mb-3">
            <SectionTitle>Autores</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {authors.map((author) => (
                  <Chip
                    key={author}
                    label={author}
                    active={selectedAuthors.includes(author)}
                    onPress={() => toggle(author, selectedAuthors, setSelectedAuthors)}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}

        {error ? <Notice message={error} error /> : null}
        {loading ? (
          <LoadingState label="Buscando..." />
        ) : (
          <FlatList
            data={songs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingBottom: 96, gap: 10 }}
            ListEmptyComponent={<EmptyState title="Sin canciones" message="Crea una canción para empezar." />}
            renderItem={({ item }) => (
              <Pressable onPress={() => router.push(`/songs/${item.id}`)}>
                <Card>
                  <Text className="font-titleSerif text-2xl text-ink">{item.title}</Text>
                  <Text className="mt-1 text-sm text-muted">{item.artist}</Text>
                  {item.authors?.length || item.genres?.length ? (
                    <View className="mt-2 flex-row flex-wrap gap-1.5">
                      {(item.authors ?? []).map((author) => (
                        <Chip key={`author-${item.id}-${author}`} label={author} />
                      ))}
                      {(item.genres ?? []).map((genre) => (
                        <Chip key={`genre-${item.id}-${genre}`} label={genre} active />
                      ))}
                    </View>
                  ) : null}
                  <View className="mt-3 flex-row gap-2">
                    <SectionTitle>{item.defaultKey}</SectionTitle>
                    <Text className="text-xs text-muted">· {item.versionCount ?? 0} versiones</Text>
                  </View>
                </Card>
              </Pressable>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
