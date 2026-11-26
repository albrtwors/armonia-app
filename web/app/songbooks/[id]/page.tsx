'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronRight, Plus, Search, Trash2 } from 'lucide-react';
import { get, patch, post, remove } from '@/lib/api';
import type { Song, Songbook, SongbookSong } from '@/lib/types';
import CommentsPanel from '@/components/CommentsPanel';
import SongDetail from '@/components/SongDetail';
import { Notice, PageHeader } from '@/components/Ui';

export default function SongbookDetailPage() {
  const params = useParams<{ id: string }>();
  const songbookId = params.id;

  const [songbook, setSongbook] = useState<Songbook | null>(null);
  const [songs, setSongs] = useState<SongbookSong[]>([]);
  const [catalog, setCatalog] = useState<Song[]>([]);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, allSongs] = await Promise.all([
        get<{ songbook: Songbook; songs: SongbookSong[] }>(`/songbooks/${songbookId}`),
        get<{ songs: Song[] }>('/songs'),
      ]);
      setSongbook(detail.songbook);
      setSongs(detail.songs);
      setCatalog(allSongs.songs);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar el cancionero');
    } finally {
      setLoading(false);
    }
  }, [songbookId]);

  useEffect(() => {
    void load();
  }, [load]);

  const available = useMemo(() => {
    const included = new Set(songs.map((song) => song.id));
    const term = query.trim().toLowerCase();
    return catalog.filter(
      (song) =>
        !included.has(song.id) &&
        (!term || song.title.toLowerCase().includes(term) || song.artist.toLowerCase().includes(term)),
    );
  }, [catalog, songs, query]);

  const addSong = async (song: Song) => {
    try {
      await post(`/songbooks/${songbookId}/songs`, { songId: song.id });
      setQuery('');
      setNotice(`«${song.title}» añadida`);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo añadir la canción');
    }
  };

  const moveSong = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= songs.length) return;
    const next = [...songs];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    setSongs(next);
    try {
      await patch(`/songbooks/${songbookId}/order`, { orderedSongIds: next.map((song) => song.id) });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo reordenar');
      await load();
    }
  };

  const removeSong = async (song: SongbookSong) => {
    if (!window.confirm(`¿Quitar «${song.title}» del cancionero?`)) return;
    try {
      await remove(`/songbooks/${songbookId}/songs/${song.id}`);
      setSongs((current) => current.filter((item) => item.id !== song.id));
      if (expanded === song.id) setExpanded(null);
      setNotice('Canción quitada del cancionero');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo quitar la canción');
    }
  };

  if (loading) return <div className="card animate-pulse h-72" />;
  if (error && !songbook) return <Notice message={error} error />;
  if (!songbook) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={songbook.title}
        subtitle={
          songbook.date
            ? `${songbook.description || 'Cancionero'} · ${songbook.date}`
            : songbook.description || 'Cancionero'
        }
        action={
          <Link className="btn btn-ghost" href="/songbooks" aria-label="Volver">
            <ArrowLeft size={18} />
          </Link>
        }
      />

      {notice ? <Notice message={notice} /> : null}
      {error && songbook ? <Notice message={error} error /> : null}

      <section className="card space-y-3">
        <h2 className="section-title">Añadir canción</h2>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
          <input
            className="input pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar en tus canciones..."
            aria-label="Buscar canción para añadir"
          />
        </div>
        {query.trim() ? (
          <ul className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-line bg-panel p-1">
            {available.length ? (
              available.slice(0, 12).map((song) => (
                <li key={song.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-surface"
                    onClick={() => void addSong(song)}
                  >
                    <Plus size={14} className="shrink-0 text-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{song.title}</span>
                      <span className="block truncate text-xs text-muted">{song.artist}</span>
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-2 py-3 text-center text-xs text-muted">Sin canciones disponibles</li>
            )}
          </ul>
        ) : null}
      </section>

      <section className="space-y-3" aria-label="Canciones del cancionero">
        <h2 className="section-title">
          {songs.length} {songs.length === 1 ? 'canción' : 'canciones'}
        </h2>
        {songs.length ? (
          <ol className="space-y-3">
            {songs.map((song, index) => (
              <li key={song.id} className="card">
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center font-mono text-xs text-muted">{index + 1}</span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setExpanded(expanded === song.id ? null : song.id)}
                    aria-expanded={expanded === song.id}
                  >
                    <span className="block truncate font-script text-2xl text-ink">{song.title}</span>
                    <span className="block truncate text-xs text-muted">{song.artist}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void moveSong(index, -1)}
                    disabled={index === 0}
                    aria-label={`Subir ${song.title}`}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void moveSong(index, 1)}
                    disabled={index === songs.length - 1}
                    aria-label={`Bajar ${song.title}`}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setExpanded(expanded === song.id ? null : song.id)}
                    aria-label={expanded === song.id ? 'Contraer canción' : 'Expandir canción'}
                  >
                    {expanded === song.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn hover:text-red-300"
                    onClick={() => void removeSong(song)}
                    aria-label={`Quitar ${song.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {expanded === song.id ? (
                  <div className="mt-4 border-t border-line pt-4">
                    <SongDetail
                      songId={song.id}
                      initialVersionId={song.preferredVersionId}
                      initialPresetId={song.preferredPresetId}
                      embedded
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <div className="card py-8 text-center text-sm text-muted">Este cancionero está vacío.</div>
        )}
      </section>

      <CommentsPanel targetType="songbook" targetId={songbookId} />
    </div>
  );
}
