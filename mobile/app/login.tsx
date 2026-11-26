import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import AuthShell from '@/components/AuthShell';
import { Input, Notice, PrimaryButton } from '@/components/Ui';
import { useAuth } from '@/lib/auth';

export default function LoginScreen() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace('/(tabs)/songs');
  }, [user]);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await login({ email: email.trim(), password });
      router.replace('/(tabs)/songs');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Bienvenido"
      subtitle="Inicia sesión para continuar con tus canciones."
      footer={
        <View className="gap-2">
          <Pressable onPress={() => router.push('/forgot')}>
            <Text className="text-center text-xs text-muted">¿Olvidaste tu contraseña?</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/register')}>
            <Text className="text-center text-sm text-accent">Crear una cuenta</Text>
          </Pressable>
        </View>
      }
    >
      <View className="gap-3">
        {error ? <Notice message={error} error /> : null}
        <Input label="Correo" value={email} onChangeText={setEmail} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" />
        <Input label="Contraseña" value={password} onChangeText={setPassword} placeholder="••••••" secureTextEntry autoCapitalize="none" />
        <PrimaryButton title="Iniciar sesión" onPress={() => void submit()} loading={busy} disabled={!email.trim() || !password} />
      </View>
    </AuthShell>
  );
}
