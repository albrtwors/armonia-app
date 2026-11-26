'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Notice } from '@/components/Ui';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await register({ name, email, password });
      router.push('/songs');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear la cuenta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-6 py-8">
      <div>
        <h1 className="script-title text-5xl">Únete a Armonía</h1>
        <p className="mt-2 text-sm text-muted">Guarda tus letras y acordes en un solo lugar.</p>
      </div>

      <form className="card space-y-4" onSubmit={submit}>
        <div>
          <label className="label" htmlFor="register-name">
            Nombre
          </label>
          <input
            id="register-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="register-email">
            Correo
          </label>
          <input
            id="register-email"
            type="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="register-password">
            Contraseña
          </label>
          <input
            id="register-password"
            type="password"
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            autoComplete="new-password"
            required
          />
          <p className="mt-1 text-[11px] text-muted">Mínimo 6 caracteres.</p>
        </div>
        {error ? <Notice message={error} error /> : null}
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
          <ArrowRight size={16} />
        </button>
      </form>

      <p className="text-center text-xs text-muted">
        ¿Ya tienes cuenta?{' '}
        <Link className="text-accent hover:underline" href="/login">
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}
