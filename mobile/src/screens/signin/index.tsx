import { useCallback, useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { useNavigation, NavigationProp, useFocusEffect } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { AuthFormLayout } from '../../components/auth/AuthFormLayout';
import { useSignIn } from './useSignIn';
import { useAppLock, useAppTheme, useThemedStyles } from '../../contexts';
import { LockIcon, EnvelopeSimpleIcon, WarningCircleIcon, ScanSmileyIcon } from 'phosphor-react-native';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ScreenHeader } from '../../components/header';
import { PasswordToggle } from '../../components/Input';
import { Field } from '../../components/Field';
import { AccountRecovery } from '../../components/AccountRecovery';
import { AuthDivider } from '../../components/auth/AuthDivider';
import { AuthSubmit } from '../../components/auth/AuthSubmit';
import { AuthFooter, AuthFooterText, AuthLink } from '../../components/auth/AuthFooter';

export function SignInScreen() {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    formContainer: {
      gap: theme.spacing.lg,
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
    },
    errorText: {
      color: theme.colors.form.error,
      fontSize: theme.fontSize.sm,
      marginLeft: theme.spacing.sm,
      flex: 1,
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
    <AuthFormLayout allowSignOut={false}>
      <ScreenHeader
        icon={
          <LockIcon size={theme.icon.sizes.md} color={theme.colors.text.muted} weight={theme.icon.weights.regular} />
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
        <AccountRecovery email={form.email} disabled={isLoading || biometricLoading} />
        <AuthFooterText>
          Don&apos;t have an account?{' '}
          <AuthLink disabled={isLoading} onPress={() => navigation.navigate('SignUp')}>
            Get started
          </AuthLink>
        </AuthFooterText>
      </AuthFooter>
    </AuthFormLayout>
  );
}
