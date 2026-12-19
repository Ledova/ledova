import { useMemo, useState, type Ref } from 'react';
import { Keyboard, Pressable, Text, View, type ViewInstance } from 'react-native';
import { CaretDownIcon, CheckIcon } from 'phosphor-react-native';
import { formatShareCount, searchEntries, searchMatches, type SearchChoice } from '@ledova/shared';
import { useAppTheme, useThemedStyles, type ThemeObject } from '../contexts';
import { useCompanyStyles } from '../hooks/useCompanyStyles';
import { Input, useControlFrame } from './Input';

const SHOWN = 50;
const NONE: readonly SearchChoice[] = [];
const OPTIONS = ['option', 'options'] as const;

export function choiceOptionStyles(theme: ThemeObject) {
  const text = { fontFamily: theme.fontFamily.regular };
  return {
    option: {
      flexDirection: 'row' as const,
      alignItems: 'flex-start' as const,
      gap: theme.spacing.sm,
      paddingHorizontal: 12,
      paddingVertical: theme.spacing.sm,
    },
    tick: { marginTop: 2 },
    other: { opacity: 0 },
    text: { flex: 1, minWidth: 0 },
    name: { ...text, fontSize: theme.fontSize.sm, lineHeight: 20, color: theme.colors.text.primary },
    detail: { ...text, fontSize: theme.fontSize.xs, lineHeight: 16, color: theme.colors.text.muted },
  };
}

interface ChoiceOptionContentProps extends Pick<SearchChoice, 'label'> {
  detail: string;
  selected: boolean;
  styles: ReturnType<typeof choiceOptionStyles>;
}

export const ChoiceOptionContent = ({ label, detail, selected, styles }: ChoiceOptionContentProps) => (
  <>
    <View style={[styles.tick, !selected && styles.other]}>
      <CheckIcon size={16} color={styles.name.color} />
    </View>
    <View style={styles.text}>
      <Text style={styles.name}>{label}</Text>
      {!!detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
  </>
);

export function SearchSelect({
  label,
  choices,
  value,
  onChange,
  first = NONE,
  placeholder = 'Type to search',
  noun = OPTIONS,
  disabled = false,
  error,
  errorRef,
}: {
  label: string;
  choices: readonly SearchChoice[];
  value: string;
  onChange: (value: string) => void;
  first?: readonly SearchChoice[];
  placeholder?: string;
  noun?: readonly [string, string];
  disabled?: boolean;
  error?: string | null;
  errorRef?: Ref<ViewInstance>;
}) {
  const theme = useAppTheme();
  const form = useCompanyStyles();
  const frame = useControlFrame();
  const styles = useThemedStyles((theme) => ({
    ...choiceOptionStyles(theme),
    search: { margin: theme.spacing.sm },
    note: {
      paddingHorizontal: 12,
      paddingVertical: theme.spacing.sm,
      fontFamily: theme.fontFamily.regular,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.text.muted,
    },
  }));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchable = useMemo(() => searchEntries(choices), [choices]);
  const matches = searchMatches(searchable, query);
  const found = matches ?? choices;
  const chosen = [...first, ...choices].find((choice) => choice.value === value);
  const listed = [...(matches ? [] : first), ...found.slice(0, SHOWN), ...(matches && !found.length ? first : [])];
  const counted = (count: number) => `${formatShareCount(String(count))} ${count === 1 ? noun[0] : noun[1]}`;
  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
    setQuery('');
  };
  return (
    <View ref={errorRef} style={form.group}>
      <Text style={form.text}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? 'none chosen'}`}
        accessibilityState={{ expanded: open, disabled }}
        accessibilityHint={error ?? undefined}
        disabled={disabled}
        onPress={() => (open ? close() : setOpen(true))}
        style={[frame.frame, open && frame.open, disabled && frame.disabled]}
      >
        <Text numberOfLines={1} style={[frame.text, frame.value, !chosen && frame.placeholder]}>
          {chosen?.label ?? placeholder}
        </Text>
        <CaretDownIcon size={theme.icon.sizes.sm} color={theme.colors.text.primary} />
      </Pressable>
      {open && !disabled && (
        <View style={frame.options}>
          <Input
            accessibilityLabel={`Search ${label.toLowerCase()}`}
            placeholder={placeholder}
            value={query}
            autoCorrect={false}
            onChangeText={setQuery}
            style={styles.search}
          />
          <View accessibilityRole="radiogroup" accessibilityLabel={label}>
            {listed.map((choice) => {
              const selected = choice.value === value;
              const unavailable = !!choice.unavailable;
              const detail = [choice.detail, choice.unavailable].filter(Boolean).join(' · ');
              return (
                <Pressable
                  key={choice.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: unavailable }}
                  accessibilityLabel={detail ? `${choice.label} · ${detail}` : choice.label}
                  disabled={unavailable}
                  onPress={() => {
                    if (!selected) onChange(choice.value);
                    close();
                  }}
                  style={[styles.option, selected && frame.chosen, unavailable && frame.disabled]}
                >
                  <ChoiceOptionContent label={choice.label} detail={detail} selected={selected} styles={styles} />
                </Pressable>
              );
            })}
          </View>
          {!!matches && found.length === 0 && (
            <Text accessibilityLiveRegion="polite" style={styles.note}>
              No {noun[1]} match “{query.trim()}”.
            </Text>
          )}
          {found.length > SHOWN && (
            <Text style={styles.note}>
              Showing the first {SHOWN} of {counted(found.length)}. Type more to narrow the list.
            </Text>
          )}
        </View>
      )}
      {!!error && <Text style={form.error}>{error}</Text>}
    </View>
  );
}
