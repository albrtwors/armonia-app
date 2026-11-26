import { useCallback, useRef, useState } from 'react';
import { useAudioStream, requestRecordingPermissionsAsync, type AudioStreamBuffer } from 'expo-audio';
import { AudioLines, Mic, Square } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PitchEngine, { type PitchReading } from '@/components/PitchEngine';
import { Card, Notice, PageHeader, PrimaryButton, SectionTitle } from '@/components/Ui';

const WINDOW_SIZE = 8192;
const MIN_SAMPLES = 4096;

function mergeSamples(current: Float32Array, incoming: Float32Array) {
  const merged = new Float32Array(current.length + incoming.length);
  merged.set(current);
  merged.set(incoming, current.length);
  return merged.length > WINDOW_SIZE ? merged.slice(merged.length - WINDOW_SIZE) : merged;
}

function mono(buffer: Float32Array, channels: number) {
  if (channels <= 1) return buffer;
  const result = new Float32Array(Math.floor(buffer.length / channels));
  for (let i = 0; i < result.length; i += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) sum += buffer[i * channels + channel] ?? 0;
    result[i] = sum / channels;
  }
  return result;
}

export default function HarmonizerScreen() {
  const [samples, setSamples] = useState<Float32Array | null>(null);
  const [sampleRate, setSampleRate] = useState(48000);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [error, setError] = useState('');
  const accumulator = useRef<Float32Array>(new Float32Array(0));

  const handleBuffer = useCallback((buffer: AudioStreamBuffer) => {
    const raw = new Float32Array(buffer.data);
    accumulator.current = mergeSamples(accumulator.current, mono(raw, buffer.channels));
    setSampleRate((current) => (current === buffer.sampleRate ? current : buffer.sampleRate));
    if (accumulator.current.length >= MIN_SAMPLES) {
      setSamples(new Float32Array(accumulator.current));
    }
  }, []);

  const { stream, isStreaming } = useAudioStream({
    sampleRate: 48000,
    channels: 1,
    encoding: 'float32',
    onBuffer: handleBuffer,
  });

  const handleResult = useCallback((result: PitchReading | null) => {
    setReading(result);
  }, []);

  const start = async () => {
    setError('');
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Permiso de micrófono denegado. Actívalo en ajustes para usar el Armonizador.');
        return;
      }
      accumulator.current = new Float32Array(0);
      setSamples(null);
      await stream.start();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar el micrófono');
    }
  };

  const stop = () => {
    stream.stop();
    accumulator.current = new Float32Array(0);
    setSamples(null);
    setReading(null);
  };

  const centsPosition = reading ? Math.max(2, Math.min(98, 50 + (reading.cents / 50) * 50)) : 50;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 96 }}>
        <PageHeader title="Armonizador" subtitle="Detección de altura con muestras PCM del micrófono." />
        {error ? <Notice message={error} error /> : null}
        <Card className="items-center gap-5">
          <View
            className="h-44 w-44 items-center justify-center rounded-full border-4"
            style={{ borderColor: reading ? '#38BDF8' : '#2A354D', backgroundColor: '#131926' }}
          >
            <Text className="font-titleSerif text-5xl text-ink">{reading?.note ?? '—'}</Text>
            <Text className="mt-2 font-mono text-sm text-accent">
              {reading ? `${reading.frequency.toFixed(1)} Hz` : 'Esperando audio'}
            </Text>
          </View>

          <View className="w-full">
            <SectionTitle>Afinación</SectionTitle>
            <View className="h-2 w-full rounded-full bg-line">
              <View className="h-2 w-0.5 bg-ink" style={{ left: '50%' }} />
              <View className="absolute top-[-4px] h-4 w-1 rounded-full bg-accent" style={{ left: `${centsPosition}%` }} />
            </View>
            <View className="mt-2 flex-row justify-between">
              <Text className="font-mono text-xs text-muted">−50 cents</Text>
              <Text className="font-mono text-sm text-accent">{reading ? `${reading.cents > 0 ? '+' : ''}${reading.cents} cents` : '—'}</Text>
              <Text className="font-mono text-xs text-muted">+50 cents</Text>
            </View>
          </View>

          <View className="w-full flex-row justify-between">
            <Text className="text-xs text-muted">Claridad: {reading ? reading.clarity.toFixed(2) : '—'}</Text>
            <Text className="text-xs text-muted">Nivel: {reading ? reading.rms.toFixed(3) : '—'}</Text>
          </View>

          <View className="w-full flex-row gap-2">
            <View className="flex-1">
              <PrimaryButton
                title="Iniciar"
                onPress={() => void start()}
                disabled={isStreaming}
                icon={<Mic size={16} color="#0F141E" />}
              />
            </View>
            <View className="flex-1">
              <PrimaryButton
                title="Detener"
                variant="secondary"
                onPress={stop}
                disabled={!isStreaming}
                icon={<Square size={14} color="#38BDF8" />}
              />
            </View>
          </View>
        </Card>

        <View className="mt-4 flex-row gap-2 rounded-xl border border-line bg-panel p-3">
          <AudioLines size={16} color="#38BDF8" />
          <Text className="flex-1 text-xs text-muted">
            expo-audio expone buffers PCM en tiempo real. El motor consume Float32Array con detección YIN y conversión a nota A4=440.
          </Text>
        </View>
      </ScrollView>
      <PitchEngine samples={samples} sampleRate={sampleRate} active={isStreaming} onResult={handleResult} />
    </SafeAreaView>
  );
}
