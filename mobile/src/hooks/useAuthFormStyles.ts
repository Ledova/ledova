import { useThemedStyles } from '../contexts';

export function useAuthFormStyles({ gap = false, errorMargin = true }: { gap?: boolean; errorMargin?: boolean } = {}) {
  return useThemedStyles((theme) => ({
    formContainer: {
      ...(gap ? { gap: theme.spacing.lg } : {}),
      backgroundColor: theme.colors.surface.raised,
      borderRadius: theme.borderRadius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      padding: theme.spacing.md,
    },
    errorContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.error.default + '1A',
      borderWidth: 1,
      borderColor: theme.colors.form.borderError,
      borderRadius: theme.borderRadius.md,
      padding: theme.spacing.md,
      ...(errorMargin ? { marginBottom: theme.spacing.lg } : {}),
    },
    errorText: {
      color: theme.colors.form.error,
      fontSize: theme.fontSize.sm,
      marginLeft: theme.spacing.sm,
      flex: 1,
    },
    fieldContainer: {
      marginBottom: theme.spacing.lg,
    },
  }));
}
