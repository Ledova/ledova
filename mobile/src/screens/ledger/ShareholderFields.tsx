import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_IMPORT_COPY,
  REGISTER_MEMBER_DOCUMENT_CATEGORIES,
  UPLOAD_RULE,
  allotmentMoney,
  allotmentProblems,
  formatDate,
  formatShareCount,
  isCalendarDate,
  openingSharesError,
  peopleFrom,
  registerImportMoney,
  useAllotmentEditor,
  wholeShares,
  type AllotmentDraft,
  type DocumentDraft,
  type MemberDraft,
  type RegisterMemberDocumentCategory,
  type RegisterTransferMember,
} from '@ledova/shared';
import { Action, Actions } from '../../components/Ledger';
import { PersonSelect } from '../../components/PersonSelect';
import { Field, FileField } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useLedgerStyles } from './useLedgerStyles';

const CATEGORIES = Object.entries(REGISTER_MEMBER_DOCUMENT_CATEGORIES).map(([value, label]) => ({
  value: value as RegisterMemberDocumentCategory,
  label,
}));

export function Problems({ problems }: { problems: string[] }) {
  const look = useLedgerStyles();
  const styles = useCompanyStyles();
  if (!problems.length) return null;
  return (
    <View accessibilityRole="alert" style={look.terms}>
      {problems.map((problem) => (
        <Text key={problem} style={styles.error}>
          {problem}
        </Text>
      ))}
    </View>
  );
}

export function MemberFields({
  row,
  index,
  session,
  companyMembers,
  preserveParticulars,
  usedMembers,
  validationAttempt,
  kept,
  asAt,
  locked,
  update,
}: {
  row: MemberDraft;
  index: number;
  session: number;
  companyMembers: RegisterTransferMember[];
  preserveParticulars: boolean;
  usedMembers: string[];
  validationAttempt: number;
  kept: DocumentDraft[];
  asAt: string;
  locked: boolean;
  update: (patch: Partial<MemberDraft>) => void;
}) {
  const look = useLedgerStyles();
  return (
    <View style={look.fields}>
      <PersonFields
        key={`person/${session}`}
        asAt={asAt}
        row={row}
        companyMembers={companyMembers}
        preserveParticulars={preserveParticulars}
        usedMembers={usedMembers}
        locked={locked}
        update={update}
      />
      <AllotmentFields
        key={`allotments/${session}`}
        allotments={row.allotments}
        asAt={asAt}
        shareholder={index + 1}
        validationAttempt={validationAttempt}
        locked={locked}
        update={(allotments) => update({ allotments })}
      />
      <DocumentAttachments
        documents={row.documents}
        kept={kept}
        locked={locked}
        update={(documents) => update({ documents })}
      />
    </View>
  );
}

function PersonFields({
  asAt,
  row,
  companyMembers,
  preserveParticulars,
  usedMembers,
  locked,
  update,
}: {
  asAt: string;
  row: MemberDraft;
  companyMembers: RegisterTransferMember[];
  preserveParticulars: boolean;
  usedMembers: string[];
  locked: boolean;
  update: (patch: Partial<MemberDraft>) => void;
}) {
  const [personError, setPersonError] = useState('');
  const people = useMemo(() => peopleFrom({ members: companyMembers, awardRecipients: [] }), [companyMembers]);
  const retained = companyMembers.find((member) => member.member === row.member);
  const recipient = retained?.onRegister === false ? retained : undefined;
  const known = recipient ? undefined : retained;
  const current = retained?.member ?? (row.identityChoice === 'new' ? 'new' : '');
  return (
    <>
      {people.length > 0 && (
        <PersonSelect
          label="Company shareholder"
          people={people}
          value={current}
          allowNew
          disabledMembers={usedMembers}
          disabled={locked}
          error={personError}
          onChange={(value) => {
            if (value !== current && row.documents.some((document) => document.file || document.evidence)) {
              setPersonError('Remove the attached documents before choosing another shareholder.');
              return;
            }
            setPersonError('');
            if (value === 'new')
              update({
                member: retained ? randomUUID() : row.member,
                identityChoice: 'new',
                ...(retained ? { name: '', residentialAddress: '' } : {}),
              });
            else {
              const chosen = people.find((person) => person.member === value);
              if (chosen && !usedMembers.includes(chosen.member))
                update({
                  member: chosen.member,
                  identityChoice: chosen.onRegister === false ? 'award' : 'existing',
                  name: chosen.name,
                  residentialAddress: chosen.residentialAddress,
                });
            }
          }}
        />
      )}
      <Field
        label="Name"
        value={row.name}
        maxLength={FIELD_LIMITS.NAME}
        editable={!locked && !recipient && !(preserveParticulars && !!known?.name)}
        onChange={(name) => update({ name })}
      />
      <Field
        label="Residential address"
        value={row.residentialAddress}
        maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
        multiline
        editable={!locked && !recipient && !(preserveParticulars && !!known?.residentialAddress)}
        onChange={(residentialAddress) => update({ residentialAddress })}
      />
      <Field
        label="Date first added to register"
        value={row.enteredOn}
        date
        editable={!locked}
        onChange={(enteredOn) => update({ enteredOn })}
      />
      {!row.enteredOn && isCalendarDate(asAt) && (
        <Actions>
          <Action
            label={REGISTER_IMPORT_COPY.SAME_DATE}
            disabled={locked}
            onPress={() => update({ enteredOn: asAt })}
          />
        </Actions>
      )}
      <Field
        label="Current shares held"
        error={openingSharesError(row.shares)}
        value={row.shares}
        keyboardType="number-pad"
        maxLength={FIELD_LIMITS.REGISTER_SHARES}
        editable={!locked}
        onChange={(shares) => update({ shares })}
      />
    </>
  );
}

function AllotmentFields({
  allotments,
  asAt,
  shareholder,
  validationAttempt,
  locked,
  update,
}: {
  allotments: AllotmentDraft[];
  asAt: string;
  shareholder: number;
  validationAttempt: number;
  locked: boolean;
  update: (allotments: AllotmentDraft[]) => void;
}) {
  const look = useLedgerStyles();
  const styles = useCompanyStyles();
  const { active, check, edit, remove, add } = useAllotmentEditor(
    allotments,
    asAt,
    validationAttempt,
    update,
    randomUUID,
  );
  return (
    <View accessibilityLabel="Allocation history" style={look.group}>
      <Text accessibilityRole="header" style={look.title}>
        Allocation history
      </Text>
      {allotments.map((allotment, at) => {
        const shown = active === allotment.id;
        const problems = allotmentProblems(allotment, asAt);
        const shares = wholeShares(allotment.shares.trim());
        const set = (patch: Partial<AllotmentDraft>) =>
          update(allotments.map((row) => (row.id === allotment.id ? { ...row, ...patch } : row)));
        return (
          <View key={allotment.id} style={[look.summary, at > 0 && look.ruled]}>
            {!shown && (
              <View style={look.summary}>
                <View style={look.terms}>
                  <Text style={look.title}>
                    {formatDate(allotment.allottedOn, 'Date not entered')} ·{' '}
                    {shares === null
                      ? 'Shares not entered'
                      : `${formatShareCount(allotment.shares.trim())} ${shares === 1n ? 'share' : 'shares'}`}
                  </Text>
                  <Text style={look.small}>
                    Paid {allotmentMoney(allotment.amountPaid)} · Unpaid {allotmentMoney(allotment.amountUnpaid)}
                  </Text>
                  {problems.length > 0 && <Text style={styles.error}>Needs details</Text>}
                </View>
                <Actions>
                  <Action
                    label="Edit"
                    accessibilityLabel={`Edit (allocation ${at + 1})`}
                    disabled={locked}
                    onPress={() => edit(allotment.id)}
                  />
                  <Action
                    label="Remove"
                    accessibilityLabel={`Remove (allocation ${at + 1})`}
                    disabled={locked}
                    onPress={() => remove(allotment.id)}
                  />
                </Actions>
              </View>
            )}
            <View style={[look.fields, !shown && look.hidden]}>
              <Problems problems={check.id === allotment.id && check.attempt > 0 ? problems : []} />
              <Field
                label="Date"
                accessibilityLabel="Allocation date"
                value={allotment.allottedOn}
                date
                editable={!locked}
                onChange={(allottedOn) => set({ allottedOn })}
              />
              <Field
                label="Shares"
                accessibilityLabel="Allocation shares"
                value={allotment.shares}
                keyboardType="number-pad"
                maxLength={FIELD_LIMITS.REGISTER_SHARES}
                editable={!locked}
                onChange={(value) => set({ shares: value })}
              />
              <Field
                label="Amount paid"
                value={allotment.amountPaid}
                keyboardType="decimal-pad"
                placeholder="0.00"
                maxLength={FIELD_LIMITS.AMOUNT}
                editable={!locked}
                onChange={(amountPaid) => set({ amountPaid })}
              />
              <Field
                label="Amount unpaid"
                value={allotment.amountUnpaid}
                keyboardType="decimal-pad"
                placeholder="0.00"
                maxLength={FIELD_LIMITS.AMOUNT}
                editable={!locked}
                onChange={(amountUnpaid) =>
                  set({ amountUnpaid, fullyPaid: registerImportMoney(amountUnpaid.trim() || '0') === '0.00' })
                }
              />
              <Actions>
                <Action
                  label="Remove"
                  accessibilityLabel={`Remove (allocation ${at + 1})`}
                  disabled={locked}
                  onPress={() => remove(allotment.id)}
                />
              </Actions>
            </View>
          </View>
        );
      })}
      <Actions>
        <Action
          label="Add allocation"
          accessibilityLabel={`Add allocation (shareholder ${shareholder})`}
          disabled={locked}
          onPress={add}
        />
      </Actions>
    </View>
  );
}

function DocumentAttachments({
  documents,
  kept,
  locked,
  update,
}: {
  documents: DocumentDraft[];
  kept: DocumentDraft[];
  locked: boolean;
  update: (documents: DocumentDraft[]) => void;
}) {
  const look = useLedgerStyles();
  const current = new Set(documents.map(({ id }) => id));
  const rows = [...documents, ...kept.filter(({ id }) => !current.has(id))];
  return (
    <View accessibilityLabel="Documents" style={look.group}>
      <Text accessibilityRole="header" style={look.title}>
        Documents
      </Text>
      {rows.map((document) => {
        const position = documents.findIndex(({ id }) => id === document.id);
        return (
          <View key={document.id} style={[look.summary, position > 0 && look.ruled, position < 0 && look.hidden]}>
            <SelectField
              label="Category"
              options={CATEGORIES}
              value={document.category}
              disabled={locked || !!document.evidence}
              onChange={(category) =>
                update(documents.map((row) => (row.id === document.id ? { ...row, category } : row)))
              }
            />
            {document.evidence ? (
              <Text style={look.text}>{document.snapshot?.name || 'Retained supporting document'}</Text>
            ) : (
              <FileField
                label="File"
                value={document.file}
                hint={UPLOAD_RULE.HINT}
                disabled={locked || !!document.file}
                onFile={(file) => update(documents.map((row) => (row.id === document.id ? { ...row, file } : row)))}
              />
            )}
            <Actions>
              <Action
                label="Remove"
                accessibilityLabel={`Remove (document ${position + 1})`}
                disabled={locked}
                onPress={() => update(documents.filter((row) => row.id !== document.id))}
              />
            </Actions>
          </View>
        );
      })}
      <Actions>
        <Action
          label="Add document"
          disabled={locked}
          onPress={() => update([...documents, { id: randomUUID(), category: 'other', file: null }])}
        />
      </Actions>
    </View>
  );
}
