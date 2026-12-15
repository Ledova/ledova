import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useThemedStyles } from '../../contexts';

const useFooterStyles = () =>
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
    prompt: {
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

export function AuthEmailAction({
  prompt,
  label,
  disabled,
  sending,
  onPress,
}: {
  prompt: string;
  label: string;
  disabled: boolean;
  sending: boolean;
  onPress: () => void;
}) {
  const styles = useFooterStyles();
  const inactive = disabled || sending;
  const send = () => {
    if (!inactive) onPress();
  };
  return (
    <View style={styles.prompt}>
      <Text style={styles.text}>{prompt}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy: sending }}
        disabled={inactive}
        onPress={send}
        onAccessibilityTap={send}
        style={styles.action}
      >
        <Text style={[styles.text, styles.link, inactive && styles.disabled]}>{sending ? 'Sending…' : label}</Text>
      </Pressable>
    </View>
  );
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
