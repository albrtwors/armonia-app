import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, IconButton, Input, LoadingState, Modal, Notice, PageHeader, PrimaryButton } from '@/components/Ui';
import { get, patch, post, remove } from '@/lib/api';
import type { MessageResponse, Songbook } from '@/lib/types';

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 0));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === (month ?? 1) - 1 &&
    date.getUTCDate() === day
  );
}

export default function SongbooksScreen() {
  const router = useRouter();
  const [songbooks, setSongbooks] = useState<Songbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Songbook | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [dateError, setDateError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filters, setFilters] = useState({ query: '', from: '', to: '' });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters({ query: query.trim(), from: from.trim(), to: to.trim() });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, from, to]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        query: filters.query,
        from: filters.from,
        to: filters.to,
      });
      const result = await get<{ songbooks: Songbook[] }>(`/songbooks?${params.toString()}`);
      setSongbooks(result.songbooks);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar los cancioneros');
    } finally {
      setLoading(false);
    }
  }, [filters.query, filters.from, filters.to]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDate('');
    setDateError('');
    setFormOpen(true);
  };

  const openEdit = (songbook: Songbook) => {
    setEditing(songbook);
    setTitle(songbook.title);
    setDescription(songbook.description);
    setDate(songbook.date ?? '');
    setDateError('');
    setFormOpen(true);
  };

  const save = async () => {
    const cleanDate = date.trim();
    if (cleanDate && !validDate(cleanDate)) {
      setDateError('Usa el formato YYYY-MM-DD');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = { title: title.trim(), description: description.trim(), date: cleanDate || null };
      if (editing) {
        await patch(`/songbooks/${editing.id}`, payload);
      } else {
        await post('/songbooks', payload);
      }
      setFormOpen(false);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el cancionero');
    } finally {
      setBusy(false);
    }
  };

  const deleteSongbook = (songbook: Songbook) => {
    Alert.alert('Eliminar cancionero', `¿Eliminar «${songbook.title}»?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await remove<MessageResponse>(`/songbooks/${songbook.id}`);
            await load();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el cancionero');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="flex-1 px-5 pt-3">
        <PageHeader
          title="Cancioneros"
          subtitle="Agrupa canciones para cada servicio."
          action={<PrimaryButton title="Nuevo" onPress={openNew} icon={<Plus size={16} color="#0F141E" />} />}
        />
        <View className="mb-3 flex-row gap-2">
          <View className="flex-1">
            <Input label="Buscar" value={query} onChangeText={setQuery} placeholder="Título..." autoCapitalize="none" />
          </View>
          <View className="w-32">
            <Input label="Desde" value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numeric" />
          </View>
          <View className="w-32">
            <Input label="Hasta" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numeric" />
          </View>
        </View>
        {error ? <Notice message={error} error /> : null}
        {loading ? (
          <LoadingState label="Cargando cancioneros..." />
        ) : (
          <FlatList
            data={songbooks}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            contentContainerStyle={{ paddingBottom: 96, gap: 10 }}
            ListEmptyComponent={<EmptyState title="Sin cancioneros" message="Crea uno para organizar tus canciones." />}
            renderItem={({ item }) => (
              <View className="flex-1">
                <Card className="min-h-36 justify-between">
                  <Pressable onPress={() => router.push(`/songbooks/${item.id}`)}>
                    <Text className="font-titleSerif text-xl text-ink">{item.title}</Text>
                    <Text className="mt-1 text-xs text-muted" numberOfLines={3}>{item.description || 'Sin descripción'}</Text>
                  </Pressable>
                  <View className="mt-3 flex-row items-center justify-between">
                    <Text className="text-xs text-accent">{item.songCount ?? 0} canciones</Text>
                    <View className="flex-row gap-1">
                      <IconButton label="Editar" onPress={() => openEdit(item)}>
                        <Pencil size={13} color="#94A3B8" />
                      </IconButton>
                      <IconButton label="Eliminar" onPress={() => deleteSongbook(item)}>
                        <Trash2 size={13} color="#94A3B8" />
                      </IconButton>
                    </View>
                  </View>
                  <Pressable onPress={() => router.push(`/songbooks/${item.id}`)} className="mt-2">
                    <Text className="text-xs text-accent">
                      {item.date ? `Fecha: ${item.date}` : 'Sin fecha'}
                    </Text>
                  </Pressable>
                </Card>
              </View>
            )}
          />
        )}
      </View>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Editar cancionero' : 'Nuevo cancionero'}>
        <View className="gap-3">
          <Input label="Título" value={title} onChangeText={setTitle} placeholder="Nombre del cancionero" />
          <Input label="Descripción" value={description} onChangeText={setDescription} placeholder="Opcional" multiline numberOfLines={3} />
          <Input
            label="Fecha (YYYY-MM-DD)"
            value={date}
            onChangeText={(value) => {
              setDate(value);
              setDateError('');
            }}
            placeholder="2026-11-26"
            autoCapitalize="none"
            keyboardType="numeric"
            error={dateError}
          />
          <PrimaryButton title="Guardar" onPress={() => void save()} loading={busy} disabled={!title.trim()} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
