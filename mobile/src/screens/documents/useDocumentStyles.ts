import { useThemedStyles } from '../../contexts';
import { ledgerBaseStyles, ruledFormStyle } from '../../hooks/useCompanyStyles';

export function useDocumentStyles() {
  return useThemedStyles((theme) => {
    const text = { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20 };
    return {
      ...ledgerBaseStyles(theme),
      form: ruledFormStyle(theme),
      row: { gap: theme.spacing.xs, paddingVertical: theme.spacing.smd },
      record: { gap: theme.spacing.sm, paddingVertical: theme.spacing.md },
      divided: { borderTopWidth: 1, borderTopColor: theme.colors.border.subtle },
      change: { gap: theme.spacing.xs },
      line: { flexDirection: 'row' as const, gap: theme.spacing.md },
      name: { ...text, flex: 1, fontFamily: theme.fontFamily.medium, color: theme.colors.text.primary },
      shares: {
        ...text,
        maxWidth: '55%' as const,
        fontVariant: ['tabular-nums' as const],
        textAlign: 'right' as const,
        color: theme.colors.text.primary,
      },
    };
  });
}
