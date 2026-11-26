import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import AuthShell from '@/components/AuthShell';
import { Input, Notice, PrimaryButton } from '@/components/Ui';
import { useAuth } from '@/lib/auth';

export default function RegisterScreen() {
  const { user, register } = useAuth();
  const [name, setName] = useState('');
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
      await register({ name: name.trim(), email: email.trim(), password });
      router.replace('/(tabs)/songs');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear la cuenta');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Crear cuenta"
      subtitle="Guarda tus canciones y acordes en un solo lugar."
      footer={
        <Pressable onPress={() => router.push('/login')}>
          <Text className="text-center text-sm text-accent">Ya tengo cuenta</Text>
        </Pressable>
      }
    >
      <View className="gap-3">
        {error ? <Notice message={error} error /> : null}
        <Input label="Nombre" value={name} onChangeText={setName} placeholder="Tu nombre" />
        <Input label="Correo" value={email} onChangeText={setEmail} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" />
        <Input label="Contraseña" value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" secureTextEntry autoCapitalize="none" />
        <PrimaryButton title="Registrarme" onPress={() => void submit()} loading={busy} disabled={!name.trim() || !email.trim() || password.length < 6} />
      </View>
    </AuthShell>
  );
}
