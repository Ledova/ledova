import { FileField } from '@components/Field';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import {
  blankMember,
  formatShareCount,
  memberAddedOn,
  shareCount,
  type MemberDraft,
  type PreparationDraft,
  type RegisterTransferMember,
} from '@ledova/shared';
import { Actions, FormActions, PageAction } from '@components/Page';
import { ErrorSummary } from '@components/ErrorSummary';
import { MemberFields } from './MemberFields';
import { MemberRow } from '@pages/company/ledger/shared/MemberRecords';
import { ShowMore, Failure } from '@components/Ledger';

export function BringRecords({
  draft,
  initialShareholder,
  onCancelInitial,
  busy,
  differs,
  update,
  setMember,
  companyMembers,
  preserveParticulars,
  validateMember,
  onEditorChange,
  footer,
}: {
  draft: PreparationDraft;
  initialShareholder?: MemberDraft;
  onCancelInitial?: () => void;
  busy: boolean;
  differs: boolean;
  update: (apply: (current: PreparationDraft) => PreparationDraft) => void;
  setMember: (index: number, patch: Partial<MemberDraft>) => void;
  companyMembers: RegisterTransferMember[];
  preserveParticulars: boolean;
  validateMember: (index: number) => string[];
  onEditorChange: (open: boolean) => void;
  footer: (addAction: ReactNode) => ReactNode;
}) {
  const [editor, setEditor] = useState<{ member: string; original: MemberDraft | null; initial?: boolean } | null>(
    () =>
      initialShareholder && draft.members.includes(initialShareholder)
        ? { member: initialShareholder.member, original: null, initial: true }
        : null,
  );
  const [memberCheck, setMemberCheck] = useState<{ attempt: number; problems: string[] }>({ attempt: 0, problems: [] });
  const editingIndex = draft.members.findIndex((row) => row.member === editor?.member);
  const editing = draft.members[editingIndex];
  const editorOpen = !!editing;
  const failing = editing ? validateMember(editingIndex) : [];
  const forget = () => setMemberCheck((current) => ({ ...current, problems: [] }));
  useLayoutEffect(() => {
    onEditorChange(editorOpen);
    return () => onEditorChange(false);
  }, [editorOpen, onEditorChange]);
  const started = (row: MemberDraft) =>
    !!(
      row.name ||
      row.residentialAddress ||
      row.enteredOn ||
      row.shares ||
      row.identityChoice ||
      row.documents.some((document) => document.file || document.evidence) ||
      row.allotments.some(
        (allotment) =>
          allotment.allottedOn ||
          allotment.shares ||
          allotment.amountPaid ||
          allotment.amountUnpaid ||
          allotment.shareReference ||
          allotment.certificateReference ||
          allotment.beneficiallyHeld !== null,
      )
    );
  const count = editorOpen ? 0 : draft.members.filter(started).length;
  const add = () => {
    if (busy || editorOpen) return;
    const blank = draft.members.find((row) => !started(row));
    const row = {
      ...(blank ?? blankMember()),
      ...(companyMembers.length === 0 ? { identityChoice: 'new' as const } : {}),
    };
    update((current) => ({
      ...current,
      members: blank ? current.members.map((member) => (member === blank ? row : member)) : [...current.members, row],
    }));
    forget();
    setEditor({ member: row.member, original: null });
  };
  return (
    <>
      <fieldset className="min-w-0 space-y-3">
        <legend className="sr-only">Shareholders</legend>
        {!editorOpen && (
          <p className="text-sm text-text-muted">
            {count === 0
              ? 'No shareholders added yet.'
              : `${count} ${count === 1 ? 'shareholder' : 'shareholders'} in this draft`}
          </p>
        )}
        {count > 0 && (
          <ul aria-label="Draft shareholders" className="divide-y divide-border-subtle">
            {draft.members.map((row, index) =>
              started(row) ? (
                <MemberRow
                  key={row.member}
                  name={row.name || 'Shareholder details incomplete'}
                  shares={row.shares ? shareCount(row.shares) : '—'}
                  address={row.residentialAddress}
                  facts={
                    <>
                      {memberAddedOn(row.enteredOn)}
                      {validateMember(index).length > 0 && <span className="text-error-light"> · Needs details</span>}
                    </>
                  }
                >
                  <PageAction
                    label="Edit"
                    context={`shareholder ${index + 1}`}
                    disabled={busy}
                    onClick={() => {
                      forget();
                      setEditor({ member: row.member, original: row });
                    }}
                  />
                  <PageAction
                    label="Remove"
                    context={`shareholder ${index + 1}`}
                    disabled={busy}
                    onClick={() =>
                      update((current) => ({
                        ...current,
                        members: current.members.filter((_, at) => at !== index),
                      }))
                    }
                  />
                </MemberRow>
              ) : null,
            )}
          </ul>
        )}
        {editing && (
          <div className="space-y-5">
            <h3 className="text-base font-medium text-text-primary">
              {editor?.original ? 'Edit shareholder' : 'Add shareholder'}
            </h3>
            <ErrorSummary
              attempt={memberCheck.attempt}
              problems={memberCheck.problems
                .filter((problem) => failing.includes(problem))
                .map((message) => ({ message }))}
            />
            <MemberFields
              key={editing.member}
              row={editing}
              index={editingIndex}
              asAt={draft.asAt}
              companyMembers={companyMembers}
              preserveParticulars={preserveParticulars}
              usedMembers={draft.members.filter((_, at) => at !== editingIndex).map((member) => member.member)}
              validationAttempt={memberCheck.attempt}
              update={(patch) => {
                setMember(editingIndex, patch);
                if (patch.member) setEditor((current) => (current ? { ...current, member: patch.member! } : null));
              }}
            />
            <FormActions>
              <PageAction
                label="Cancel"
                context="shareholder edit"
                disabled={busy}
                onClick={() => {
                  if (editor?.initial && onCancelInitial) return onCancelInitial();
                  const original = editor?.original;
                  update((current) => ({
                    ...current,
                    members: original
                      ? current.members.map((row, index) => (index === editingIndex ? original : row))
                      : current.members.filter((_, index) => index !== editingIndex),
                  }));
                  setEditor(null);
                  forget();
                }}
              />
              <PageAction
                label={editor?.original ? 'Save' : 'Add'}
                context="shareholder"
                primary
                disabled={busy}
                onClick={() => {
                  setMemberCheck((current) => ({ attempt: current.attempt + 1, problems: failing }));
                  if (!failing.length) setEditor(null);
                }}
              />
            </FormActions>
          </div>
        )}
      </fieldset>
      <div hidden={editorOpen}>
        <ShowMore show="Show company source copies" hide="Hide company source copies">
          {draft.earlierCopiesNotReused && (
            <p className="text-sm text-text-muted">
              Earlier source documents remain with their original record. Add replacement documents if needed.
            </p>
          )}
          <FileField
            showUploadHint
            file={draft.registerFile}
            label="Current share register"
            hint={draft.registerEvidence && 'The retained source copy will be reused unless you choose another file.'}
            onFile={(file) => update((current) => ({ ...current, registerFile: file }))}
          />
          <FileField
            showUploadHint
            file={draft.asicFile}
            label="ASIC extract"
            hint={draft.asicEvidence && 'The retained ASIC copy and figures will be reused unless you change them.'}
            onFile={(file) => update((current) => ({ ...current, asicFile: file }))}
          />
          {(draft.statedTotal || draft.statedCount) && (
            <fieldset className="space-y-3 border-t border-border-subtle pt-3">
              <legend className="sr-only">Earlier ASIC comparison</legend>
              <p className="text-sm text-text-muted">
                Earlier ASIC comparison
                {draft.statedTotal && ` · ${formatShareCount(draft.statedTotal)} issued shares`}
                {draft.statedCount &&
                  ` · ${formatShareCount(draft.statedCount)} ${draft.statedCount === '1' ? 'shareholder' : 'shareholders'} listed`}
              </p>
              {!draft.asicEvidence && !draft.asicFile && (
                <p className="text-sm text-text-muted">
                  Add a replacement ASIC extract above or leave out these earlier comparison figures.
                </p>
              )}
              {differs && (
                <Failure>
                  The earlier comparison differs from the current shareholders. Check the source or leave out the
                  comparison before continuing.
                </Failure>
              )}
              <Actions>
                <PageAction
                  label="Skip comparison"
                  context="ASIC"
                  disabled={busy}
                  onClick={() => update((current) => ({ ...current, statedTotal: '', statedCount: '' }))}
                />
              </Actions>
            </fieldset>
          )}
        </ShowMore>
      </div>
      {!editorOpen && footer(<PageAction label="Add" context="shareholder" disabled={busy} onClick={add} />)}
    </>
  );
}
