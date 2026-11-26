import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Send, Trash2 } from 'lucide-react-native';
import { Text, TextInput, View } from 'react-native';
import { Card, EmptyState, IconButton, LoadingState, Notice, PrimaryButton, SectionTitle } from '@/components/Ui';
import { get, post, remove } from '@/lib/api';
import type { Comment } from '@/lib/types';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function CommentsPanel({
  targetType,
  targetId,
}: {
  targetType: 'song' | 'songbook';
  targetId: string;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const path = `/${targetType}s/${targetId}/comments`;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await get<{ comments?: Comment[] } | Comment[]>(path);
      setComments(Array.isArray(payload) ? payload : (payload.comments ?? []));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar los comentarios');
    } finally {
      setLoading(false);
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    setBody('');
  }, [targetId]);

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError('');
    try {
      const payload = await post<{ comment: Comment }>(path, { body: text });
      setComments((current) => [...current, payload.comment]);
      setBody('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo publicar el comentario');
    } finally {
      setBusy(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    setError('');
    try {
      await remove(`/comments/${commentId}`);
      setComments((current) => current.filter((comment) => comment.id !== commentId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el comentario');
    }
  };

  return (
    <Card className="gap-3">
      <SectionTitle>Comentarios</SectionTitle>
      {error ? <Notice message={error} error /> : null}
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <TextInput
            value={body}
            onChangeText={setBody}
            onSubmitEditing={() => void submit()}
            placeholder="Escribe un comentario..."
            placeholderTextColor="#64748B"
            multiline
            numberOfLines={2}
            className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink"
            style={{ textAlignVertical: 'top', minHeight: 44 }}
          />
        </View>
        <PrimaryButton
          title="Comentar"
          onPress={() => void submit()}
          disabled={!body.trim()}
          loading={busy}
          icon={<Send size={14} color="#0F141E" />}
        />
      </View>

      {loading ? (
        <LoadingState label="Cargando comentarios..." />
      ) : comments.length ? (
        <View className="gap-2">
          {comments.map((comment) => (
            <View key={comment.id} className="rounded-xl border border-line bg-panel p-3">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-sm font-semibold text-ink">{comment.userName}</Text>
                    <Text className="text-[10px] text-muted">{formatDate(comment.createdAt)}</Text>
                  </View>
                  <Text className="mt-1 text-sm leading-5 text-muted">{comment.body}</Text>
                </View>
                <IconButton label="Eliminar comentario" onPress={() => void deleteComment(comment.id)}>
                  <Trash2 size={13} color="#94A3B8" />
                </IconButton>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <EmptyState title="Sin comentarios" message="Sé el primero en comentar." />
      )}
    </Card>
  );
}
