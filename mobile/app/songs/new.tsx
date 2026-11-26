import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import StringListInput from '@/components/StringListInput';
import { Input, Notice, PrimaryButton, ScreenHeader } from '@/components/Ui';
import { post } from '@/lib/api';
import type { Song } from '@/lib/types';

export default function NewSongScreen() {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [defaultKey, setDefaultKey] = useState('C');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await post<{ song: Song }>('/songs', {
        title: title.trim(),
        artist: artist.trim(),
        authors,
        genres,
        defaultKey: defaultKey.trim() || 'C',
      });
      router.replace(`/songs/${result.song.id}/edit?new=1`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear la canción');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <ScreenHeader title="Nueva canción" subtitle="Añade los datos básicos." />
        <View className="gap-3">
          {error ? <Notice message={error} error /> : null}
          <Input label="Título" value={title} onChangeText={setTitle} placeholder="Nombre de la canción" />
          <Input label="Artista" value={artist} onChangeText={setArtist} placeholder="Artista o banda" />
          <StringListInput label="Autores" value={authors} onChange={setAuthors} placeholder="Autor, otro autor..." />
          <StringListInput label="Géneros" value={genres} onChange={setGenres} placeholder="Género, otro género..." />
          <Input label="Tonalidad" value={defaultKey} onChangeText={setDefaultKey} placeholder="C" autoCapitalize="none" />
          <PrimaryButton title="Crear y editar acordes" onPress={() => void submit()} loading={busy} disabled={!title.trim() || !artist.trim()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
