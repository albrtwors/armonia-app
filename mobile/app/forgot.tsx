import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import AuthShell from '@/components/AuthShell';
import { Input, Notice, PrimaryButton, SectionTitle } from '@/components/Ui';
import { post } from '@/lib/api';
import type { MessageResponse } from '@/lib/types';

export default function ForgotScreen() {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const requestCode = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await post<MessageResponse>('/auth/forgot-password', { email: email.trim() });
      setMessage(result.message);
      setStep('reset');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo enviar el código');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await post<MessageResponse>('/auth/reset-password', {
        email: email.trim(),
        code: code.trim(),
        password,
      });
      setMessage(result.message);
      router.replace('/login');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo actualizar la contraseña');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Recuperar acceso"
      subtitle="Te enviaremos un código de 6 dígitos a tu correo."
      footer={
        <Pressable onPress={() => router.push('/login')}>
          <Text className="text-center text-sm text-accent">Volver a iniciar sesión</Text>
        </Pressable>
      }
    >
      <View className="gap-3">
        {message ? <Notice message={message} /> : null}
        {error ? <Notice message={error} error /> : null}
        <Input label="Correo" value={email} onChangeText={setEmail} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" />
        {step === 'reset' ? (
          <View className="gap-3">
            <SectionTitle>Código y nueva contraseña</SectionTitle>
            <Input label="Código" value={code} onChangeText={setCode} placeholder="000000" keyboardType="numeric" autoCapitalize="none" />
            <Input label="Nueva contraseña" value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" secureTextEntry autoCapitalize="none" />
          </View>
        ) : null}
        {step === 'request' ? (
          <PrimaryButton title="Enviar código" onPress={() => void requestCode()} loading={busy} disabled={!email.trim()} />
        ) : (
          <PrimaryButton
            title="Actualizar contraseña"
            onPress={() => void resetPassword()}
            loading={busy}
            disabled={code.trim().length !== 6 || password.length < 6}
          />
        )}
      </View>
    </AuthShell>
  );
}
