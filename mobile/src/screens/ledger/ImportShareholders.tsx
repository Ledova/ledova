import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  UPLOAD_RULE,
  blankMember,
  formatShareCount,
  memberAddedOn,
  memberStarted,
  shareCount,
  type DocumentDraft,
  type MemberDraft,
  type PreparationDraft,
  type RegisterTransferMember,
} from '@ledova/shared';
import { Action, Actions, FormActions, Rows, ShowMore, ErrorText } from '../../components/Ledger';
import { FileField } from '../../components/Field';
import { MemberRow } from './ImportRecord';
import { MemberFields, Problems } from './ShareholderFields';
import { useLedgerStyles } from './useLedgerStyles';

export { Problems } from './ShareholderFields';

const NO_DOCUMENTS: DocumentDraft[] = [];
type Update = (change: (current: PreparationDraft) => PreparationDraft) => void;

export function ImportShareholders({
  initialShareholder,
  onCancelInitial,
  draft,
  locked,
  differs,
  update,
  setMember,
  companyMembers,
  preserveParticulars,
  validateMember,
  onEditorChange,
  footer,
}: {
  initialShareholder?: MemberDraft;
  onCancelInitial?: () => boolean;
  draft: PreparationDraft;
  locked: boolean;
  differs: boolean;
  update: Update;
  setMember: (index: number, patch: Partial<MemberDraft>) => void;
  companyMembers: RegisterTransferMember[];
  preserveParticulars: boolean;
  validateMember: (index: number) => string[];
  onEditorChange: (open: boolean) => void;
  footer?: (addAction: ReactNode) => ReactNode;
}) {
  const look = useLedgerStyles();
  const [editor, setEditor] = useState<{ member: string; original: MemberDraft | null } | null>(() =>
    initialShareholder && draft.members.includes(initialShareholder)
      ? { member: initialShareholder.member, original: null }
      : null,
  );
  const [memberCheck, setMemberCheck] = useState<{ attempt: number; problems: string[] }>({ attempt: 0, problems: [] });
  const [session, setSession] = useState(0);
  const [keys] = useState(() => new Map<string, string>());
  const keyOf = (member: string) => {
    const key = keys.get(member) ?? randomUUID();
    keys.set(member, key);
    return key;
  };
  const rekey = (from: string, to: string) => {
    if (from === to) return;
    const key = keyOf(from);
    keys.delete(from);
    keys.set(to, key);
  };
  const editingIndex = draft.members.findIndex((row) => row.member === editor?.member);
  const editing = draft.members[editingIndex];
  const editorOpen = !!editing;
  const failing = editing ? validateMember(editingIndex) : [];
  const forget = () => setMemberCheck((current) => ({ ...current, problems: [] }));
  useLayoutEffect(() => {
    onEditorChange(editorOpen);
    return () => onEditorChange(false);
  }, [editorOpen, onEditorChange]);
  const count = editorOpen ? 0 : draft.members.filter(memberStarted).length;
  const edit = (member: string, original: MemberDraft | null) => {
    forget();
    setSession((current) => current + 1);
    setEditor({ member, original });
  };
  const add = () => {
    if (locked || editorOpen) return;
    const blank = draft.members.find((row) => !memberStarted(row));
    const row = {
      ...(blank ?? blankMember(randomUUID)),
      ...(companyMembers.length === 0 ? { identityChoice: 'new' as const } : {}),
    };
    update((current) => ({
      ...current,
      members: blank ? current.members.map((member) => (member === blank ? row : member)) : [...current.members, row],
    }));
    edit(row.member, null);
  };
  return (
    <>
      <View style={look.fields}>
        {!editorOpen && (
          <Text style={look.muted}>
            {count === 0
              ? 'No shareholders added yet.'
              : `${count} ${count === 1 ? 'shareholder' : 'shareholders'} in this draft`}
          </Text>
        )}
        {count > 0 && (
          <View accessibilityLabel="Draft shareholders">
            <Rows>
              {draft.members.map((row, index) =>
                memberStarted(row) ? (
                  <View key={row.member} style={look.row}>
                    <MemberRow
                      name={row.name || 'Shareholder details incomplete'}
                      shares={row.shares ? shareCount(row.shares) : '—'}
                      address={row.residentialAddress}
                      facts={
                        <>
                          {memberAddedOn(row.enteredOn)}
                          {validateMember(index).length > 0 && <Text style={look.smallError}> · Needs details</Text>}
                        </>
                      }
                    >
                      <Action
                        label="Edit"
                        accessibilityLabel={`Edit (shareholder ${index + 1})`}
                        disabled={locked}
                        onPress={() => edit(row.member, row)}
                      />
                      <Action
                        label="Remove"
                        accessibilityLabel={`Remove (shareholder ${index + 1})`}
                        disabled={locked}
                        onPress={() =>
                          update((current) => ({
                            ...current,
                            members: current.members.filter((_, at) => at !== index),
                          }))
                        }
                      />
                    </MemberRow>
                  </View>
                ) : null,
              )}
            </Rows>
          </View>
        )}
        {editing && (
          <View style={look.fields}>
            <Text accessibilityRole="header" style={look.heading}>
              {editor?.original ? 'Edit shareholder' : 'Add shareholder'}
            </Text>
            <Problems problems={memberCheck.problems.filter((problem) => failing.includes(problem))} />
          </View>
        )}
        {draft.members.map((row, index) => {
          const shown = row.member === editor?.member;
          if (!shown && !row.documents.some((document) => document.file)) return null;
          return (
            <View key={keyOf(row.member)} style={!shown && look.hidden}>
              <MemberFields
                row={row}
                index={index}
                session={session}
                companyMembers={companyMembers}
                preserveParticulars={preserveParticulars}
                usedMembers={draft.members.filter((other) => other.member !== row.member).map(({ member }) => member)}
                validationAttempt={memberCheck.attempt}
                kept={shown ? (editor?.original?.documents ?? NO_DOCUMENTS) : NO_DOCUMENTS}
                asAt={draft.asAt}
                locked={locked}
                update={(patch) => {
                  setMember(index, patch);
                  if (shown && patch.member) {
                    rekey(row.member, patch.member);
                    setEditor((current) => (current ? { ...current, member: patch.member! } : null));
                  }
                }}
              />
            </View>
          );
        })}
        {editing && (
          <FormActions>
            <Action
              label="Cancel"
              accessibilityLabel="Cancel (shareholder edit)"
              disabled={locked}
              onPress={() => {
                Keyboard.dismiss();
                if (session === 0 && onCancelInitial?.()) return;
                const original = editor?.original;
                if (original && editing) rekey(editing.member, original.member);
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
            <Action
              primary
              label={editor?.original ? 'Save' : 'Add'}
              accessibilityLabel={editor?.original ? 'Save (shareholder)' : 'Add (shareholder)'}
              disabled={locked}
              onPress={() => {
                Keyboard.dismiss();
                setMemberCheck((current) => ({ attempt: current.attempt + 1, problems: failing }));
                if (!failing.length) setEditor(null);
              }}
            />
          </FormActions>
        )}
      </View>
      <View style={editorOpen ? look.hidden : look.fields}>
        <ShowMore show="Show company source copies" hide="Hide company source copies">
          {draft.earlierCopiesNotReused && (
            <Text style={look.muted}>
              Earlier source documents remain with their original record. Add replacement documents if needed.
            </Text>
          )}
          <FileField
            label="Current share register"
            value={draft.registerFile}
            hint={
              draft.registerEvidence
                ? `${UPLOAD_RULE.HINT} The retained source copy will be reused unless you choose another file.`
                : UPLOAD_RULE.HINT
            }
            disabled={locked}
            onFile={(file) => update((current) => ({ ...current, registerFile: file }))}
          />
          <FileField
            label="ASIC extract"
            value={draft.asicFile}
            hint={
              draft.asicEvidence
                ? `${UPLOAD_RULE.HINT} The retained ASIC copy and figures will be reused unless you change them.`
                : UPLOAD_RULE.HINT
            }
            disabled={locked}
            onFile={(file) => update((current) => ({ ...current, asicFile: file }))}
          />
          {!!(draft.statedTotal || draft.statedCount) && (
            <View style={[look.fields, look.ruled]}>
              <Text style={look.muted}>
                Earlier ASIC comparison
                {!!draft.statedTotal && ` · ${formatShareCount(draft.statedTotal)} issued shares`}
                {!!draft.statedCount &&
                  ` · ${formatShareCount(draft.statedCount)} ${draft.statedCount === '1' ? 'shareholder' : 'shareholders'} listed`}
              </Text>
              {!draft.asicEvidence && !draft.asicFile && (
                <Text style={look.muted}>
                  Add a replacement ASIC extract above or leave out these earlier comparison figures.
                </Text>
              )}
              {differs && (
                <ErrorText>
                  The earlier comparison differs from the current shareholders. Check the source or leave out the
                  comparison before continuing.
                </ErrorText>
              )}
              <Actions>
                <Action
                  label="Skip comparison"
                  accessibilityLabel="Skip comparison (ASIC)"
                  disabled={locked}
                  onPress={() => update((current) => ({ ...current, statedTotal: '', statedCount: '' }))}
                />
              </Actions>
            </View>
          )}
        </ShowMore>
      </View>
      {footer?.(
        !editorOpen ? (
          <Action label="Add" accessibilityLabel="Add (shareholder)" disabled={locked} onPress={add} />
        ) : null,
      )}
    </>
  );
}
