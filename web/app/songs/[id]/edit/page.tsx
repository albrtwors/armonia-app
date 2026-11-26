'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { get, patch, post, remove } from '@/lib/api';
import { emptyContent, parseContent } from '@/lib/chords';
import type { SongContent, SongDetailResponse, SongVersion } from '@/lib/types';
import ChordEditor from '@/components/ChordEditor';
import StringListInput from '@/components/StringListInput';
import { Notice, PageHeader } from '@/components/Ui';

const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const NEW_VERSION = '__new__';

function EditSongPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const songId = params.id;
  const forceNew = searchParams.get('new') === '1';

  const [data, setData] = useState<SongDetailResponse | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [defaultKey, setDefaultKey] = useState('C');
  const [versionId, setVersionId] = useState(NEW_VERSION);
  const [versionName, setVersionName] = useState('Principal');
  const [baseKey, setBaseKey] = useState('C');
  const [content, setContent] = useState<SongContent>(emptyContent);
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const selectVersion = useCallback(
    (id: string, versions: SongVersion[], fallbackKey: string) => {
      setVersionId(id);
      if (id === NEW_VERSION) {
        setVersionName('Principal');
        setBaseKey(fallbackKey);
        setContent(emptyContent());
        return;
      }
      const version = versions.find((item) => item.id === id);
      if (!version) return;
      setVersionName(version.versionName);
      setBaseKey(version.baseKey);
      setContent(parseContent(version.contentJson));
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    get<SongDetailResponse>(`/songs/${songId}`)
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setTitle(payload.song.title);
        setArtist(payload.song.artist);
        setAuthors(payload.song.authors ?? []);
        setGenres(payload.song.genres ?? []);
        setDefaultKey(payload.song.defaultKey);
        const initialId = forceNew || !payload.versions.length ? NEW_VERSION : payload.versions[0]!.id;
        selectVersion(initialId, payload.versions, payload.song.defaultKey);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'No se pudo cargar la canción');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [songId, forceNew, selectVersion]);

  const saveMetadata = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingMeta(true);
    setError('');
    setMessage('');
    try {
      const result = await patch<{ song: SongDetailResponse['song'] }>(`/songs/${songId}`, {
        title,
        artist,
        authors,
        genres,
        defaultKey,
      });
      setData((current) => (current ? { ...current, song: result.song } : current));
      setMessage('Datos de la canción guardados');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron guardar los datos');
    } finally {
      setSavingMeta(false);
    }
  };

  const saveVersion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!versionName.trim()) {
      setError('Ponle un nombre a la versión');
      return;
    }
    setSavingVersion(true);
    setError('');
    setMessage('');
    const payload = { versionName, contentJson: content, baseKey };
    try {
      if (versionId === NEW_VERSION) {
        const result = await post<{ version: SongVersion }>(`/songs/${songId}/versions`, payload);
        const next = parseContent(result.version.contentJson);
        setData((current) =>
          current
            ? {
                ...current,
                versions: [...current.versions, result.version],
                song: { ...current.song, versionCount: (current.song.versionCount ?? 0) + 1 },
              }
            : current,
        );
        setVersionId(result.version.id);
        setContent(next);
        setMessage('Versión creada');
      } else {
        const result = await patch<{ version: SongVersion }>(`/versions/${versionId}`, payload);
        setData((current) =>
          current
            ? {
                ...current,
                versions: current.versions.map((item) =>
                  item.id === result.version.id ? result.version : item,
                ),
              }
            : current,
        );
        setMessage('Versión guardada');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar la versión');
    } finally {
      setSavingVersion(false);
    }
  };

  const deleteVersion = async () => {
    if (versionId === NEW_VERSION || !data) return;
    if (!window.confirm('¿Eliminar esta versión?')) return;
    try {
      await remove(`/versions/${versionId}`);
      setData({
        ...data,
        versions: data.versions.filter((item) => item.id !== versionId),
        song: { ...data.song, versionCount: Math.max(0, (data.song.versionCount ?? 1) - 1) },
      });
      selectVersion(NEW_VERSION, data.versions.filter((item) => item.id !== versionId), data.song.defaultKey);
      setMessage('Versión eliminada');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar la versión');
    }
  };

  if (loading) return <div className="card animate-pulse h-64" />;
  if (error && !data) return <Notice message={error} error />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Editar canción"
        subtitle={data.song.title}
        action={
          <Link className="btn btn-ghost" href={`/songs/${songId}`} aria-label="Volver a la canción">
            <ArrowLeft size={18} />
          </Link>
        }
      />

      {message ? <Notice message={message} /> : null}
      {error && data ? <Notice message={error} error /> : null}

      <form className="card space-y-4" onSubmit={saveMetadata}>
        <h2 className="section-title">Datos</h2>
        <div>
          <label className="label" htmlFor="edit-title">
            Título
          </label>
          <input
            id="edit-title"
            className="input font-script text-2xl"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="edit-artist">
            Artista
          </label>
          <input
            id="edit-artist"
            className="input"
            value={artist}
            onChange={(event) => setArtist(event.target.value)}
            required
          />
        </div>
        <StringListInput
          id="edit-authors"
          label="Autores"
          values={authors}
          onChange={setAuthors}
          placeholder="Añadir autor"
        />
        <StringListInput
          id="edit-genres"
          label="Géneros"
          values={genres}
          onChange={setGenres}
          placeholder="Añadir género"
        />
        <div>
          <label className="label" htmlFor="edit-default-key">
            Tonalidad base
          </label>
          <select
            id="edit-default-key"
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
        <button type="submit" className="btn w-full" disabled={savingMeta}>
          <Save size={15} /> {savingMeta ? 'Guardando...' : 'Guardar datos'}
        </button>
      </form>

      <form className="space-y-4" onSubmit={saveVersion}>
        <section className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title">Versión</h2>
            {versionId !== NEW_VERSION ? (
              <button
                type="button"
                className="btn btn-ghost text-red-300"
                onClick={() => void deleteVersion()}
              >
                <Trash2 size={14} /> Eliminar versión
              </button>
            ) : null}
          </div>

          <div>
            <label className="label" htmlFor="version-select">
              Seleccionar
            </label>
            <select
              id="version-select"
              className="input"
              value={versionId}
              onChange={(event) => selectVersion(event.target.value, data.versions, data.song.defaultKey)}
            >
              <option value={NEW_VERSION}>Nueva versión</option>
              {data.versions.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.versionName} · {version.baseKey}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="version-name">
                Nombre de versión
              </label>
              <input
                id="version-name"
                className="input"
                value={versionName}
                onChange={(event) => setVersionName(event.target.value)}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="version-key">
                Tonalidad base
              </label>
              <select
                id="version-key"
                className="input"
                value={baseKey}
                onChange={(event) => setBaseKey(event.target.value)}
              >
                {KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <ChordEditor
          key={versionId}
          initialContent={content}
          onChange={(next) => setContent(next)}
        />

        <button type="submit" className="btn btn-primary w-full" disabled={savingVersion}>
          {savingVersion ? 'Guardando...' : versionId === NEW_VERSION ? <Plus size={16} /> : <Save size={16} />}
          {versionId === NEW_VERSION ? ' Crear versión' : ' Guardar versión'}
        </button>
      </form>
    </div>
  );
}

export default function EditSongPageWrapper() {
  return (
    <Suspense fallback={<div className="card animate-pulse h-64" />}>
      <EditSongPage />
    </Suspense>
  );
}
