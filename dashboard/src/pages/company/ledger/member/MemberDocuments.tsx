import { LoadError, Loading, Section, Failure } from '@components/Ledger';
import { Modal } from '@components/Modal';
import { Actions, FormActions, PageAction } from '@components/Page';
import { SearchSelect } from '@components/SearchSelect';
import {
  useMemberDocuments,
  type DocumentHolding,
  type OrderSubmissionOwner,
  type RegisterMemberDocument,
} from '@ledova/shared';
import { BROWSER_FILES } from '@utils/saveFile';
import { DocumentAttachments } from '@pages/company/ledger/shared/DocumentAttachments';
import { useRunningAction } from '@hooks/useRunningAction';
import { useEffect, useId, useRef, useState } from 'react';

export function MemberDocuments(props: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  company: string;
  member: string;
  sourceReady: boolean;
  holdings: DocumentHolding[];
}) {
  return (
    <OwnMemberDocuments
      key={`${props.owner.userUuid}/${props.owner.ownerAccountUuid}/${props.company}/${props.member}`}
      {...props}
    />
  );
}

function OwnMemberDocuments(props: Parameters<typeof MemberDocuments>[0]) {
  const documents = useMemberDocuments({ ...props, files: BROWSER_FILES, newKey: () => crypto.randomUUID() });
  const targetReasonId = useId();
  const { editor, addReason } = documents;
  const { running, track } = useRunningAction();
  const [deleting, setDeleting] = useState<RegisterMemberDocument | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const wasEditing = useRef(false);
  const editing = !!editor;
  useEffect(() => {
    if (editing && !wasEditing.current) {
      wasEditing.current = true;
      form.current?.focus();
    } else if (!editing && wasEditing.current && documents.ready && !documents.busy) {
      wasEditing.current = false;
      add.current?.focus();
    }
  }, [editing, documents.ready, documents.busy]);
  const addButton = documents.appointment && (
    <PageAction
      ref={add}
      label="Add"
      context="documents"
      onClick={documents.open}
      disabled={documents.busy || !!addReason}
      describedBy={addReason ? targetReasonId : undefined}
    />
  );
  return (
    <Section title="Documents">
      {documents.appointments.isError ? (
        <LoadError retry={() => documents.appointments.refetch()} busy={documents.appointments.isFetching}>
          Your company appointments could not be loaded.
        </LoadError>
      ) : !props.sourceReady || !documents.appointments.isSuccess || documents.appointments.isFetching ? (
        <Loading>Loading document access…</Loading>
      ) : !documents.authorised ? (
        <p className="text-sm text-text-muted">Documents are private to current company register appointees.</p>
      ) : documents.query.isError ? (
        <LoadError retry={() => documents.query.refetch()} busy={documents.query.isFetching}>
          Documents could not be loaded.
        </LoadError>
      ) : !documents.ready ? (
        <Loading>Loading documents…</Loading>
      ) : (
        !editor && (
          <>
            {documents.query.data?.length ? (
              <ul className="divide-y divide-border-subtle">
                {documents.query.data.map((document) => (
                  <li
                    key={document.uuid}
                    className="flex min-w-0 flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-text-primary">{document.snapshot.name}</p>
                      <p className="mt-1 break-words text-xs text-text-muted">{documents.describe(document)}</p>
                    </div>
                    <Actions>
                      <PageAction
                        label="Download"
                        context={document.snapshot.name}
                        disabled={documents.busy}
                        busy={running === document.uuid}
                        busyLabel="Downloading…"
                        onClick={() => track(document.uuid, documents.download(document))}
                      />
                      {documents.appointment && (
                        <PageAction
                          destructive
                          label="Delete"
                          context={document.snapshot.name}
                          disabled={documents.busy}
                          onClick={() => setDeleting(document)}
                        />
                      )}
                    </Actions>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 basis-36 text-sm text-text-muted">No supporting documents attached.</p>
                {!addReason && addButton}
              </div>
            )}
            {addButton && (!!documents.query.data?.length || !!addReason) && (
              <FormActions>
                {addButton}
                {addReason && (
                  <p id={targetReasonId} className="order-last basis-full text-right text-sm text-text-muted">
                    {addReason}
                  </p>
                )}
              </FormActions>
            )}
          </>
        )
      )}
      {editor && (
        <form
          ref={form}
          tabIndex={-1}
          aria-label="Add documents"
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void documents.save();
          }}
        >
          <fieldset disabled={documents.busy || documents.held || !documents.ready} className="min-w-0 space-y-4">
            {props.holdings.length > 1 && (
              <SearchSelect
                label="Share class"
                choices={props.holdings.map((holding) => ({
                  value: `${holding.member}/${holding.token}`,
                  label: holding.label,
                }))}
                value={`${editor.member}/${editor.token}`}
                noun={['share class', 'share classes']}
                onChange={documents.chooseHolding}
                disabled={documents.chosen}
              />
            )}
            <DocumentAttachments heading={false} documents={editor.documents} update={documents.update} />
          </fieldset>
          {documents.held && (
            <p className="text-sm text-text-muted">
              Keep these details and recover the original save before changing documents.
            </p>
          )}
          <Failure>{documents.error}</Failure>
          <FormActions>
            <PageAction label="Cancel" disabled={documents.busy || documents.held} onClick={documents.close} />
            <PageAction
              type="submit"
              label={documents.held ? 'Recover original save' : 'Save'}
              context="documents"
              primary
              busy={documents.busy}
              busyLabel="Saving…"
              disabled={!documents.ready}
            />
          </FormActions>
        </form>
      )}
      {!editor && <Failure>{documents.error}</Failure>}
      <Modal
        isOpen={!!deleting}
        onClose={() => {
          if (!documents.busy) setDeleting(null);
        }}
        title="Delete this document?"
        showFooter
        confirmLabel="Delete"
        destructive
        busy={documents.busy}
        busyLabel="Deleting…"
        onConfirm={() => {
          if (deleting)
            void documents.remove(deleting).finally(() => {
              setDeleting(null);
              requestAnimationFrame(() => add.current?.focus());
            });
        }}
      >
        <p className="wrap-anywhere text-sm text-text-primary">
          {deleting?.snapshot.name} is removed for everyone. This can’t be undone.
        </p>
      </Modal>
    </Section>
  );
}
