import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useThemedStyles } from '../../contexts';

export const useFooterStyles = () =>
  useThemedStyles((theme) => ({
    footer: {
      alignItems: 'center' as const,
      gap: theme.spacing.smd,
    },
    text: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.text.subtle,
      textAlign: 'center' as const,
    },
    link: {
      fontFamily: theme.fontFamily.semibold,
      color: theme.colors.interactive.active,
    },
    recovery: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      columnGap: theme.spacing.xs,
    },
    action: { minHeight: 44, justifyContent: 'center' as const },
    disabled: {
      opacity: 0.5,
    },
  }));

export function AuthFooter({ children }: { children: ReactNode }) {
  const styles = useFooterStyles();
  return <View style={styles.footer}>{children}</View>;
}

export function AuthFooterText({ children }: { children: ReactNode }) {
  const styles = useFooterStyles();
  return <Text style={styles.text}>{children}</Text>;
}

export function AuthLink({
  onPress,
  disabled = false,
  children,
}: {
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const styles = useFooterStyles();
  return (
    <Text
      accessibilityRole="link"
      accessibilityState={{ disabled }}
      style={[styles.link, disabled && styles.disabled]}
      onPress={() => !disabled && onPress()}
    >
      {children}
    </Text>
  );
}
