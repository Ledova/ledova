import { Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@ledova/shared';
import { useThemedStyles } from '../../contexts';
import { useSignOut } from '../../hooks/useSignOut';
import { AppearanceButton } from './AppearanceButton';
import { Wordmark } from './Wordmark';

function SignOutAction({ disabled }: { disabled: boolean }) {
  const { signOut, signingOut } = useSignOut();
  const styles = useThemedStyles((theme) => ({
    button: {
      minHeight: 44,
      justifyContent: 'center' as const,
    },
    label: {
      fontFamily: theme.fontFamily.medium,
      fontSize: theme.fontSize.sm,
      color: theme.colors.text.secondary,
    },
  }));
  const unavailable = disabled || signingOut;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: unavailable }}
      disabled={unavailable}
      hitSlop={{ left: 12, right: 12 }}
      style={styles.button}
      onPress={() => void signOut()}
    >
      <Text style={styles.label}>{signingOut ? 'Signing out…' : 'Sign out'}</Text>
    </TouchableOpacity>
  );
}

export function AuthTopBar({
  allowSignOut = true,
  signOutDisabled = false,
}: {
  allowSignOut?: boolean;
  signOutDisabled?: boolean;
}) {
  const { isAuthenticated } = useAuth();
  const styles = useThemedStyles((theme) => ({
    bar: {
      height: 64,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      paddingHorizontal: 20,
    },
    actions: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.md,
    },
  }));

  return (
    <View style={styles.bar}>
      <Wordmark />
      <View style={styles.actions}>
        <AppearanceButton />
        {allowSignOut && isAuthenticated && <SignOutAction disabled={signOutDisabled} />}
      </View>
    </View>
  );
}
