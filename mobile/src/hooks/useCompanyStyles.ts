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
    link: { color: theme.colors.brand.light, textDecorationLine: 'underline' as const },
  }));

const ruleSpacing = (theme: ThemeObject) => ({
  paddingTop: theme.spacing.md,
  borderTopWidth: 1,
  borderTopColor: theme.colors.border.subtle,
});

export const ruledFormStyle = (theme: ThemeObject) => ({ gap: theme.spacing.md, ...ruleSpacing(theme) });

export function useFormStyles() {
  return useThemedStyles((theme) => {
    const ruled = ruleSpacing(theme);
    return {
      form: { gap: theme.spacing.md },
      group: { gap: theme.spacing.sm },
      legend: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 20, color: theme.colors.text.primary },
      value: {
        padding: theme.spacing.smd,
        borderWidth: 1,
        borderColor: theme.colors.border.default,
        borderRadius: theme.borderRadius.md,
        backgroundColor: theme.colors.surface.raised,
      },
      code: { fontFamily: theme.fontFamily.mono, fontSize: 16, lineHeight: 22, color: theme.colors.text.primary },
      ruled: { ...ruled, gap: theme.spacing.md },
      fields: { gap: theme.spacing.md },
    };
  });
}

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
    link: { color: theme.colors.brand.light, textDecorationLine: 'underline' as const },
    status: {
      ...text,
      flexShrink: 0,
      maxWidth: '45%' as const,
      textAlign: 'right' as const,
      color: theme.colors.text.muted,
    },
  };
}
