import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <View className="mx-auto w-full max-w-md gap-5 px-6 py-8">
          <View>
            <View className="mb-3 h-1 w-12 rounded-full bg-accent" />
            <Text className="font-titleSerif text-4xl text-ink">{title}</Text>
            <Text className="mt-2 text-sm text-muted">{subtitle}</Text>
          </View>
          {children}
          {footer}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
