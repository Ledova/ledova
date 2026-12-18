import { useThemedStyles, type ThemeObject } from '../contexts/index';

export const useCompanyStyles = () =>
  useThemedStyles((theme) => ({
    group: { gap: theme.spacing.smd },
    filledGroup: { gap: theme.spacing.sm },
    heading: { fontFamily: theme.fontFamily.medium, fontSize: 17, color: theme.colors.text.primary },
    text: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 21, color: theme.colors.text.primary },
    muted: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 21, color: theme.colors.text.muted },
    filledLabel: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 20, color: theme.colors.text.body },
    filledHint: { fontFamily: theme.fontFamily.regular, fontSize: 12, lineHeight: 18, color: theme.colors.text.subtle },
    error: {
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 21,
      color: theme.colors.status.error.text,
    },
  }));

export function ledgerBaseStyles(theme: ThemeObject) {
  const text = { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20 };
  return {
    stack: { gap: theme.spacing.md },
    hidden: { display: 'none' as const },
    row: { gap: theme.spacing.sm, paddingVertical: theme.spacing.md },
    line: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: theme.spacing.md },
    fill: { flex: 1, minWidth: 0 },
    title: { ...text, fontFamily: theme.fontFamily.medium, color: theme.colors.text.primary },
    text: { ...text, color: theme.colors.text.primary },
    muted: { ...text, color: theme.colors.text.muted },
    small: { fontFamily: theme.fontFamily.regular, fontSize: 12, lineHeight: 16, color: theme.colors.text.muted },
    status: {
      ...text,
      flexShrink: 0,
      maxWidth: '45%' as const,
      textAlign: 'right' as const,
      color: theme.colors.text.muted,
    },
  };
}
