import { failureSentence } from '@ledova/shared';
import { Modal } from '@components/Modal';
import { Actions, PageAction } from '@components/Page';
import { Failure } from '@components/Ledger';

export function RecoveryPrompt({
  notice,
  label,
  context,
  disabled,
  onRecover,
}: {
  notice: string;
  label: string;
  context?: string;
  disabled: boolean;
  onRecover: () => void;
}) {
  return (
    <>
      <p className="text-sm text-text-muted">{notice}</p>
      <Actions>
        <PageAction label={label} context={context} disabled={disabled} onClick={onRecover} />
      </Actions>
    </>
  );
}

export function DeleteProposalDialog({
  open,
  noun,
  busy,
  failed,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  noun: string;
  busy: boolean;
  failed: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`Delete ${noun}?`}
      confirmLabel="Delete"
      destructive
      busy={busy}
      busyLabel="Deleting…"
      onConfirm={onConfirm}
    >
      <p className="text-sm text-text-primary">
        This deletes the {noun} and its decisions for everyone. This can’t be undone.
      </p>
      {failed && <Failure>{failureSentence(error, `The ${noun} was not deleted. Try again.`)}</Failure>}
    </Modal>
  );
}
