import { Redirect, Tabs } from 'expo-router';
import { AudioLines, BookOpen, Music2 } from 'lucide-react-native';
import { View, type ColorValue } from 'react-native';
import { Avatar } from '@/components/Ui';
import { useAuth } from '@/lib/auth';

function UserTabIcon({ color, size }: { color: ColorValue; size: number }) {
  const { user } = useAuth();
  if (!user) return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: color }} />;
  const borderColor = typeof color === 'string' ? color : '#38BDF8';
  return <Avatar userId={user.id} name={user.name} size={size - 4} hasAvatar={Boolean(user.avatarUrl)} borderColor={borderColor} />;
}

export default function TabsLayout() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Redirect href="/login" />;

  const shortName = user ? user.name.trim().split(/\s+/)[0] || 'Usuario' : 'Usuario';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#38BDF8',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#1A2233',
          borderTopColor: '#2A354D',
          borderTopWidth: 1,
          height: 68,
          paddingBottom: 6,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 10 },
      }}
    >
      <Tabs.Screen
        name="songs"
        options={{
          title: 'Canciones',
          tabBarIcon: ({ color, size }) => <Music2 size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="songbooks"
        options={{
          title: 'Cancioneros',
          tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="harmonizer"
        options={{
          title: 'Armonizador',
          tabBarIcon: ({ color, size }) => <AudioLines size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="user"
        options={{
          title: shortName,
          tabBarLabel: shortName,
          tabBarIcon: ({ color, size }) => <UserTabIcon color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
