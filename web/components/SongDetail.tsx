'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftToLine, Download, Eye, EyeOff, Pencil, Plus, Save, X } from 'lucide-react';
import { downloadBlob, get, post, remove } from '@/lib/api';
import { collectChords, emptyContent, parseContent, transposeChord } from '@/lib/chords';
import type { KeyPreset, SongDetailResponse } from '@/lib/types';
import ChordDiagrams from '@/components/ChordDiagrams';
import CommentsPanel from '@/components/CommentsPanel';
import SongLyrics from '@/components/SongLyrics';
import { Modal, Notice } from '@/components/Ui';

export default function SongDetail({
  songId,
  initialVersionId,
  initialPresetId,
  embedded = false,
}: {
  songId: string;
  initialVersionId?: string | null;
  initialPresetId?: string | null;
  embedded?: boolean;
}) {
  const [data, setData] = useState<SongDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeVersionId, setActiveVersionId] = useState('');
  const [offset, setOffset] = useState(0);
  const [showChords, setShowChords] = useState(true);
  const [activeChord, setActiveChord] = useState<string | null>(null);
  const [presetOpen, setPresetOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await get<SongDetailResponse>(`/songs/${songId}`);
      setData(payload);
      const preferred = payload.versions.find((version) => version.id === initialVersionId);
      setActiveVersionId(preferred?.id ?? payload.versions[0]?.id ?? '');
      const preset = payload.presets.find((item) => item.id === initialPresetId);
      setOffset(preset?.semitoneOffset ?? 0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la canción');
    } finally {
      setLoading(false);
    }
  }, [songId, initialVersionId, initialPresetId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeVersion = data?.versions.find((version) => version.id === activeVersionId) ?? data?.versions[0];
  const content = useMemo(
    () => (activeVersion ? parseContent(activeVersion.contentJson) : emptyContent()),
    [activeVersion],
  );
  const diagramChords = useMemo(
    () => Array.from(new Set(collectChords(content).map((chord) => transposeChord(chord, offset)))),
    [content, offset],
  );
  const currentKey = transposeChord(activeVersion?.baseKey || data?.song.defaultKey || 'C', offset);

  const savePreset = async () => {
    const name = presetName.trim();
    if (!name || !data) return;
    setSaving(true);
    setError('');
    try {
      const result = await post<{ preset: KeyPreset }>(`/songs/${songId}/presets`, {
        presetName: name,
        semitoneOffset: offset,
      });
      setData({ ...data, presets: [...data.presets, result.preset] });
      setPresetOpen(false);
      setPresetName('');
      setMessage(`Preset «${result.preset.presetName}» guardado`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el preset');
    } finally {
      setSaving(false);
    }
  };

  const deletePreset = async (preset: KeyPreset) => {
    if (!data) return;
    try {
      await remove(`/presets/${preset.id}`);
      setData({ ...data, presets: data.presets.filter((item) => item.id !== preset.id) });
      if (offset === preset.semitoneOffset) setOffset(0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el preset');
    }
  };

  const downloadPdf = async () => {
    setDownloadingPdf(true);
    setError('');
    try {
      const safeTitle =
        (data?.song.title ?? 'cancion')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9-_]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .toLowerCase() || 'cancion';
      const params = new URLSearchParams({ offset: String(offset) });
      if (activeVersion?.id) params.set('versionId', activeVersion.id);
      await downloadBlob(`/songs/${songId}/pdf?${params.toString()}`, `${safeTitle}.pdf`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo descargar el PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="card animate-pulse space-y-3">
        <div className="h-8 w-2/3 rounded bg-line" />
        <div className="h-4 w-1/3 rounded bg-line" />
        <div className="h-40 rounded bg-line" />
      </div>
    );
  }

  if (error && !data) return <Notice message={error} error />;
  if (!data) return null;

  return (
    <article className={embedded ? 'space-y-4' : 'space-y-5'}>
      <header>
        <h1 className={`font-script text-ink ${embedded ? 'text-3xl' : 'text-5xl'}`}>{data.song.title}</h1>
        <p className="mt-1 text-sm text-muted">{data.song.artist}</p>
        {data.song.authors?.length || data.song.genres?.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {(data.song.authors ?? []).map((author) => (
              <span key={`author-${author}`} className="chip">
                Autor · {author}
              </span>
            ))}
            {(data.song.genres ?? []).map((genre) => (
              <span key={`genre-${genre}`} className="chip">
                Género · {genre}
              </span>
            ))}
          </div>
        ) : null}
        {data.presets.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.presets.map((preset) => (
              <div
                key={preset.id}
                className={`chip ${offset === preset.semitoneOffset ? 'border-accent text-accent' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => setOffset(preset.semitoneOffset)}
                  aria-label={`Aplicar preset ${preset.presetName}`}
                >
                  {preset.presetName}
                  <span className="ml-1 font-mono text-[10px]">
                    {preset.semitoneOffset > 0 ? '+' : ''}
                    {preset.semitoneOffset}
                  </span>
                </button>
                <button
                  type="button"
                  className="text-muted/60 hover:text-red-300"
                  onClick={() => void deletePreset(preset)}
                  aria-label={`Eliminar preset ${preset.presetName}`}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </header>

      {message ? <Notice message={message} /> : null}
      {error && data ? <Notice message={error} error /> : null}

      <section className="card space-y-4" aria-label="Controles de la canción">
        <div className="flex flex-wrap items-center gap-2">
          <Link className="btn btn-ghost" href={`/songs/${songId}/edit`}>
            <Pencil size={14} /> Editar canción
          </Link>
          <Link className="btn btn-ghost" href={`/songs/${songId}/edit?new=1`}>
            <Plus size={14} /> Nueva versión
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void downloadPdf()}
            disabled={downloadingPdf}
          >
            <Download size={14} /> {downloadingPdf ? 'Descargando...' : 'Descargar PDF'}
          </button>
          <button
            type="button"
            className="btn btn-ghost ml-auto"
            onClick={() => setShowChords(!showChords)}
            aria-pressed={!showChords}
          >
            {showChords ? <EyeOff size={14} /> : <Eye size={14} />}
            {showChords ? 'Ocultar acordes' : 'Mostrar acordes'}
          </button>
        </div>

        <div>
          <label className="label" htmlFor={`version-${songId}`}>
            Versión
          </label>
          <select
            id={`version-${songId}`}
            className="input"
            value={activeVersion?.id ?? ''}
            onChange={(event) => {
              setActiveVersionId(event.target.value);
              setActiveChord(null);
            }}
          >
            {data.versions.length ? (
              data.versions.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.versionName} · {version.baseKey}
                </option>
              ))
            ) : (
              <option value="">Sin versiones</option>
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3">
          <div>
            <p className="section-title">Tonalidad</p>
            <p className="mt-0.5 font-mono text-lg text-accent">
              {currentKey}
              <span className="ml-2 text-xs text-muted">
                {offset > 0 ? '+' : ''}
                {offset} semitonos
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => setOffset(Math.max(-12, offset - 1))}
              disabled={offset <= -12 || !activeVersion}
              aria-label="Bajar un semitono"
            >
              −½
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setOffset(Math.min(12, offset + 1))}
              disabled={offset >= 12 || !activeVersion}
              aria-label="Subir un semitono"
            >
              +½
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPresetName(`${currentKey} ${activeVersion?.versionName ?? ''}`.trim());
                setPresetOpen(true);
              }}
              disabled={!activeVersion}
            >
              <Save size={14} /> Guardar esta tonalidad
            </button>
          </div>
        </div>

        <div className="border-t border-line pt-3">
          <SongLyrics
            content={content}
            offset={offset}
            showChords={showChords}
            activeChord={activeChord}
            onChordClick={(chord) => setActiveChord((current) => (current === chord ? null : chord))}
          />
        </div>
      </section>

      <ChordDiagrams chords={diagramChords} />

      <CommentsPanel targetType="song" targetId={songId} />

      <Link className="btn btn-ghost w-full" href="/songs">
        <ArrowLeftToLine size={14} /> Volver a canciones
      </Link>

      <Modal open={presetOpen} onClose={() => setPresetOpen(false)} title="Guardar tonalidad">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void savePreset();
          }}
        >
          <div>
            <label className="label" htmlFor="preset-name">
              Nombre del preset
            </label>
            <input
              id="preset-name"
              className="input"
              value={presetName}
              onChange={(event) => setPresetName(event.target.value)}
              placeholder="Ej. Voz alta"
              required
            />
          </div>
          <p className="text-xs text-muted">
            Se guardará con desplazamiento de {offset > 0 ? '+' : ''}
            {offset} semitonos ({currentKey}).
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" onClick={() => setPresetOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={saving || !presetName.trim()}>
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </article>
  );
}
