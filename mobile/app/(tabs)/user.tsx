import { useEffect, useState } from 'react';
import { Redirect, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { LogOut, UserRoundPen } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Card, Input, LoadingState, Notice, PageHeader, PrimaryButton, SectionTitle } from '@/components/Ui';
import { useAuth } from '@/lib/auth';

export default function UserScreen() {
  const { user, loading, logout, updateProfile, uploadAvatar } = useAuth();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.name]);

  const saveName = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await updateProfile(name.trim());
      setMessage('Nombre actualizado');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo actualizar el nombre');
    } finally {
      setBusy(false);
    }
  };

  const pickAvatar = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Permiso a la galería denegado.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      await uploadAvatar({
        uri: asset.uri,
        name: asset.fileName ?? `avatar-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      });
      setMessage('Avatar actualizado');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo actualizar el avatar');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
      router.replace('/login');
    } catch {
      router.replace('/login');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Cargando perfil..." />;
  if (!user) return <Redirect href="/login" />;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 96 }}>
        <PageHeader title="Usuario" subtitle="Tu perfil y preferencias." />
        {error ? <Notice message={error} error /> : null}
        {message ? <Notice message={message} /> : null}

        <Card className="items-center gap-4">
          <Pressable onPress={() => void pickAvatar()} disabled={busy} accessibilityLabel="Cambiar avatar">
            <Avatar userId={user.id} name={user.name} size={104} hasAvatar={Boolean(user.avatarUrl)} borderColor="#38BDF8" />
            <Text className="mt-2 text-center text-xs text-accent">Cambiar avatar</Text>
          </Pressable>
          <View className="w-full gap-3">
            <Input label="Nombre" value={name} onChangeText={setName} placeholder="Tu nombre" />
            <Input label="Correo" value={user.email} onChangeText={() => undefined} editable={false} autoCapitalize="none" />
            <PrimaryButton title="Guardar nombre" onPress={() => void saveName()} loading={busy} icon={<UserRoundPen size={15} color="#0F141E" />} />
          </View>
        </Card>

        <View className="mt-4">
          <SectionTitle>Sesión</SectionTitle>
          <PrimaryButton title="Cerrar sesión" variant="danger" onPress={() => void signOut()} disabled={busy} icon={<LogOut size={15} color="#FCA5A5" />} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
