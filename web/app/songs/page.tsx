'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Music2, Plus, Search } from 'lucide-react';
import { get } from '@/lib/api';
import type { Song } from '@/lib/types';
import { Notice, PageHeader } from '@/components/Ui';

export default function SongsPage() {
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<Song[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [authors, setAuthors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const genreOptions = useMemo(
    () =>
      Array.from(new Set(catalog.flatMap((song) => song.genres ?? []))).sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [catalog],
  );
  const authorOptions = useMemo(
    () =>
      Array.from(new Set(catalog.flatMap((song) => song.authors ?? []))).sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [catalog],
  );

  useEffect(() => {
    let cancelled = false;
    get<{ songs: Song[] }>('/songs')
      .then((data) => {
        if (!cancelled) setCatalog(data.songs ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('query', query);
    if (genres.length) params.set('genres', genres.join(','));
    if (authors.length) params.set('authors', authors.join(','));
    const timer = setTimeout(() => {
      get<{ songs: Song[] }>(`/songs?${params.toString()}`)
        .then((data) => {
          if (!cancelled) {
            setSongs(data.songs ?? []);
            setError('');
          }
        })
        .catch((caught: unknown) => {
          if (!cancelled) setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las canciones');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, genres, authors]);

  const toggle = (value: string, current: string[], update: (values: string[]) => void) => {
    update(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const unauthorized = error.includes('401') || error.toLowerCase().includes('autoriz');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Canciones"
        subtitle="Tu repertorio, listo para tocar."
        action={
          <Link className="btn btn-primary shrink-0" href="/songs/new">
            <Plus size={16} /> Nueva
          </Link>
        }
      />

      <div className="space-y-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
          <input
            className="input pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por título, artista o letra..."
            aria-label="Buscar canciones"
          />
        </div>

        {genreOptions.length ? (
          <div className="space-y-2">
            <p className="section-title">Géneros</p>
            <div className="flex flex-wrap gap-1.5">
              {genreOptions.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  className={`chip transition ${
                    genres.includes(genre) ? 'border-accent bg-accent/15 text-accent' : ''
                  }`}
                  aria-pressed={genres.includes(genre)}
                  onClick={() => toggle(genre, genres, setGenres)}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {authorOptions.length ? (
          <div className="space-y-2">
            <p className="section-title">Autores</p>
            <div className="flex flex-wrap gap-1.5">
              {authorOptions.map((author) => (
                <button
                  key={author}
                  type="button"
                  className={`chip transition ${
                    authors.includes(author) ? 'border-accent bg-accent/15 text-accent' : ''
                  }`}
                  aria-pressed={authors.includes(author)}
                  onClick={() => toggle(author, authors, setAuthors)}
                >
                  {author}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        unauthorized ? (
          <div className="card space-y-3 text-center">
            <p className="text-sm text-muted">Inicia sesión para ver tus canciones.</p>
            <Link className="btn btn-primary" href="/login">
              Ir a iniciar sesión <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <Notice message={error} error />
        )
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-label="Cargando canciones">
          {[0, 1, 2].map((item) => (
            <div key={item} className="card animate-pulse">
              <div className="h-6 w-1/2 rounded bg-line" />
              <div className="mt-2 h-3 w-1/3 rounded bg-line" />
            </div>
          ))}
        </div>
      ) : songs.length ? (
        <ul className="space-y-3">
          {songs.map((song) => (
            <li key={song.id}>
              <Link
                href={`/songs/${song.id}`}
                className="card block transition hover:border-accent/50 hover:shadow-glow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-script text-3xl text-ink">{song.title}</h2>
                    <p className="truncate text-sm text-muted">{song.artist}</p>
                  </div>
                  <Music2 size={18} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(song.authors ?? []).map((author) => (
                    <span key={`author-${song.id}-${author}`} className="chip">
                      {author}
                    </span>
                  ))}
                  {(song.genres ?? []).map((genre) => (
                    <span key={`genre-${song.id}-${genre}`} className="chip">
                      {genre}
                    </span>
                  ))}
                  <span className="chip">Tonalidad {song.defaultKey}</span>
                  <span className="chip">{song.versionCount ?? 0} versiones</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : !error ? (
        <div className="card py-10 text-center">
          <p className="script-title text-2xl">Sin resultados</p>
          <p className="mt-2 text-sm text-muted">Prueba otra búsqueda o crea una canción nueva.</p>
        </div>
      ) : null}
    </div>
  );
}
