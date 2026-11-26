import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingState } from '@/components/Ui';
import { AuthProvider, useAuth } from '@/lib/auth';

function RootNavigator() {
  const { loading } = useAuth();

  if (loading) return <LoadingState label="Iniciando..." />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0F141E' },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="forgot" />
      <Stack.Screen name="songs/new" />
      <Stack.Screen name="songs/[id]" />
      <Stack.Screen name="songs/[id]/edit" />
      <Stack.Screen name="songbooks/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
        <StatusBar style="light" />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
