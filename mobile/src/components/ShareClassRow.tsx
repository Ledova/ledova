import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';
import { shareCount } from '@ledova/shared';
import { useAppTheme, useThemedStyles } from '../contexts';
import { Checkbox } from './Field';

export function ShareClassRow({
  name,
  shares,
  detail,
  holding,
  color,
  accessibilityLabel,
  checked,
  disabled = false,
  onPress,
}: {
  name: string;
  shares: string | null;
  detail: string;
  holding?: string | null;
  color: string;
  accessibilityLabel: string;
  checked?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, paddingVertical: 12, minHeight: 44 },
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
    figures: { flexShrink: 1, alignItems: 'flex-end' as const, gap: 2 },
    count: { textAlign: 'right' as const, fontVariant: ['tabular-nums' as const] },
  }));
  const content = (
    <View style={styles.content}>
      <View style={styles.text}>
        <Text style={styles.label}>{name}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <View style={styles.figures}>
        <Text style={[styles.label, styles.count]}>{shares === null ? 'Not recorded' : shareCount(shares)}</Text>
        {holding && <Text style={[styles.detail, styles.count]}>{holding}</Text>}
      </View>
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
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      {content}
      <CaretRightIcon size={16} color={theme.colors.text.muted} />
    </Pressable>
  );
}
