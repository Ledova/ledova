import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  UPLOAD_RULE,
  isCalendarDate,
  rightsAttributeProblems,
  useErrorSummary,
  utcToday,
} from '@ledova/shared';
import { Field, FileField } from '../../components/Field';
import { Action, Actions, ErrorText, FormActions } from '../../components/Ledger';
import { StructuredRightsFields } from './ClassRightsFields';
import type { Editor, Rights } from './ClassRightsShared';
import { useLedgerStyles } from './useLedgerStyles';

export function RightsEditor({
  rights,
  saveDisabled = false,
}: {
  rights: Pick<Rights, 'editor' | 'setEditor' | 'close' | 'save' | 'busy' | 'pending' | 'stale' | 'error'>;
  saveDisabled?: boolean;
}) {
  const look = useLedgerStyles();
  const editor = rights.editor!;
  const saveLabel = rights.busy ? 'Saving…' : rights.pending ? 'Retry original save' : 'Save';
  const checks = useErrorSummary<string>({
    ...rightsAttributeProblems(editor.attributes),
    summary:
      Array.from(editor.summary).length > FIELD_LIMITS.CLASS_RIGHTS &&
      `Keep additional terms within ${FIELD_LIMITS.CLASS_RIGHTS} characters.`,
    effectiveDate:
      !!editor.effectiveDate &&
      (!isCalendarDate(editor.effectiveDate) || editor.effectiveDate > utcToday()) &&
      'Enter a complete effective date on or before today (UTC).',
  });
  const locked = rights.busy || rights.pending || rights.stale;
  const update = (change: (current: Editor) => Editor) => rights.setEditor((current) => current && change(current));
  return (
    <View style={look.fields}>
      <StructuredRightsFields
        attributes={editor.attributes}
        onChange={(attributes) => update((current) => ({ ...current, attributes }))}
        disabled={locked}
        field={checks.field}
      />
      <Field
        label="Additional terms"
        hint="Name the relevant right when describing a condition."
        value={editor.summary}
        multiline
        rows={5}
        maxLength={FIELD_LIMITS.CLASS_RIGHTS * 2}
        editable={!locked}
        error={checks.field('summary').error}
        onChange={(summary) => update((current) => ({ ...current, summary }))}
      />
      <Field
        label="Effective date"
        hint="Leave blank if unknown."
        value={editor.effectiveDate}
        date
        editable={!locked}
        error={checks.field('effectiveDate').error}
        onChange={(effectiveDate) => update((current) => ({ ...current, effectiveDate }))}
      />
      <View style={look.group}>
        <Text accessibilityRole="header" style={look.title}>
          Documents
        </Text>
        {editor.documents.map((document, index) => (
          <View key={document.id} style={look.group}>
            {document.snapshot ? (
              <Text style={look.text}>{document.snapshot.name}</Text>
            ) : (
              <FileField
                label="File"
                value={document.file}
                hint={UPLOAD_RULE.HINT}
                disabled={locked}
                onFile={(file) =>
                  update((current) => ({
                    ...current,
                    documents: current.documents.map((row) => (row.id === document.id ? { ...row, file } : row)),
                  }))
                }
              />
            )}
            <Actions>
              <Action
                label="Remove"
                accessibilityLabel={`Remove (document ${index + 1})`}
                disabled={locked}
                onPress={() =>
                  update((current) => ({
                    ...current,
                    documents: current.documents.filter((row) => row.id !== document.id),
                  }))
                }
              />
            </Actions>
          </View>
        ))}
        <Actions>
          <Action
            label="Add document"
            disabled={locked || editor.documents.length >= 100}
            onPress={() =>
              update((current) => ({ ...current, documents: [...current.documents, { id: randomUUID(), file: null }] }))
            }
          />
        </Actions>
      </View>
      {rights.stale && !rights.pending && (
        <ErrorText>
          The class rights or your administrator access changed. Close this form and reopen the current details.
        </ErrorText>
      )}
      {!!rights.error && <ErrorText>{rights.error}</ErrorText>}
      <FormActions>
        <Action
          label="Cancel"
          disabled={rights.busy || rights.pending}
          onPress={() => {
            Keyboard.dismiss();
            rights.close();
          }}
        />
        <Action
          primary
          label={saveLabel}
          accessibilityLabel={`${saveLabel} (Class rights)`}
          disabled={rights.busy || (rights.stale && !rights.pending) || saveDisabled}
          onPress={() => {
            if (!checks.check()) return;
            Keyboard.dismiss();
            void rights.save();
          }}
        />
      </FormActions>
    </View>
  );
}
