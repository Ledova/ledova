import { useState } from 'react';
import { Alert } from 'react-native';
import { apiErrorSentence, requestPasswordReset, useApiClient } from '@ledova/shared';
import { AuthFooterText, AuthLink } from './auth/AuthFooter';

export function AccountRecovery({ email, disabled }: { email: string; disabled: boolean }) {
  const apiClient = useApiClient();
  const [sending, setSending] = useState(false);

  async function recover() {
    if (!email.trim()) {
      Alert.alert('Enter your email', 'Enter your account email above, then choose Reset it.');
      return;
    }
    setSending(true);
    try {
      await requestPasswordReset(apiClient, { email: email.trim() });
      Alert.alert(
        'Check your email',
        'If an eligible account exists, a recovery link will be emailed. Open it to set a new password, then return here to sign in. This also works for unfinished signup.',
      );
    } catch (error) {
      Alert.alert('Recovery unavailable', apiErrorSentence(error, 'We could not request a recovery link. Try again.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthFooterText>
      Forgot your password?{' '}
      <AuthLink disabled={disabled || sending} onPress={() => void recover()}>
        {sending ? 'Sending…' : 'Reset it'}
      </AuthLink>
    </AuthFooterText>
  );
}
