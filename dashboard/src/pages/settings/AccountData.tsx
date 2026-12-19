import { failureSentence } from '@ledova/shared';
import { useSettings } from './useSettings';
import { Modal } from '@components/Modal';
import { PageAction } from '@components/Page';
import { Section } from '@components/Ledger';
import { SettingRow, PasswordInput } from './AccountSettings';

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
            detail="Ends sign-in and erases unnecessary personal details. Company records remain separate."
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
          This ends sign-in and erases unnecessary account details. Company records, required security receipts and
          specific legal holds remain separate. Contact hello@ledova.io for privacy questions.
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
