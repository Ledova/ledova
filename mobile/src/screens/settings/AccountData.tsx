import { useState } from 'react';
import { Text } from 'react-native';
import { Action, Rows, Section, ErrorText } from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { PasswordField, SettingRow } from './AccountControls';
import { useSettings } from './useSettings';

export function AccountData() {
  const styles = useCompanyStyles();
  const settings = useSettings();
  const [modal, setModal] = useState<'export' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const busy = settings.isExporting || settings.isDeleting;
  const open = (kind: typeof modal) => {
    if (!busy) {
      setError(null);
      setCurrentPassword('');
      setModal(kind);
    }
  };
  const close = () => {
    if (busy) return;
    setModal(null);
    setError(null);
    setCurrentPassword('');
  };
  const exportData = async () => {
    if (busy) return;
    setError(null);
    const failure = await settings.exportData();
    if (failure) setError(failure);
    else setModal(null);
  };
  const deleteAccount = async () => {
    if (busy || !currentPassword) return;
    setError(null);
    const failure = await settings.deleteUserAccount(currentPassword);
    if (failure) setError(failure);
    else {
      setCurrentPassword('');
      setModal(null);
    }
  };
  return (
    <>
      <Section title="Your data">
        <Rows>
          <SettingRow
            label="Export data"
            detail={<Text style={styles.muted}>Save or share your account summary. Company records are separate.</Text>}
            action={<Action label="Export" accessibilityLabel="Export data" onPress={() => open('export')} />}
          />
          <SettingRow
            label="Delete account"
            detail={
              <Text style={styles.muted}>
                Deactivates your account and removes personal details. Some records are retained.
              </Text>
            }
            action={
              <Action destructive label="Delete" accessibilityLabel="Delete account" onPress={() => open('delete')} />
            }
          />
        </Rows>
      </Section>
      <CustomModal
        visible={modal === 'export'}
        title="Export data"
        busy={busy}
        onClose={close}
        actions={
          <Action
            label={settings.isExporting ? 'Exporting…' : 'Export'}
            primary
            disabled={busy}
            onPress={() => void exportData()}
          />
        }
      >
        <Text style={styles.text}>
          Save or share your account summary as a private JSON file. It does not include every record companies hold
          about you. The share sheet opens when the export is ready.
        </Text>
        {error && <ErrorText>{error}</ErrorText>}
      </CustomModal>
      <CustomModal
        visible={modal === 'delete'}
        title="Delete account"
        busy={busy}
        onClose={close}
        actions={
          <Action
            label={settings.isDeleting ? 'Deleting…' : 'Delete'}
            destructive
            disabled={busy || !currentPassword}
            onPress={() => void deleteAccount()}
          />
        }
      >
        <Text style={styles.text}>This action cannot be undone.</Text>
        <Text style={styles.text}>
          This ends sign-in and removes your personal profile answers, preferences, device tokens and inbox
          notifications. Company records and documents and session-security records remain. Contact hello@ledova.io for
          other privacy requests.
        </Text>
        <PasswordField
          label="Current password"
          value={currentPassword}
          onChange={setCurrentPassword}
          editable={!busy}
          autoComplete="current-password"
          maxLength={255}
        />
        {error && <ErrorText>{error}</ErrorText>}
      </CustomModal>
    </>
  );
}
