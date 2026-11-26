'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { get, post, remove } from '@/lib/api';
import type { Comment, CommentTargetType } from '@/lib/types';
import { Notice } from '@/components/Ui';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function CommentsPanel({
  targetType,
  targetId,
}: {
  targetType: CommentTargetType;
  targetId: string;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const path = `/${targetType === 'song' ? 'songs' : 'songbooks'}/${encodeURIComponent(targetId)}/comments`;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await get<{ comments: Comment[] }>(path);
      setComments(data.comments ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar los comentarios');
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;
    setSaving(true);
    setError('');
    try {
      const result = await post<{ comment: Comment }>(path, { body: text });
      setComments((current) => [...current, result.comment]);
      setBody('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo publicar el comentario');
    } finally {
      setSaving(false);
    }
  };

  const deleteComment = async (comment: Comment) => {
    if (!window.confirm('¿Eliminar este comentario?')) return;
    setError('');
    try {
      await remove(`/comments/${encodeURIComponent(comment.id)}`);
      setComments((current) => current.filter((item) => item.id !== comment.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el comentario');
    }
  };

  return (
    <section className="card space-y-4" aria-labelledby={`comments-${targetType}-${targetId}`}>
      <h2 id={`comments-${targetType}-${targetId}`} className="section-title">
        Comentarios
      </h2>

      {error ? <Notice message={error} error /> : null}

      <form className="space-y-3" onSubmit={submit}>
        <label className="label" htmlFor={`comment-body-${targetType}-${targetId}`}>
          Escribe un comentario
        </label>
        <textarea
          id={`comment-body-${targetType}-${targetId}`}
          className="input min-h-20 resize-y"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Comparte un arreglo, una letra o un recuerdo..."
          maxLength={2000}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={saving || !body.trim()}>
          {saving ? 'Publicando...' : 'Comentar'}
        </button>
      </form>

      {loading ? (
        <div className="space-y-2" aria-label="Cargando comentarios">
          <div className="h-16 animate-pulse rounded-xl bg-line" />
          <div className="h-16 animate-pulse rounded-xl bg-line" />
        </div>
      ) : comments.length ? (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded-xl border border-line bg-panel p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-accent">{comment.userName}</p>
                  <p className="text-[11px] text-muted">{formatDate(comment.createdAt)}</p>
                </div>
                <button
                  type="button"
                  className="icon-btn h-7 w-7 hover:text-red-300"
                  onClick={() => void deleteComment(comment)}
                  aria-label={`Eliminar comentario de ${comment.userName}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{comment.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-center text-sm text-muted">Aún no hay comentarios.</p>
      )}
    </section>
  );
}
