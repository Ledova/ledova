import { useRef, useState } from 'react';
import { Alert, Keyboard, Text, type ScrollViewInstance } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  PASSWORD_PROBLEMS,
  PERSONAL_OWNERSHIP,
  changePasswordProblems,
  formatDateTime,
  formatShortDate,
} from '@ledova/shared';
import { Action, Outcome, Rows, Section, SwitchRow, ErrorText } from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { useAppLock } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useUserProfile } from '../../hooks/useUserProfile';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { PasswordField, SettingRow } from './AccountControls';
import { YourAppointments } from './Appointments';
import { useSettings } from './useSettings';

export { AccountData } from './AccountData';

export function AccountSettings() {
  const styles = useCompanyStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const lock = useAppLock();
  const { userProfile } = useUserProfile();
  const settings = useSettings();
  const [changing, setChanging] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const passwordForm = useRef<ScrollViewInstance>(null);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [securityPending, setSecurityPending] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const busy = settings.isChangingPassword;
  const close = () => {
    if (busy) return;
    setChanging(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
  };
  const secure = async (action: () => Promise<unknown>) => {
    if (securityPending) return;
    setSecurityPending(true);
    setSecurityError(null);
    try {
      if ((await action()) === false) setSecurityError('Authentication could not be completed. Try again.');
    } catch {
      setSecurityError('This security setting could not be changed. Try again.');
    } finally {
      setSecurityPending(false);
    }
  };
  const biometricLogin = (enabled: boolean) => {
    if (enabled) void secure(lock.enableBiometricLogin);
    else
      Alert.alert(
        `Disable ${lock.biometricType} sign-in`,
        'You will need your email and password next time you sign in.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Disable', style: 'destructive', onPress: () => void secure(lock.disableBiometricLogin) },
        ],
      );
  };
  const savePassword = async () => {
    if (busy) return;
    Keyboard.dismiss();
    const problem = Object.values(changePasswordProblems(currentPassword, newPassword, confirmPassword)).find(Boolean);
    const failure = problem || (await settings.changeUserPassword(currentPassword, newPassword, confirmPassword));
    if (failure) {
      passwordForm.current?.scrollTo({ y: 0, animated: false });
      setError(failure);
      return;
    }
    setChanged(true);
    close();
  };
  return (
    <>
      <Section title="Security">
        <Rows>
          <SettingRow
            label="Password"
            action={
              <Action
                label="Change"
                accessibilityLabel="Change password"
                onPress={() => {
                  if (busy) return;
                  setError(null);
                  setChanged(false);
                  setChanging(true);
                }}
              />
            }
          />
          <SwitchRow
            label={`${lock.biometricType} sign-in`}
            checked={lock.hasBiometricLogin}
            disabled={!lock.biometricsAvailable || securityPending}
            onChange={biometricLogin}
          />
          <SwitchRow
            label="App lock"
            description={`Ask for ${lock.biometricType} when you come back.`}
            checked={lock.isEnabled}
            disabled={!lock.biometricsAvailable || securityPending}
            onChange={(value) => void secure(() => lock.setEnabled(value))}
          />
        </Rows>
        {!lock.biometricsAvailable && (
          <Text style={styles.muted}>Biometric security is not available on this device.</Text>
        )}
        {securityError && <ErrorText>{securityError}</ErrorText>}
        {changed && <Outcome>Your password was changed.</Outcome>}
      </Section>
      {userProfile && (
        <Section title="Account details">
          <Rows>
            <SettingRow label="Member since" value={formatShortDate(userProfile.dateJoined, 'Not available')} />
            <SettingRow label="Last login" value={formatDateTime(userProfile.lastLogin)} />
          </Rows>
        </Section>
      )}
      <Section title="Invitations">
        <Rows>
          <SettingRow
            label={PERSONAL_OWNERSHIP.invitation}
            detail={<Text style={styles.muted}>Use the link or code from your company’s email.</Text>}
            action={
              <Action
                label="Accept"
                accessibilityLabel="Accept member invitation"
                onPress={() => navigation.navigate('Invitation')}
              />
            }
          />
          <SettingRow
            label="Company officer invitation"
            detail={<Text style={styles.muted}>Use the code the company gave you.</Text>}
            action={
              <Action
                label="Accept"
                accessibilityLabel="Accept company officer invitation"
                onPress={() => navigation.navigate('Team', { accept: true, fromAccount: true })}
              />
            }
          />
        </Rows>
      </Section>
      <YourAppointments />
      <CustomModal
        visible={changing}
        title="Change password"
        scrollRef={passwordForm}
        busy={busy}
        onClose={close}
        actions={
          <Action
            label={settings.isChangingPassword ? 'Saving…' : 'Save'}
            accessibilityLabel={`${settings.isChangingPassword ? 'Saving…' : 'Save'} (password)`}
            primary
            disabled={busy}
            onPress={() => void savePassword()}
          />
        }
      >
        {error && <ErrorText>{error}</ErrorText>}
        {(
          [
            ['Current password', currentPassword, setCurrentPassword, 'current-password'],
            ['New password', newPassword, setNewPassword, 'new-password', PASSWORD_PROBLEMS.LENGTH],
            ['Confirm new password', confirmPassword, setConfirmPassword, 'new-password'],
          ] as const
        ).map(([label, value, onChange, autoComplete, hint]) => (
          <PasswordField
            key={label}
            label={label}
            value={value}
            autoComplete={autoComplete}
            hint={error === hint ? undefined : hint}
            onChange={(text) => {
              if (error) setError(null);
              onChange(text);
            }}
            editable={!busy}
          />
        ))}
      </CustomModal>
    </>
  );
}
