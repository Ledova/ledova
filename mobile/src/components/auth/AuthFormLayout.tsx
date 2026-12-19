import type { ComponentProps, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../contexts';
import { DESIGN_TOKENS } from '@ledova/shared';
import { GradientBackground } from '../GradientBackground';
import { AuthTopBar } from '../header';

type AuthFormProps = ComponentProps<typeof AuthTopBar> & {
  children: ReactNode;
  showsVerticalScrollIndicator?: boolean;
};

export function AuthFormLayout({ children, showsVerticalScrollIndicator = false, ...topBar }: AuthFormProps) {
  const styles = useThemedStyles((theme) => ({
    container: { flex: 1 },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: DESIGN_TOKENS.layout.screenBottomPadding,
    },
  }));

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar {...topBar} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={showsVerticalScrollIndicator}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
