import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SongDetail from '@/components/SongDetail';
import { ScreenHeader } from '@/components/Ui';
import { useAuth } from '@/lib/auth';

export default function SongScreen() {
  const { id, versionId, presetId } = useLocalSearchParams<{
    id: string;
    versionId?: string;
    presetId?: string;
  }>();
  const { user } = useAuth();

  if (!user) return <Redirect href="/login" />;
  if (!id) return null;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <ScreenHeader title="Canción" />
        <SongDetail songId={id} initialVersionId={versionId} initialPresetId={presetId} />
      </ScrollView>
    </SafeAreaView>
  );
}
