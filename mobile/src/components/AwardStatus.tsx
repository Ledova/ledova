import { Text, View } from 'react-native';
import { awardStatus, REGISTER_AWARD_COPY as COPY, type RegisterAwardTotals } from '@ledova/shared';
import { useThemedStyles } from '../contexts';

function useStyles() {
  return useThemedStyles((theme) => ({
    status: { gap: theme.spacing.smd },
    parts: { gap: theme.spacing.xs },
    muted: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20, color: theme.colors.text.muted },
    note: { fontFamily: theme.fontFamily.regular, fontSize: 12, lineHeight: 16, color: theme.colors.text.muted },
    bar: {
      flexDirection: 'row' as const,
      height: 12,
      borderRadius: 6,
      overflow: 'hidden' as const,
      backgroundColor: theme.colors.surface.tertiary,
    },
    part: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      flexWrap: 'wrap' as const,
      columnGap: theme.spacing.md,
    },
    term: { flexShrink: 1, flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing.sm },
    swatch: { width: 10, height: 10, borderRadius: 4 },
    label: {
      flexShrink: 1,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.muted,
    },
    quantity: {
      maxWidth: '100%' as const,
      fontFamily: theme.fontFamily.medium,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.primary,
    },
    unvested: { backgroundColor: theme.colors.text.muted, opacity: 0.35 },
    available: { backgroundColor: theme.colors.brand.mid, opacity: 0.45 },
    issued: { backgroundColor: theme.colors.brand.mid },
    ended: { backgroundColor: theme.colors.text.muted, opacity: 0.7 },
  }));
}

export function AwardStatus({ award, holdingNote = false }: { award: RegisterAwardTotals; holdingNote?: boolean }) {
  const styles = useStyles();
  const status = awardStatus(award);
  if (!status)
    return (
      <Text accessibilityRole="alert" style={styles.muted}>
        Award quantities are unavailable. Refresh the current record.
      </Text>
    );
  return (
    <View style={styles.status}>
      <Text style={styles.muted}>{status.promise}</Text>
      <View accessible accessibilityRole="image" accessibilityLabel={status.description} style={styles.bar}>
        {status.parts.map(({ label, tone, percent }) => (
          <View key={label} style={[styles[tone], { width: `${percent}%` }]} />
        ))}
      </View>
      <View style={styles.parts}>
        {status.parts.map(({ label, tone, count }) => (
          <View key={label} accessible accessibilityLabel={`${label}: ${count}`} style={styles.part}>
            <View style={styles.term}>
              <View style={[styles.swatch, styles[tone]]} />
              <Text style={styles.label}>{label}</Text>
            </View>
            <Text style={styles.quantity}>{count}</Text>
          </View>
        ))}
      </View>
      {holdingNote && award.issuedShares !== '0' && <Text style={styles.note}>{COPY.ISSUED_NOTE}</Text>}
    </View>
  );
}
