import { failureSentence } from '@ledova/shared';
import { useSettings } from './useSettings';
import { Modal } from '@components/Modal';
import { PageAction } from '@components/Page';
import { Section } from '@components/Ledger';
import { SettingRow, PasswordInput } from './SettingsFields';

export function AccountData() {
  const { modal, setModal, deleteMutation, exportMutation, closurePassword, setClosurePassword } = useSettings();
  const closeDeletion = () => {
    setModal(null);
    setClosurePassword('');
    deleteMutation.reset();
  };
  return (
    <>
      <Section title="Your data">
        <div className="divide-y divide-border-subtle">
          <SettingRow
            label="Export data"
            detail="Download your account summary. Company records are separate."
            action={
              <PageAction
                label="Export"
                context="account data"
                onClick={() => {
                  exportMutation.reset();
                  setModal('export');
                }}
              />
            }
          />
          <SettingRow
            label="Delete account"
            detail="Erases your account and personal details. Share and award records are kept."
            action={
              <PageAction
                destructive
                label="Delete"
                context="account"
                onClick={() => {
                  deleteMutation.reset();
                  setClosurePassword('');
                  setModal('delete');
                }}
              />
            }
          />
        </div>
      </Section>
      <Modal
        isOpen={modal === 'export'}
        onClose={() => setModal(null)}
        title="Export data"
        confirmLabel="Export"
        onConfirm={() => exportMutation.mutate()}
        busy={exportMutation.isPending}
        busyLabel="Exporting…"
      >
        <p className="text-sm text-text-muted">
          Download your account summary as a JSON file. It does not include every record companies hold about you.
        </p>
        {exportMutation.isError && (
          <p role="alert" className="mt-3 text-sm text-error-light">
            {failureSentence(exportMutation.error, 'Your data could not be exported. Try again.')}
          </p>
        )}
      </Modal>
      <Modal
        isOpen={modal === 'delete'}
        onClose={closeDeletion}
        title="Delete account"
        confirmLabel="Delete"
        destructive
        confirmDisabled={!closurePassword || deleteMutation.isPending}
        onConfirm={() => {
          if (closurePassword && !deleteMutation.isPending) deleteMutation.mutate();
        }}
        busy={deleteMutation.isPending}
        busyLabel="Deleting…"
      >
        <p className="mb-3 text-sm font-medium">This action cannot be undone.</p>
        <p className="mb-3 text-sm text-text-muted">
          Erased now: your sign-in email, password, name, address, preferences and notifications.
        </p>
        <p className="mb-3 text-sm text-text-muted">
          Kept: records companies hold about your shares and awards, including your name, address and email address in
          them, the documents behind them, and which Terms you accepted. Questions? Email hello@ledova.io.
        </p>
        <PasswordInput
          id="closure-password"
          label="Current password"
          error={null}
          value={closurePassword}
          onChange={setClosurePassword}
          autoComplete="current-password"
          disabled={deleteMutation.isPending}
        />
        {deleteMutation.isError && (
          <p role="alert" className="mt-3 text-sm text-error-light">
            {failureSentence(
              deleteMutation.error,
              'Your account could not be deleted. Try again or contact the deployment operator.',
            )}
          </p>
        )}
      </Modal>
    </>
  );
}
