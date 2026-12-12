import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';
import { shareCount } from '@ledova/shared';
import { useAppTheme, useThemedStyles } from '../contexts';
import { Checkbox } from './Field';

export function ShareClassRow({
  name,
  shares,
  detail,
  color,
  accessibilityLabel,
  checked,
  selected,
  disabled = false,
  onPress,
}: {
  name: string;
  shares: string | null;
  detail: string;
  color: string;
  accessibilityLabel: string;
  checked?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, paddingVertical: 12, minHeight: 44 },
    selected: { backgroundColor: theme.colors.surface.tertiary, borderRadius: theme.borderRadius.md },
    dot: { width: 8, height: 8, borderRadius: 4 },
    content: {
      flex: 1,
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      alignItems: 'center' as const,
      columnGap: 8,
      rowGap: 4,
    },
    text: { flexBasis: 140, flexGrow: 1, flexShrink: 1, gap: 2 },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: theme.colors.text.primary },
    detail: { fontFamily: theme.fontFamily.regular, fontSize: 13, lineHeight: 18, color: theme.colors.text.muted },
    count: { flexShrink: 1, fontVariant: ['tabular-nums' as const] },
  }));
  const content = (
    <View style={styles.content}>
      <View style={styles.text}>
        <Text style={styles.label}>{name}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <Text style={[styles.label, styles.count]}>{shares === null ? 'Not recorded' : shareCount(shares)}</Text>
    </View>
  );
  if (checked !== undefined)
    return (
      <Checkbox
        label={accessibilityLabel}
        checked={checked}
        disabled={disabled}
        error={null}
        onChange={onPress}
        hitSlop={0}
      >
        {content}
      </Checkbox>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, selected && styles.selected]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      {content}
      <CaretRightIcon size={16} color={theme.colors.text.muted} />
    </Pressable>
  );
}
