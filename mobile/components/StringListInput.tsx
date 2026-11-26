import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Chip } from '@/components/Ui';

export default function StringListInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');

  const add = (raw: string) => {
    const items = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (!items.length) return;
    const next = [...value];
    for (const item of items) {
      if (!next.some((current) => current.toLowerCase() === item.toLowerCase())) next.push(item);
    }
    onChange(next);
  };

  return (
    <View className="mb-3">
      <Text className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-muted">{label}</Text>
      <TextInput
        value={draft}
        onChangeText={(text) => {
          if (text.includes(',')) {
            const parts = text.split(',');
            add(parts.slice(0, -1).join(','));
            setDraft(parts[parts.length - 1] ?? '');
          } else {
            setDraft(text);
          }
        }}
        onSubmitEditing={() => {
          add(draft);
          setDraft('');
        }}
        placeholder={placeholder ?? 'Escribe y pulsa coma o Enter'}
        placeholderTextColor="#64748B"
        autoCapitalize="none"
        className="w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-sm text-ink"
      />
      {value.length ? (
        <View className="mt-2 flex-row flex-wrap gap-1.5">
          {value.map((item) => {
            const remove = () => onChange(value.filter((current) => current !== item));
            return <Chip key={item} label={item} onPress={remove} onRemove={remove} />;
          })}
        </View>
      ) : null}
    </View>
  );
}
