import { useEffect, useState } from 'react';
import { View, Text, Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthFormLayout } from '../../../components/auth/AuthFormLayout';
import { StackActions, useIsFocused, useNavigation, NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { formatVerificationToken, FIELD_LIMITS, useAuth, useEmailVerification } from '@ledova/shared';
import { storeTokens } from '../../../services/tokenStorage';
import { EnvelopeIcon, CheckCircleIcon, KeyIcon, LockIcon } from 'phosphor-react-native';
import { useAppTheme, useThemedStyles } from '../../../contexts';
import { useAuthFormStyles } from '../../../hooks/useAuthFormStyles';
import { AuthError } from '../../../components/auth/AuthError';
import { ScreenHeader } from '../../../components/header';
import { Field } from '../../../components/Field';
import { AccountRecovery } from '../../../components/AccountRecovery';
import { AuthDivider } from '../../../components/auth/AuthDivider';
import { AuthSubmit } from '../../../components/auth/AuthSubmit';
import { AuthEmailAction, AuthFooter, AuthFooterText, AuthLink } from '../../../components/auth/AuthFooter';

export function EmailConfirmationScreen() {
  const theme = useAppTheme();
  const formStyles = useAuthFormStyles({ gap: true, errorMargin: 'none' });
  const pageStyles = useThemedStyles((theme) => ({
    successContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: `${theme.colors.status.success.icon}20`,
      borderWidth: 1,
      borderColor: `${theme.colors.success.dark}80`,
      borderRadius: theme.borderRadius.md,
      padding: theme.spacing.md,
    },
    successText: {
      color: theme.colors.status.success.icon,
      fontSize: theme.fontSize.sm,
      marginLeft: theme.spacing.sm,
      flex: 1,
    },
  }));
  const styles = { ...formStyles, ...pageStyles };
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const [email, setEmail] = useState('');
  const { refetch: refetchAuth } = useAuth();
  useEffect(() => {
    AsyncStorage.getItem('signup_email').then((storedEmail) => {
      if (storedEmail) {
        setEmail(storedEmail);
      }
    });
  }, []);
  const {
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
  } = useEmailVerification(email, async (response) => {
    if (response.data?.tokens && response.data.tokens.length > 0) {
      const token = response.data.tokens[0];
      if (token.accessToken && token.refreshToken) {
        await storeTokens({ accessToken: token.accessToken, refreshToken: token.refreshToken });
      }
    }
    await refetchAuth();
  });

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
    <AuthFormLayout>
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

        {generalError && <AuthError message={generalError} errorMargin="none" />}

        <Field
          filled
          label="Verification code"
          icon={<KeyIcon size={theme.icon.sizes.md} color={theme.colors.text.subtle} />}
          placeholder="Enter verification code"
          value={verificationCode}
          onChange={(text) => {
            const cleaned = formatVerificationToken(text).slice(0, FIELD_LIMITS.VERIFICATION_CODE);
            setVerificationCode(cleaned);
          }}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          editable={!isLoading}
          error={errors.token?.join(' ')}
        />

        {needsPassword && (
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
        )}

        <AuthSubmit busy={isLoading} busyLabel="Verifying…" onPress={handleConfirm}>
          Verify
        </AuthSubmit>
      </View>

      <AuthDivider />

      <AuthFooter>
        <AuthEmailAction
          prompt="Didn't get a code?"
          label="Resend code"
          disabled={isLoading}
          sending={isResending}
          onPress={() => {
            Keyboard.dismiss();
            void handleResend();
          }}
        />
        <AccountRecovery email={email} disabled={isLoading || isResending} />
        <AuthFooterText>
          Already reset it? <AuthLink onPress={() => !isLoading && navigation.navigate('SignIn')}>Sign in</AuthLink>
        </AuthFooterText>
        <AuthFooterText>
          <AuthLink disabled={isLoading || isResending} onPress={() => navigation.navigate('SignUp')}>
            Go back
          </AuthLink>
        </AuthFooterText>
      </AuthFooter>
    </AuthFormLayout>
  );
}
