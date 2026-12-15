import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { apiErrorSentence, requestPasswordReset, useApiClient } from '@ledova/shared';
import { useFooterStyles } from './auth/AuthFooter';

export function AccountRecovery({ email, disabled }: { email: string; disabled: boolean }) {
  const styles = useFooterStyles();
  const apiClient = useApiClient();
  const [sending, setSending] = useState(false);
  const inactive = disabled || sending;

  async function recover() {
    if (inactive) return;
    if (!email.trim()) {
      Alert.alert('Enter your email', 'Enter your account email above, then choose Send reset link.');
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
    <View style={styles.recovery}>
      <Text style={styles.text}>Can&apos;t sign in?</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy: sending }}
        disabled={inactive}
        onPress={recover}
        onAccessibilityTap={recover}
        style={styles.action}
      >
        <Text style={[styles.text, styles.link, inactive && styles.disabled]}>
          {sending ? 'Sending…' : 'Send reset link'}
        </Text>
      </Pressable>
    </View>
  );
}
