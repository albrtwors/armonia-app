'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { post } from '@/lib/api';
import type { Song } from '@/lib/types';
import StringListInput from '@/components/StringListInput';
import { Notice, PageHeader } from '@/components/Ui';

const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export default function NewSongPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [defaultKey, setDefaultKey] = useState('C');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await post<{ song: Song }>('/songs', {
        title,
        artist,
        authors,
        genres,
        defaultKey,
      });
      router.push(`/songs/${result.song.id}/edit`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear la canción');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nueva canción"
        subtitle="Empieza por los datos básicos."
        action={
          <Link className="btn btn-ghost" href="/songs" aria-label="Volver">
            <ArrowLeft size={18} />
          </Link>
        }
      />

      <form className="card space-y-4" onSubmit={submit}>
        <div>
          <label className="label" htmlFor="song-title">
            Título
          </label>
          <input
            id="song-title"
            className="input font-script text-2xl"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nombre de la canción"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="song-artist">
            Artista
          </label>
          <input
            id="song-artist"
            className="input"
            value={artist}
            onChange={(event) => setArtist(event.target.value)}
            placeholder="Intérprete o autor"
            required
          />
        </div>
        <StringListInput
          id="song-authors"
          label="Autores"
          values={authors}
          onChange={setAuthors}
          placeholder="Añadir autor"
        />
        <StringListInput
          id="song-genres"
          label="Géneros"
          values={genres}
          onChange={setGenres}
          placeholder="Añadir género"
        />
        <div>
          <label className="label" htmlFor="song-key">
            Tonalidad base
          </label>
          <select
            id="song-key"
            className="input"
            value={defaultKey}
            onChange={(event) => setDefaultKey(event.target.value)}
          >
            {KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </div>
        {error ? <Notice message={error} error /> : null}
        <button type="submit" className="btn btn-primary w-full" disabled={saving}>
          <Plus size={16} /> {saving ? 'Creando...' : 'Crear y escribir acordes'}
        </button>
      </form>
    </div>
  );
}
