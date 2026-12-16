import * as React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { ArrowRight, Search, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

type SearchFieldProps = Omit<React.ComponentProps<typeof TextInput>, 'onSubmitEditing'> & {
  value: string;
  onChangeText: (value: string) => void;
  /** Dipanggil saat tombol panah ditekan atau Enter/Search di keyboard. */
  onSubmit?: () => void;
  /** Tombol panah aktif hanya jika true. */
  canSubmit?: boolean;
  /** Ikon di kiri (default: Search). */
  leftIcon?: LucideIcon;
  /** Teks kecil di kanan, mis. "m³" atau "7/11". */
  hint?: string;
  submitLabel?: string;
  containerClassName?: string;
};

function SearchField({
  value,
  onChangeText,
  onSubmit,
  canSubmit = true,
  leftIcon = Search,
  hint,
  submitLabel = 'Cari',
  containerClassName,
  className,
  ...props
}: SearchFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const enabled = canSubmit && value.length > 0;

  return (
    <View
      className={cn(
        'h-12 flex-row items-center rounded-2xl border bg-background pl-3.5 pr-1.5',
        focused ? 'border-primary' : 'border-input',
        containerClassName
      )}>
      <Icon as={leftIcon} size={18} className="text-muted-foreground" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        onSubmitEditing={() => enabled && onSubmit?.()}
        className={cn(
          'text-foreground ml-2.5 h-full min-w-0 flex-1 p-0 text-sm placeholder:text-muted-foreground/50',
          className
        )}
        {...props}
      />
      {hint ? (
        <Text className="text-muted-foreground mr-1.5 font-mono text-[11px]">{hint}</Text>
      ) : null}
      {value.length > 0 ? (
        <Pressable
          accessibilityLabel="Hapus"
          hitSlop={8}
          onPress={() => onChangeText('')}
          className="mr-1.5 h-6 w-6 items-center justify-center rounded-full bg-muted">
          <Icon as={X} size={12} className="text-muted-foreground" />
        </Pressable>
      ) : null}
      {onSubmit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          disabled={!enabled}
          onPress={onSubmit}
          className={cn(
            'h-9 w-9 items-center justify-center rounded-xl active:opacity-80',
            enabled ? 'bg-primary' : 'bg-muted'
          )}>
          <Icon
            as={ArrowRight}
            size={18}
            className={enabled ? 'text-primary-foreground' : 'text-muted-foreground'}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

export { SearchField };
