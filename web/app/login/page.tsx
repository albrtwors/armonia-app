'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Guitar } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Notice } from '@/components/Ui';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login({ email, password });
      router.push('/songs');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col justify-center gap-6 py-8">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/40 bg-accent/10 text-accent">
          <Guitar size={26} />
        </div>
        <h1 className="script-title text-5xl">Armonía</h1>
        <p className="mt-2 text-sm text-muted">Tus canciones, siempre a tiempo.</p>
      </div>

      <form className="card space-y-4" onSubmit={submit}>
        <div>
          <label className="label" htmlFor="login-email">
            Correo
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">
            Contraseña
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error ? <Notice message={error} error /> : null}
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'Entrando...' : 'Iniciar sesión'}
          <ArrowRight size={16} />
        </button>
      </form>

      <div className="flex items-center justify-between text-xs text-muted">
        <Link className="hover:text-accent" href="/register">
          Crear cuenta
        </Link>
        <Link className="hover:text-accent" href="/forgot">
          Olvidé mi contraseña
        </Link>
      </div>
    </div>
  );
}
