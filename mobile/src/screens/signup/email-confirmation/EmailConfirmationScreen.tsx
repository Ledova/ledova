import { useEffect } from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground } from '../../../components/GradientBackground';
import { StackActions, useIsFocused, useNavigation, NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { useEmailConfirmation } from './useEmailConfirmation';
import { formatVerificationToken, EMAIL_CONFIRMATION_VALIDATION, FIELD_LIMITS, useAuth } from '@ledova/shared';
import { EnvelopeIcon, CheckCircleIcon, KeyIcon, LockIcon, WarningCircleIcon } from 'phosphor-react-native';
import { layout } from '../../../styles';
import { useAppTheme, useThemedStyles } from '../../../contexts';
import { AuthTopBar, ScreenHeader } from '../../../components/header';
import { Field } from '../../../components/Field';
import { AccountRecovery } from '../../../components/AccountRecovery';
import { AuthDivider } from '../../../components/auth/AuthDivider';
import { AuthSubmit } from '../../../components/auth/AuthSubmit';
import { AuthFooter, AuthFooterText, AuthLink } from '../../../components/auth/AuthFooter';

export function EmailConfirmationScreen() {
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
    successContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: `${theme.colors.status.success.icon}20`,
      borderWidth: 1,
      borderColor: `${theme.colors.success.dark}80`,
      borderRadius: theme.borderRadius.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.lg,
    },
    successText: {
      color: theme.colors.status.success.icon,
      fontSize: theme.fontSize.sm,
      marginLeft: theme.spacing.sm,
      flex: 1,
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
  }));
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();

  const {
    email,
    verificationCode,
    password,
    needsPassword,
    errors,
    generalError,
    successMessage,
    isLoading,
    isResending,
    setVerificationCode,
    setPassword,
    handleVerify,
    handleResend,
  } = useEmailConfirmation();

  const { isAuthenticated } = useAuth();
  const isFocused = useIsFocused();

  useEffect(() => {
    if (isAuthenticated && isFocused) navigation.dispatch(StackActions.replace('AccountType'));
  }, [isAuthenticated, isFocused, navigation]);

  const handleConfirm = async () => {
    await handleVerify(() => {
      navigation.navigate('AccountType');
    });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <ScreenHeader
              icon={
                <EnvelopeIcon
                  size={theme.icon.sizes.md}
                  color={theme.colors.text.muted}
                  weight={theme.icon.weights.regular}
                />
              }
              title="Verify your email"
              subtitle={email ? `Code sent to ${email}` : undefined}
            />

            <View style={styles.formContainer}>
              {successMessage && (
                <View style={styles.successContainer}>
                  <CheckCircleIcon
                    size={theme.icon.sizes.md}
                    color={theme.colors.status.success.icon}
                    weight={theme.icon.weights.regular}
                  />
                  <Text style={styles.successText}>{successMessage}</Text>
                </View>
              )}

              {generalError && (
                <View style={styles.errorContainer}>
                  <WarningCircleIcon
                    size={theme.icon.sizes.md}
                    color={theme.colors.status.error.icon}
                    weight={theme.icon.weights.regular}
                  />
                  <Text style={styles.errorText}>{generalError}</Text>
                </View>
              )}

              <View style={styles.fieldContainer}>
                <Field
                  filled
                  label="Verification code"
                  icon={<KeyIcon size={theme.icon.sizes.md} color={theme.colors.text.subtle} />}
                  placeholder="Enter verification code"
                  value={verificationCode}
                  onChange={(text) => {
                    const cleaned = formatVerificationToken(text).slice(0, EMAIL_CONFIRMATION_VALIDATION.TOKEN_LENGTH);
                    setVerificationCode(cleaned);
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus
                  editable={!isLoading}
                  error={errors.token?.join(' ')}
                />
              </View>

              {needsPassword && (
                <View style={styles.fieldContainer}>
                  <Field
                    filled
                    label="Current password"
                    icon={<LockIcon size={theme.icon.sizes.md} color={theme.colors.text.subtle} />}
                    value={password}
                    onChange={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    maxLength={FIELD_LIMITS.PASSWORD}
                    editable={!isLoading}
                    error={errors.password?.join(' ')}
                  />
                </View>
              )}

              <AuthSubmit busy={isLoading} busyLabel="Verifying…" onPress={handleConfirm}>
                Verify
              </AuthSubmit>
            </View>

            <AuthDivider />

            <AuthFooter>
              <AccountRecovery email={email} disabled={isLoading || isResending} />
              <AuthFooterText>
                Already reset it?{' '}
                <AuthLink onPress={() => !isLoading && navigation.navigate('SignIn')}>Sign in</AuthLink>
              </AuthFooterText>
              <AuthFooterText>
                Didn&apos;t receive the code?{' '}
                <AuthLink disabled={isResending || isLoading} onPress={() => void handleResend()}>
                  {isResending ? 'Sending…' : 'Resend'}
                </AuthLink>
              </AuthFooterText>
              <AuthFooterText>
                <AuthLink disabled={isLoading || isResending} onPress={() => navigation.navigate('SignUp')}>
                  Go back
                </AuthLink>
              </AuthFooterText>
            </AuthFooter>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
