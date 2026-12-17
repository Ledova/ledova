import { useRef, useState } from 'react';
import {
  REGISTER_ENTRY_COPY,
  appointmentForRegisterStep,
  hasCurrentRegisterReadAuthority,
  type RegisterEntry,
  type OrderSubmissionOwner,
  useOwnAppointments,
  entryLabel,
  entryWithPeople,
  useRegisterEntries,
  useRegisterEntryDeletion,
} from '@ledova/shared';
import { Failure, LoadError, Outcome } from '@components/Ledger';
import { Modal } from '@components/Modal';
import { PageAction } from '@components/Page';

import { ClassEntries } from './ClassEntries';

export function ClassChanges({
  owner,
  guard,
  token,
  company,
  visible,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  token: string;
  company: string;
  visible: boolean;
}) {
  const appointments = useOwnAppointments(owner, guard);
  const history = useRegisterEntries(owner, token, guard);
  const removal = useRegisterEntryDeletion({ owner, token, guard });
  const [deleting, setDeleting] = useState<RegisterEntry | null>(null);
  const changes = useRef<HTMLDivElement>(null);
  const readable =
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(appointments.data, company);
  const canPrepare = readable && !!appointmentForRegisterStep(appointments.data, company, 'prepare');
  return (
    <>
      <div ref={changes} tabIndex={-1} className="flex flex-col gap-3 focus:outline-none">
        {visible && appointments.isError && (
          <LoadError retry={() => appointments.refetch()} busy={appointments.isFetching}>
            Your appointments could not be loaded.
          </LoadError>
        )}
        <ClassEntries
          history={history}
          readable={readable}
          visible={visible}
          renderAction={(entry) =>
            canPrepare && entry.deletable ? (
              <PageAction
                destructive
                label="Delete"
                context={entryLabel(entry)}
                disabled={removal.busy}
                onClick={() => setDeleting(entry)}
              />
            ) : null
          }
        />
        {visible && <Outcome>{removal.outcome}</Outcome>}
        {visible && <Failure>{removal.error}</Failure>}
      </div>
      <Modal
        isOpen={!!deleting}
        onClose={() => {
          if (!removal.busy) setDeleting(null);
        }}
        title={`Delete this ${deleting ? (REGISTER_ENTRY_COPY.ENTRY_KINDS[deleting.kind] ?? 'entry').toLowerCase() : 'entry'}?`}
        confirmLabel="Delete"
        destructive
        busy={removal.busy}
        busyLabel="Deleting…"
        onConfirm={() => {
          if (deleting)
            void removal.remove(deleting).finally(() => {
              setDeleting(null);
              requestAnimationFrame(() => changes.current?.focus());
            });
        }}
      >
        <p className="break-words text-sm text-text-primary">
          The {deleting ? entryWithPeople(deleting) : 'entry'} is removed for everyone, with the records behind it. This
          can’t be undone.
        </p>
      </Modal>
    </>
  );
}
