'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, MailCheck } from 'lucide-react';
import { post } from '@/lib/api';
import type { MessageResponse } from '@/lib/types';
import { Notice } from '@/components/Ui';

export default function ForgotPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await post<MessageResponse>('/auth/forgot-password', { email });
      setNotice(result.message);
      setStep(2);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo enviar el código');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await post<MessageResponse>('/auth/reset-password', { email, code, password });
      setNotice(result.message);
      setTimeout(() => router.push('/login'), 1200);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo actualizar la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-6 py-8">
      <div>
        <h1 className="script-title text-5xl">Recuperar acceso</h1>
        <p className="mt-2 text-sm text-muted">
          {step === 1 ? 'Te enviaremos un código de 6 dígitos.' : 'Introduce el código y tu nueva contraseña.'}
        </p>
      </div>

      {notice ? <Notice message={notice} /> : null}
      {error ? <Notice message={error} error /> : null}

      {step === 1 ? (
        <form className="card space-y-4" onSubmit={requestCode}>
          <div>
            <label className="label" htmlFor="forgot-email">
              Correo
            </label>
            <input
              id="forgot-email"
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            <MailCheck size={16} /> {loading ? 'Enviando...' : 'Enviar código'}
          </button>
        </form>
      ) : (
        <form className="card space-y-4" onSubmit={resetPassword}>
          <div>
            <label className="label" htmlFor="reset-code">
              Código
            </label>
            <input
              id="reset-code"
              className="input font-mono tracking-[0.4em]"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="reset-password">
              Nueva contraseña
            </label>
            <input
              id="reset-password"
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              autoComplete="new-password"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            <ArrowRight size={16} /> {loading ? 'Actualizando...' : 'Actualizar contraseña'}
          </button>
          <button
            type="button"
            className="btn btn-ghost w-full"
            onClick={() => {
              setStep(1);
              setCode('');
              setPassword('');
              setNotice('');
            }}
          >
            <ArrowLeft size={14} /> Cambiar correo
          </button>
        </form>
      )}

      <p className="text-center text-xs text-muted">
        <Link className="text-accent hover:underline" href="/login">
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}
