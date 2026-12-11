import { useCallback, useState } from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, NavigationProp, useFocusEffect } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { GradientBackground } from '../../components/GradientBackground';
import { useSignIn } from './useSignIn';
import { useAppLock, useAppTheme, useThemedStyles } from '../../contexts';
import { LockIcon, EnvelopeSimpleIcon, WarningCircleIcon, ScanSmileyIcon } from 'phosphor-react-native';
import { layout } from '../../styles';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { AuthTopBar, ScreenHeader } from '../../components/header';
import { PasswordToggle } from '../../components/Input';
import { Field } from '../../components/Field';
import { AccountRecovery } from '../../components/AccountRecovery';
import { AuthDivider } from '../../components/auth/AuthDivider';
import { AuthSubmit } from '../../components/auth/AuthSubmit';
import { AuthFooter, AuthFooterText, AuthLink } from '../../components/auth/AuthFooter';

export function SignInScreen() {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    container: {
      flex: 1,
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: layout.screenBottomPadding,
    },
    formContainer: {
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
      marginBottom: theme.spacing.lg,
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
    buttonContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    signInButtonText: {
      color: theme.colors.utility.white,
      fontSize: theme.fontSize.base,
      fontFamily: theme.fontFamily.semibold,
    },
  }));
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const {
    biometricsAvailable,
    hasBiometricLogin,
    biometricType,
    biometricLoginEnabled,
    enableBiometricLogin,
    readBiometricRefreshToken,
    reloadBiometricLogin,
  } = useAppLock();
  const [biometricLoading, setBiometricLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      queryClient.clear();
      reloadBiometricLogin();
    }, [queryClient, reloadBiometricLogin]),
  );

  const {
    form,
    errors,
    generalError,
    isLoading,
    showPassword,
    setFieldValue,
    togglePassword,
    handleSubmit,
    loginWithRefreshToken,
    setGeneralError,
  } = useSignIn();

  const navigateToMainApp = useCallback(() => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainApp' }],
    });
  }, [navigation]);

  const handleSignIn = async () => {
    const hasCredentialsEntered = form.email.trim() || form.password;
    if (showBiometricLogin && !hasCredentialsEntered) {
      await handleBiometricLogin();
      return;
    }

    await handleSubmit(async () => {
      if (biometricsAvailable && !biometricLoginEnabled) {
        Alert.alert(
          `Enable ${biometricType} sign-in?`,
          `Would you like to use ${biometricType} to sign in next time?`,
          [
            {
              text: 'Not now',
              style: 'cancel',
              onPress: navigateToMainApp,
            },
            {
              text: 'Enable',
              onPress: async () => {
                await enableBiometricLogin();
                navigateToMainApp();
              },
            },
          ],
        );
      } else {
        navigateToMainApp();
      }
    });
  };

  const handleBiometricLogin = async () => {
    setBiometricLoading(true);
    try {
      const result = await readBiometricRefreshToken();
      if (result.token) {
        const signedIn = await loginWithRefreshToken(result.token, navigateToMainApp);
        if (!signedIn) {
          await reloadBiometricLogin();
        }
      } else if (result.missing) {
        setGeneralError(`${biometricType} sign in needs to be set up again. Please sign in with your password.`);
      }
    } finally {
      setBiometricLoading(false);
    }
  };

  const showBiometricLogin = biometricsAvailable && hasBiometricLogin;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar allowSignOut={false} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <ScreenHeader
              icon={
                <LockIcon
                  size={theme.icon.sizes.md}
                  color={theme.colors.text.muted}
                  weight={theme.icon.weights.regular}
                />
              }
              title="Welcome back"
            />

            <View style={styles.formContainer}>
              {generalError && (
                <View style={styles.errorContainer}>
                  <WarningCircleIcon
                    size={theme.icon.sizes.md}
                    color={theme.colors.form.error}
                    weight={theme.icon.weights.regular}
                  />
                  <Text style={styles.errorText}>{generalError}</Text>
                </View>
              )}

              <View style={styles.fieldContainer}>
                <Field
                  filled
                  label="Email"
                  icon={<EnvelopeSimpleIcon size={theme.icon.sizes.md} color={theme.colors.text.subtle} />}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(text) => setFieldValue('email', text)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                  error={generalError ? null : errors.email?.join(' ')}
                />
              </View>

              <View style={styles.fieldContainer}>
                <Field
                  filled
                  label="Password"
                  icon={<LockIcon size={theme.icon.sizes.md} color={theme.colors.text.subtle} />}
                  trailing={<PasswordToggle shown={showPassword} disabled={isLoading} onPress={togglePassword} />}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(text) => setFieldValue('password', text)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={!isLoading}
                  error={generalError ? null : errors.password?.join(' ')}
                />
              </View>

              <AuthSubmit
                accessibilityLabel="Sign in"
                busy={isLoading || biometricLoading}
                busyLabel="Signing in…"
                onPress={handleSignIn}
              >
                {showBiometricLogin ? (
                  <View style={styles.buttonContent}>
                    <ScanSmileyIcon size={22} color={theme.colors.utility.white} weight="regular" />
                    <Text style={styles.signInButtonText}>Sign in</Text>
                  </View>
                ) : (
                  'Sign in'
                )}
              </AuthSubmit>
            </View>

            <AuthDivider />

            <AuthFooter>
              <AuthFooterText>
                Don&apos;t have an account?{' '}
                <AuthLink disabled={isLoading} onPress={() => navigation.navigate('SignUp')}>
                  Get started
                </AuthLink>
              </AuthFooterText>
              <AccountRecovery email={form.email} disabled={isLoading || biometricLoading} />
            </AuthFooter>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
