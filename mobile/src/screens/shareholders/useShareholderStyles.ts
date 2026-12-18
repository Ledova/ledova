import { useThemedStyles } from '../../contexts';
import { ledgerBaseStyles } from '../../hooks/useCompanyStyles';

export function useShareholderStyles() {
  return useThemedStyles((theme) => {
    const text = { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20 };
    return {
      ...ledgerBaseStyles(theme),
      form: { gap: theme.spacing.md },
      holding: { gap: theme.spacing.sm },
      detail: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing.md },
      lines: { flex: 1, minWidth: 0, gap: theme.spacing.xs },
      group: {
        gap: theme.spacing.smd,
        paddingTop: theme.spacing.md,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border.subtle,
      },
      reason: { ...text, width: '100%' as const, textAlign: 'right' as const, color: theme.colors.text.muted },
      heading: { fontFamily: theme.fontFamily.medium, fontSize: 16, lineHeight: 24, color: theme.colors.text.primary },
      name: { fontFamily: theme.fontFamily.regular, fontSize: 16, lineHeight: 24, color: theme.colors.text.primary },
      figure: { ...text, flexShrink: 0, textAlign: 'right' as const, color: theme.colors.text.primary },
    };
  });
}
