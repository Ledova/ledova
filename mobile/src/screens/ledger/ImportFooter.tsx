import { type ReactNode } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { type RegisterSteps } from '@ledova/shared';
import { Action, Actions, FormActions } from '../../components/Ledger';
import type { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { useLedgerStyles } from './useLedgerStyles';

type SetupStep = 'details' | 'rights' | 'shareholders' | 'review';

export function ImportFooter({
  look,
  styles,
  uncertain,
  busy,
  onRecoverSaved,
  retry,
  onRecoverConfirmation,
  errors,
  visible,
  editable,
  phase,
  emptyOpeningAllowed,
  correction,
  memberCount,
  actionsHidden,
  classActions,
  rightsActions,
  addAction,
  locked,
  goTo,
  reviewing,
  decisionError,
  recovery,
  pending,
  deciding,
  blocked,
  ready,
  steps,
  kind,
  onLoadConfirmation,
  recorded,
  preventLeave,
  editing,
  onCancel,
  onConfirm,
  onFinish,
}: {
  look: ReturnType<typeof useLedgerStyles>;
  styles: ReturnType<typeof useCompanyStyles>;
  uncertain: boolean;
  busy: boolean;
  onRecoverSaved: () => void;
  retry: boolean;
  onRecoverConfirmation: () => void;
  errors: (string | null)[];
  visible: boolean;
  editable: boolean;
  phase: SetupStep;
  emptyOpeningAllowed: boolean;
  correction: boolean;
  memberCount: number;
  actionsHidden: boolean;
  classActions?: ReactNode;
  rightsActions?: ReactNode;
  addAction?: ReactNode;
  locked: boolean;
  goTo: (step: SetupStep) => void;
  reviewing: boolean;
  decisionError: string | null;
  recovery: boolean;
  pending: boolean;
  deciding: boolean;
  blocked: boolean;
  ready: boolean;
  steps: RegisterSteps;
  kind: 'apply' | 'approve';
  onLoadConfirmation: () => void;
  recorded: boolean;
  preventLeave: boolean;
  editing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onFinish: () => void;
}) {
  return (
    <>
      {uncertain && (
        <View style={look.list}>
          <Text style={look.muted}>
            The save result is uncertain. Keep the original details and recover the same request.
          </Text>
          <Actions>
            <Action label="Recover saved records" disabled={busy} onPress={onRecoverSaved} />
          </Actions>
        </View>
      )}
      {retry && (
        <View style={look.list}>
          <Text style={look.muted}>
            The confirmation result is uncertain. Recover the original request before continuing.
          </Text>
          <Actions>
            <Action label="Recover confirmation" onPress={onRecoverConfirmation} />
          </Actions>
        </View>
      )}
      {errors.map((message, index) => (
        <Text key={index} accessibilityRole="alert" style={styles.error}>
          {message}
        </Text>
      ))}
      {!visible && (
        <Text style={look.muted}>
          Refresh current company access before showing these records or starting another action.
        </Text>
      )}
      {editable && phase === 'shareholders' && emptyOpeningAllowed && !correction && memberCount === 0 && (
        <Text style={look.muted}>
          If no shares have been issued, continue with no shareholders. Confirming records an empty opening; the first
          share issue is a separate company decision.
        </Text>
      )}
      <View style={actionsHidden && look.hidden}>
        <FormActions>
          {editable && !uncertain && phase === 'details' && classActions}
          {editable && !uncertain && (phase === 'shareholders' || phase === 'rights') && (
            <Action
              label="Back"
              accessibilityLabel={phase === 'shareholders' ? 'Back (class rights)' : 'Back (share class)'}
              disabled={locked}
              onPress={() => goTo(phase === 'shareholders' ? 'rights' : 'details')}
            />
          )}
          {editable && !uncertain && phase === 'rights' && rightsActions}
          {addAction}
          {reviewing && !!decisionError && !recovery && !pending && (
            <Action
              label="Load confirmation"
              disabled={busy || deciding || blocked || !steps[kind]}
              onPress={onLoadConfirmation}
            />
          )}
          {!recorded && !(editable && !uncertain && (phase === 'shareholders' || phase === 'rights')) && (
            <Action
              label="Cancel"
              accessibilityLabel="Cancel (ledger setup)"
              disabled={preventLeave || pending || editing}
              onPress={() => {
                Keyboard.dismiss();
                onCancel();
              }}
            />
          )}
          {editable && !uncertain && (
            <Action
              primary
              label={phase === 'shareholders' && busy ? 'Saving draft…' : 'Continue'}
              disabled={locked}
              onPress={() => goTo(phase === 'details' ? 'rights' : phase === 'rights' ? 'shareholders' : 'review')}
            />
          )}
          {reviewing && !retry && (
            <Action
              primary
              label={pending ? 'Confirming…' : kind === 'approve' && !steps.apply ? 'Record review' : 'Confirm'}
              disabled={!ready || deciding || pending}
              onPress={onConfirm}
            />
          )}
          {recorded && (
            <Action
              primary
              label={pending ? 'Opening…' : 'View ownership'}
              accessibilityLabel={pending ? 'Opening… (company ownership)' : 'View ownership (company)'}
              disabled={pending}
              onPress={onFinish}
            />
          )}
        </FormActions>
      </View>
    </>
  );
}
