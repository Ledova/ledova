import { Text, View } from 'react-native';
import { WarningCircleIcon } from 'phosphor-react-native';
import { useAppTheme } from '../../contexts';
import { useAuthFormStyles, type AuthErrorMargin } from '../../hooks/useAuthFormStyles';

export function AuthError({
  message,
  errorColor = false,
  errorMargin = 'lg',
}: {
  message: string;
  errorColor?: boolean;
  errorMargin?: AuthErrorMargin;
}) {
  const theme = useAppTheme();
  const styles = useAuthFormStyles({ errorMargin });
  return (
    <View style={styles.errorContainer}>
      <WarningCircleIcon
        size={theme.icon.sizes.md}
        color={errorColor ? theme.colors.form.error : theme.colors.status.error.icon}
        weight={theme.icon.weights.regular}
      />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}
