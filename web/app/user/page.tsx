'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, Save, Upload, UserRound } from 'lucide-react';
import { API_BASE } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Notice, PageHeader } from '@/components/Ui';

export default function UserPage() {
  const { user, loading, logout, updateProfile, uploadAvatar } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [avatarMissing, setAvatarMissing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatarMissing(false);
    }
  }, [user]);

  if (loading) return <div className="card animate-pulse h-72" />;

  if (!user) {
    return (
      <div className="card space-y-4 py-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-line bg-surface text-accent">
          <UserRound size={28} />
        </div>
        <div>
          <h1 className="script-title text-3xl">Tu espacio</h1>
          <p className="mt-2 text-sm text-muted">Inicia sesión para guardar tu perfil y tus canciones.</p>
        </div>
        <Link className="btn btn-primary w-full" href="/login">
          Iniciar sesión
        </Link>
        <Link className="btn w-full" href="/register">
          Crear cuenta
        </Link>
      </div>
    );
  }

  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateProfile(name);
      setNotice('Nombre actualizado');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo actualizar el nombre');
    } finally {
      setSaving(false);
    }
  };

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setNotice('');
    try {
      await uploadAvatar(file);
      setAvatarMissing(false);
      setAvatarVersion(Date.now());
      setNotice('Avatar actualizado');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo subir el avatar');
    }
  };

  const signOut = async () => {
    await logout();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Usuario" subtitle="Tu perfil de Armonía." />

      {notice ? <Notice message={notice} /> : null}
      {error ? <Notice message={error} error /> : null}

      <section className="card flex flex-col items-center gap-3 py-6">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-accent/50 bg-surface font-script text-4xl text-accent">
          {avatarMissing ? (
            user.name.trim().charAt(0).toUpperCase() || 'U'
          ) : (
            <img
              src={`${API_BASE}/users/${user.id}/avatar?t=${avatarVersion}`}
              alt={`Avatar de ${user.name}`}
              className="h-full w-full object-cover"
              onError={() => setAvatarMissing(true)}
            />
          )}
        </div>
        <div className="text-center">
          <p className="font-script text-3xl text-ink">{user.name}</p>
          <p className="text-xs text-muted">{user.email}</p>
        </div>
        <label className="btn cursor-pointer">
          <Upload size={15} /> Cambiar avatar
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => void changeAvatar(event.target.files?.[0])}
            aria-label="Seleccionar avatar"
          />
        </label>
      </section>

      <form className="card space-y-4" onSubmit={saveName}>
        <div>
          <label className="label" htmlFor="user-name">
            Nombre
          </label>
          <input
            id="user-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={saving || !name.trim()}>
          <Save size={15} /> {saving ? 'Guardando...' : 'Guardar nombre'}
        </button>
      </form>

      <div className="space-y-2">
        <Link className="btn w-full" href="/forgot">
          Cambiar contraseña
        </Link>
        <button type="button" className="btn w-full text-red-300" onClick={() => void signOut()}>
          <LogOut size={15} /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}
