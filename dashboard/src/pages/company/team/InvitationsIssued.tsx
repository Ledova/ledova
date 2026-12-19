import { useState } from 'react';
import { Section, QueryLoadError, Loading } from '@components/Ledger';
import { PageAction } from '@components/Page';
import { Modal } from '@components/Modal';
import { issuedInvitationDates, scopeFacts, scopeLabels, type CompanyTeamInvitation } from '@ledova/shared';

export function InvitationsIssued({
  invitations,
  canDeleteInvitation,
  removeInvitation,
  withdrawing,
  disabled,
}: {
  invitations: {
    data?: CompanyTeamInvitation[];
    isPending: boolean;
    isError: boolean;
    isFetching: boolean;
    refetch: () => unknown;
  };
  canDeleteInvitation: (target: string) => boolean;
  removeInvitation: (uuid: string) => Promise<void>;
  withdrawing: boolean;
  disabled: boolean;
}) {
  const [withdrawn, setWithdrawn] = useState<string | null>(null);
  return (
    <>
      <Section title="Invitations you issued">
        {invitations.isPending ? (
          <Loading>Loading your invitations…</Loading>
        ) : invitations.isError ? (
          <QueryLoadError query={invitations}>Your invitations could not be loaded.</QueryLoadError>
        ) : (invitations.data ?? []).length === 0 ? (
          <p className="text-sm text-text-muted">No invitations yet.</p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {(invitations.data ?? []).map((item) => (
              <li key={item.uuid} className="flex min-w-0 flex-col gap-1 py-3 text-sm">
                <p className="break-words font-medium text-text-primary">{item.companyName}</p>
                <p className="break-words text-xs text-text-muted">
                  {scopeFacts(item.capabilities, item.delegatableCapabilities)}
                </p>
                <p className="break-words text-xs text-text-muted">{issuedInvitationDates(item)}</p>
                {!item.acceptedAt && canDeleteInvitation(item.company) && (
                  <div className="flex justify-end">
                    <PageAction
                      destructive
                      label="Delete"
                      context={`invitation, ${item.companyName} · ${scopeLabels(item.capabilities)} · ${issuedInvitationDates(item)}`}
                      disabled={disabled}
                      onClick={() => setWithdrawn(item.uuid)}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Modal
        isOpen={!!withdrawn}
        onClose={() => {
          if (!withdrawing) setWithdrawn(null);
        }}
        title="Delete this invitation?"
        confirmLabel="Delete"
        destructive
        busy={withdrawing}
        busyLabel="Deleting…"
        onConfirm={() => {
          if (withdrawn) void removeInvitation(withdrawn).finally(() => setWithdrawn(null));
        }}
      >
        <p className="text-sm text-text-primary">Its code stops working. This can’t be undone.</p>
      </Modal>
    </>
  );
}
