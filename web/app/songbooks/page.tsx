'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { BookOpen, CalendarDays, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { get, patch, post, remove } from '@/lib/api';
import type { Songbook } from '@/lib/types';
import { Modal, Notice, PageHeader } from '@/components/Ui';

export default function SongbooksPage() {
  const [songbooks, setSongbooks] = useState<Songbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [saving, setSaving] = useState(false);

  const params = useMemo(() => {
    const result = new URLSearchParams();
    result.set('query', query);
    if (from) result.set('from', from);
    if (to) result.set('to', to);
    return result;
  }, [query, from, to]);

  const load = useCallback(async (search: URLSearchParams) => {
    setLoading(true);
    try {
      const data = await get<{ songbooks: Songbook[] }>(`/songbooks?${search.toString()}`);
      setSongbooks(data.songbooks ?? []);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar los cancioneros');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(params);
    }, 250);
    return () => clearTimeout(timer);
  }, [load, params]);

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDate('');
    setOpen(true);
  };

  const openEdit = (songbook: Songbook) => {
    setEditingId(songbook.id);
    setTitle(songbook.title);
    setDescription(songbook.description);
    setDate(songbook.date ?? '');
    setOpen(true);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        const result = await patch<{ songbook: Songbook }>(`/songbooks/${editingId}`, {
          title,
          description,
          date: date || null,
        });
        setSongbooks((current) =>
          current.map((item) =>
            item.id === editingId ? { ...result.songbook, songCount: item.songCount } : item,
          ),
        );
        setNotice('Cancionero actualizado');
      } else {
        const result = await post<{ songbook: Songbook }>('/songbooks', {
          title,
          description,
          date: date || null,
        });
        setSongbooks((current) => [...current, result.songbook]);
        setNotice('Cancionero creado');
      }
      setOpen(false);
      void load(params);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el cancionero');
    } finally {
      setSaving(false);
    }
  };

  const deleteSongbook = async (songbook: Songbook) => {
    if (!window.confirm(`¿Eliminar «${songbook.title}»?`)) return;
    try {
      await remove(`/songbooks/${songbook.id}`);
      setSongbooks((current) => current.filter((item) => item.id !== songbook.id));
      setNotice('Cancionero eliminado');
      void load(params);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el cancionero');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cancioneros"
        subtitle="Organiza tu repertorio por momentos."
        action={
          <button type="button" className="btn btn-primary shrink-0" onClick={openCreate}>
            <Plus size={16} /> Nuevo
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-3">
          <Search size={15} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
          <input
            className="input pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar cancioneros..."
            aria-label="Buscar cancioneros"
          />
        </div>
        <div>
          <label className="label" htmlFor="songbooks-from">
            Desde
          </label>
          <input
            id="songbooks-from"
            type="date"
            className="input"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="songbooks-to">
            Hasta
          </label>
          <input
            id="songbooks-to"
            type="date"
            className="input"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Editar cancionero' : 'Nuevo cancionero'}>
        <form className="space-y-4" onSubmit={save}>
          <div>
            <label className="label" htmlFor="songbook-title">
              Título
            </label>
            <input
              id="songbook-title"
              className="input font-script text-2xl"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="songbook-description">
              Descripción
            </label>
            <textarea
              id="songbook-description"
              className="input min-h-20 resize-y"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Opcional"
              maxLength={2000}
            />
          </div>
          <div>
            <label className="label" htmlFor="songbook-date">
              Fecha
            </label>
            <input
              id="songbook-date"
              type="date"
              className="input"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      {notice ? <Notice message={notice} /> : null}
      {error ? <Notice message={error} error /> : null}

      {loading ? (
        <div className="card animate-pulse h-28" />
      ) : songbooks.length ? (
        <ul className="space-y-3">
          {songbooks.map((songbook) => (
            <li key={songbook.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/songbooks/${songbook.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate font-script text-3xl text-ink">{songbook.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {songbook.description || 'Sin descripción'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {songbook.date ? (
                      <span className="chip">
                        <CalendarDays size={13} /> {songbook.date}
                      </span>
                    ) : null}
                    <span className="chip">
                      <BookOpen size={13} /> {songbook.songCount ?? 0} canciones
                    </span>
                  </div>
                </Link>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => openEdit(songbook)}
                    aria-label={`Editar ${songbook.title}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn hover:text-red-300"
                    onClick={() => void deleteSongbook(songbook)}
                    aria-label={`Eliminar ${songbook.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : !error ? (
        <div className="card py-10 text-center">
          <p className="script-title text-2xl">Aún no hay cancioneros</p>
          <p className="mt-2 text-sm text-muted">Crea uno para agrupar tus canciones.</p>
        </div>
      ) : null}
    </div>
  );
}
