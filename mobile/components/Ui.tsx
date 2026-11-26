import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { ArrowLeft, X } from 'lucide-react-native';
import {
  ActivityIndicator,
  Image,
  Modal as RNModal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { avatarEndpoint, getToken } from '@/lib/api';

const COLORS = {
  bg: '#0F141E',
  panel: '#131926',
  surface: '#1A2233',
  line: '#2A354D',
  ink: '#F1F5F9',
  muted: '#94A3B8',
  accent: '#38BDF8',
};

export function Card({
  children,
  onPress,
  className = '',
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const classes = `rounded-2xl border border-line bg-surface p-4 shadow-glow ${className}`;
  if (onPress) {
    return (
      <Pressable onPress={onPress} className={classes} style={style}>
        {children}
      </Pressable>
    );
  }
  return (
    <View className={classes} style={style}>
      {children}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  icon,
  variant = 'primary',
  className = '',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  className?: string;
}) {
  const variants = {
    primary: 'border-accent/40 bg-accent',
    secondary: 'border-line bg-panel',
    ghost: 'border-transparent bg-transparent',
    danger: 'border-red-500/40 bg-red-500/15',
  };
  const textVariants = {
    primary: 'text-bg',
    secondary: 'text-ink',
    ghost: 'text-muted',
    danger: 'text-red-300',
  };
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`min-h-11 flex-row items-center justify-center gap-2 rounded-xl border px-4 py-2.5 ${variants[variant]} ${className}`}
      style={{ opacity: disabled || loading ? 0.5 : 1 }}
    >
      {loading ? <ActivityIndicator size="small" color={variant === 'primary' ? COLORS.bg : COLORS.accent} /> : null}
      {!loading && icon ? icon : null}
      <Text className={`text-sm font-semibold ${textVariants[variant]}`}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({
  children,
  onPress,
  disabled = false,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      className="h-8 w-8 items-center justify-center rounded-lg border border-line bg-panel"
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      {children}
    </Pressable>
  );
}

export function Input({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  multiline = false,
  numberOfLines = 1,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  editable = true,
  error,
}: {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: 'default' | 'email-address' | 'numeric';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  editable?: boolean;
  error?: string;
}) {
  return (
    <View className="mb-3">
      {label ? <Text className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-muted">{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        editable={editable}
        className={`w-full rounded-xl border bg-panel px-3 py-2.5 text-sm text-ink ${error ? 'border-red-400' : 'border-line'}`}
        style={{ textAlignVertical: multiline ? 'top' : 'center' }}
      />
      {error ? <Text className="mt-1 text-xs text-red-300">{error}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted">{children}</Text>;
}

export function Notice({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <View
      className={`mb-3 rounded-xl border px-3 py-2 ${error ? 'border-red-500/40 bg-red-500/10' : 'border-accent/40 bg-accent/10'}`}
    >
      <Text className={`text-sm ${error ? 'text-red-300' : 'text-accent'}`}>{message}</Text>
    </View>
  );
}

export function LoadingState({ label = 'Cargando...' }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-bg py-12">
      <ActivityIndicator size="large" color={COLORS.accent} />
      <Text className="text-sm text-muted">{label}</Text>
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <View className="items-center rounded-2xl border border-dashed border-line bg-panel px-5 py-10">
      <Text className="font-titleSerif text-2xl text-ink">{title}</Text>
      {message ? <Text className="mt-2 text-center text-sm text-muted">{message}</Text> : null}
    </View>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View className="mb-5 flex-row items-start justify-between gap-3">
      <View className="flex-1">
        <Text className="font-titleSerif text-4xl text-ink">{title}</Text>
        {subtitle ? <Text className="mt-1 text-sm text-muted">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function ScreenHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const router = useRouter();
  return (
    <View className="mb-4 flex-row items-center gap-3">
      <IconButton label="Volver" onPress={() => router.back()}>
        <ArrowLeft size={18} color={COLORS.muted} />
      </IconButton>
      <View className="flex-1">
        <Text className="font-titleSerif text-3xl text-ink">{title}</Text>
        {subtitle ? <Text className="text-xs text-muted">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <RNModal transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/70 px-5">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View className="z-10 max-h-[85%] w-full max-w-md rounded-2xl border border-line bg-surface p-5">
          <View className="mb-4 flex-row items-center justify-between gap-4">
            <Text className="font-titleSerif text-2xl text-ink">{title}</Text>
            <IconButton label="Cerrar" onPress={onClose}>
              <X size={16} color={COLORS.muted} />
            </IconButton>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </RNModal>
  );
}

export function Chip({
  label,
  active = false,
  onPress,
  onRemove,
  mono = false,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  mono?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center gap-1 rounded-full border px-3 py-1.5 ${active ? 'border-accent bg-accent/15' : 'border-line bg-panel'}`}
    >
      <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={label}>
        <Text className={`text-xs ${mono ? 'font-mono' : ''} ${active ? 'text-accent' : 'text-muted'}`}>{label}</Text>
      </Pressable>
      {onRemove ? (
        <Pressable onPress={onRemove} accessibilityLabel={`Quitar ${label}`}>
          <X size={12} color={COLORS.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Avatar({
  userId,
  name,
  size = 38,
  hasAvatar = false,
  borderColor = COLORS.line,
}: {
  userId: string;
  name: string;
  size?: number;
  hasAvatar?: boolean;
  borderColor?: string;
}) {
  const [headers, setHeaders] = useState<Record<string, string> | undefined>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    void getToken().then((token) => {
      if (alive) setHeaders(token ? { Authorization: `Bearer ${token}` } : undefined);
    });
    return () => {
      alive = false;
    };
  }, []);

  const border = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 1,
    borderColor,
  };

  if (hasAvatar && !failed) {
    return (
      <Image
        source={{ uri: avatarEndpoint(userId), headers }}
        style={border}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={border} className="items-center justify-center bg-panel">
      <Text className="font-titleSerif text-accent" style={{ fontSize: Math.max(14, size * 0.42) }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}
