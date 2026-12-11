import { Text, View } from 'react-native';
import { useThemedStyles } from '../../contexts';

export function AuthDivider() {
  const styles = useThemedStyles((theme) => ({
    divider: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      marginVertical: theme.spacing.lg,
    },
    line: {
      flex: 1,
      height: 1,
      backgroundColor: theme.colors.border.default,
    },
    text: {
      marginHorizontal: theme.spacing.md,
      fontFamily: theme.fontFamily.medium,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.text.subtle,
    },
  }));
  return (
    <View style={styles.divider}>
      <View style={styles.line} />
      <Text style={styles.text}>or</Text>
      <View style={styles.line} />
    </View>
  );
}
