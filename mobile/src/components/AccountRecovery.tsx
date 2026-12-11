import { useState } from 'react';
import { Alert, Text, type StyleProp, type TextStyle } from 'react-native';
import { apiErrorSentence, requestPasswordReset, useApiClient } from '@ledova/shared';

export function AccountRecovery({
  email,
  disabled,
  textStyle,
  linkStyle,
}: {
  email: string;
  disabled: boolean;
  textStyle: StyleProp<TextStyle>;
  linkStyle: StyleProp<TextStyle>;
}) {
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
    <Text style={textStyle}>
      Forgot your password?{' '}
      <Text accessibilityRole="link" style={linkStyle} onPress={() => !disabled && !sending && void recover()}>
        {sending ? 'Sending…' : 'Reset it'}
      </Text>
    </Text>
  );
}
