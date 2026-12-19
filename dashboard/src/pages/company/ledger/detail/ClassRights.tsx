import { useEffect, useRef, type Ref, type RefObject } from 'react';
import { rightsDetailsRecorded, type useClassRights } from '@ledova/shared';
import { Failure, LoadError, Loading, Outcome, Section, ShowMore } from '@components/Ledger';
import { LoadMore } from '@components/List';
import { FormActions, PageAction } from '@components/Page';
import { RightsEditor } from './ClassRightsEditor';
import { RightsSummary } from './ClassRightsSummary';

export function ClassRightsEditAction({
  ref,
  rights,
  blocked = false,
}: {
  ref?: Ref<HTMLButtonElement>;
  rights: ReturnType<typeof useClassRights>;
  blocked?: boolean;
}) {
  if (!rights.tokenReady || rights.hasError || !rights.ready || rights.editor) return null;
  if (!rights.appointment && !rights.pending) return null;
  return (
    <PageAction
      ref={ref}
      label={rights.current ? 'Edit' : 'Add'}
      context="Class rights"
      disabled={rights.busy || blocked}
      onClick={rights.open}
    />
  );
}

export function ClassRights({
  rights,
  embedded = false,
  blocked = false,
  editActionRef,
}: {
  rights: ReturnType<typeof useClassRights>;
  embedded?: boolean;
  blocked?: boolean;
  editActionRef?: RefObject<HTMLButtonElement | null>;
}) {
  const ownEditAction = useRef<HTMLButtonElement>(null);
  const editAction = editActionRef ?? ownEditAction;
  const wasEditing = useRef(false);
  useEffect(() => {
    if (rights.editor) wasEditing.current = true;
    else if (wasEditing.current && rights.ready && !rights.busy && !rights.pending && editAction.current) {
      wasEditing.current = false;
      editAction.current.focus();
    }
  }, [rights.editor, rights.ready, rights.busy, rights.pending, editAction]);
  if (!rights.tokenReady) return null;
  const content = (
    <>
      {rights.hasError ? (
        <LoadError retry={rights.retry} busy={rights.isRefreshing}>
          The class rights could not be loaded. They may be unavailable to this account.
        </LoadError>
      ) : !rights.ready ? (
        <Loading>Loading class rights…</Loading>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            Company-recorded terms. The governing documents determine the rights.
          </p>
          {rights.editor ? (
            <RightsEditor rights={rights} saveDisabled={!rights.current && !rightsDetailsRecorded(rights.editor)} />
          ) : rights.current ? (
            <RightsSummary revision={rights.current} rights={rights} />
          ) : (
            <p className="text-sm text-text-muted">No rights recorded.</p>
          )}
          <Outcome>{rights.outcome}</Outcome>
          {!rights.editor && rights.error && <Failure>{rights.error}</Failure>}
          {!rights.editor && rights.count > 1 && (
            <ShowMore show={`Show previous versions (${rights.count - 1})`} hide="Hide previous versions">
              <ul className="divide-y divide-border-subtle">
                {rights.revisions
                  .filter((revision) => revision.uuid !== rights.current?.uuid)
                  .map((revision) => (
                    <li key={revision.uuid} className="space-y-2 py-3">
                      <p className="text-sm font-medium text-text-primary">Version {revision.revision}</p>
                      <RightsSummary revision={revision} rights={rights} />
                    </li>
                  ))}
              </ul>
              <LoadMore
                noun={['version', 'versions']}
                hasMore={rights.query.hasNextPage}
                failed={rights.query.isFetchNextPageError}
                loading={rights.query.isFetchingNextPage}
                disabled={rights.query.isFetching}
                onLoad={() => void rights.query.fetchNextPage()}
              />
            </ShowMore>
          )}
          {!embedded && (rights.appointment || rights.pending) && !rights.editor && (
            <FormActions>
              <ClassRightsEditAction ref={editAction} rights={rights} blocked={blocked} />
            </FormActions>
          )}
        </>
      )}
    </>
  );
  return embedded ? (
    <div className="space-y-4">
      <h3 className="text-sm font-medium text-text-primary">Class rights</h3>
      {content}
    </div>
  ) : (
    <Section title="Class rights">{content}</Section>
  );
}
