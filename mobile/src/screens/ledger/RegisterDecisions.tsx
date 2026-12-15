import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_COPY,
  failureSentence,
  refusalSentences,
  useConfirmedDeletion,
  useErrorSummary,
  useRegisterDecision,
  type RegisterDecisionFamily,
  type RegisterDecisionKind,
  type RegisterSteps,
} from '@ledova/shared';
import { Action, Actions, FormActions, Loading, useCardStyles } from '../../components/Ledger';
import { Field } from '../../components/Field';
import { CustomModal } from '../../components/modal';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useLedgerStyles } from './useLedgerStyles';

type Proposal = { uuid: string; providedBy: string; status: string };
type Preview = { previewDigest: string; canDecide: boolean; unmetRequirements: string[] };

type DecisionCopy = { DECISIONS: Record<RegisterDecisionKind, string>; REJECTION_REASON: string };

const KINDS: RegisterDecisionKind[] = ['approve', 'apply', 'reject'];

export function RegisterDecisions<Shown extends Proposal, Previewed extends Preview>({
  family,
  copy,
  noun,
  proposal,
  steps,
  guard,
  newEffectGuard,
  context,
  onDecided,
  onRefused,
  children,
  visible,
  onHeldChange,
  approveLabel,
  review,
  note,
}: {
  family: RegisterDecisionFamily<Shown, Previewed>;
  copy: DecisionCopy;
  proposal: Shown;
  steps: RegisterSteps;
  guard: () => void;
  newEffectGuard?: (kind: RegisterDecisionKind) => void;
  context: string;
  noun: string;
  onDecided: (proposal: Shown) => Promise<unknown>;
  onRefused: () => Promise<unknown>;
  children: (preview: Previewed, kind: RegisterDecisionKind) => ReactNode;
  visible: boolean;
  onHeldChange?: (uuid: string, held: boolean) => void;
  approveLabel: string;
  review: {
    onChange: (open: boolean) => void;
    onPrepared?: (open: () => void) => void;
    title: string | Record<RegisterDecisionKind, string>;
    labels: Record<RegisterDecisionKind, string>;
    confirmations?: Record<RegisterDecisionKind, string>;
  };
  note?: (kind: RegisterDecisionKind, preview: Previewed) => ReactNode;
}) {
  const card = useCardStyles();
  const look = useLedgerStyles();
  const styles = useCompanyStyles();
  const [active, setActive] = useState<RegisterDecisionKind | null>(null);
  const [reason, setReason] = useState('');
  const reviewOpen = useRef(false);
  const onReview = useRef(review.onChange);
  useEffect(() => {
    onReview.current = review.onChange;
    reviewOpen.current = !!active;
  }, [review.onChange, active]);
  useEffect(
    () => () => {
      if (reviewOpen.current) onReview.current(false);
    },
    [],
  );
  const finish = () => {
    Keyboard.dismiss();
    setActive(null);
    review.onChange(false);
  };
  const checks = useErrorSummary({ reason: !reason.trim() && 'Give the reason for rejection.' });
  const options = (kind: RegisterDecisionKind) => ({
    appointment: steps[kind]?.uuid,
    newKey: randomUUID,
    guard,
    newEffectGuard: () => newEffectGuard?.(kind),
    requestConfig: () => ({ ...orderSubmissionSession.requestConfig(), ledovaSubmissionGuard: guard }),
    onDecided: async (receipt: Shown) => {
      finish();
      await onDecided(receipt);
    },
    onRefused,
  });
  const approve = useRegisterDecision(family, proposal, options('approve'));
  const apply = useRegisterDecision(family, proposal, options('apply'));
  const reject = useRegisterDecision(family, proposal, options('reject'));
  const decisions = { approve, apply, reject };
  const decision = active ? decisions[active] : null;
  const [deleting, setDeleting] = useState(false);
  const removal = useConfirmedDeletion(
    (apiClient, uuid: string) => family.remove(apiClient, uuid, { ledovaSubmissionGuard: guard }),
    onRefused,
  );
  const deletable = proposal.status === 'submitted' && !!steps.prepare;
  const busy = approve.busy || apply.busy || reject.busy || removal.isPending;
  usePreventRemove(busy || (visible && !!decision?.recovery), () => {});
  const held = busy || !!approve.recovery || !!apply.recovery || !!reject.recovery || !!active || deleting;
  useEffect(() => {
    onHeldChange?.(proposal.uuid, held);
    return () => onHeldChange?.(proposal.uuid, false);
  }, [onHeldChange, proposal.uuid, held]);
  const kinds: RegisterDecisionKind[] = proposal.providedBy === 'company' ? KINDS : ['reject'];
  const available = proposal.status === 'submitted' ? kinds.filter((kind) => steps[kind]) : [];
  const primaryKind = available.includes('apply') ? 'apply' : 'approve';
  const actionKinds = [
    ...available.filter((kind) => kind === 'reject'),
    ...available.filter((kind) => kind !== 'reject'),
  ];
  const target = decision?.target;
  const preview = target?.preview;
  const current = decision?.current;
  const ready =
    !!decision &&
    !decision.busy &&
    !!target &&
    (current || !!decision.recovery) &&
    target.preview.canDecide &&
    (active !== 'reject' || target.request.reason === reason.trim());
  const begin = (kind: RegisterDecisionKind) => {
    if (active || busy) return;
    reviewOpen.current = true;
    review.onChange(true);
    setReason(decisions[kind].recovery?.request.reason ?? '');
    checks.reset();
    setActive(kind);
    void decisions[kind].open(kind);
  };
  useLayoutEffect(() => {
    if (visible && !held && available.includes('approve')) review.onPrepared?.(() => begin('approve'));
  });
  const close = () => {
    decision?.cancel();
    finish();
  };
  const confirm = () => {
    if (!ready || !decision) return;
    Keyboard.dismiss();
    void (decision.recovery ? decision.recover() : decision.confirm());
  };
  if (!visible) return null;
  if (active && decision) {
    const title = typeof review.title === 'string' ? review.title : review.title[active];
    return (
      <View accessibilityLabel={title} style={look.review}>
        <Text accessibilityRole="header" style={card.title}>
          {title}
        </Text>
        {!!review.confirmations && <Text style={look.text}>{review.confirmations[active]}</Text>}
        {decision.recovery && (
          <>
            <Text style={look.muted}>
              Recovering the original request and its receipt. No new preview or decision key is created.
            </Text>
            <Actions>
              <Action
                label="Recover receipt"
                accessibilityLabel="Recover receipt (original decision)"
                disabled={busy}
                onPress={() => void decision.recover()}
              />
            </Actions>
          </>
        )}
        {active === 'reject' && (
          <>
            <Field
              label={copy.REJECTION_REASON}
              value={reason}
              multiline
              rows={3}
              maxLength={FIELD_LIMITS.REASON}
              editable={!decision.busy && !decision.recovery}
              error={checks.field('reason').error}
              onChange={setReason}
            />
            <Actions>
              <Action
                label="Preview"
                accessibilityLabel="Preview (rejection)"
                disabled={decision.busy || !!decision.recovery || target?.request.reason === reason.trim()}
                onPress={() => {
                  if (!checks.check()) return;
                  Keyboard.dismiss();
                  void reject.open('reject', reason.trim());
                }}
              />
            </Actions>
          </>
        )}
        {!!decision.error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {decision.error}
          </Text>
        )}
        {preview && !current && !decision.recovery && (
          <Text accessibilityRole="alert" style={styles.error}>
            {REGISTER_COPY.STEP_CHANGED}
          </Text>
        )}
        {decision.busy && !preview && <Loading>Loading the preview…</Loading>}
        {preview && (
          <>
            {note?.(active, preview)}
            {preview.unmetRequirements.length > 0 && (
              <View style={look.terms}>
                <Text style={look.muted}>This decision cannot be recorded yet:</Text>
                {refusalSentences(preview.unmetRequirements, family.unmet).map((sentence) => (
                  <Text key={sentence} style={look.text}>
                    {sentence}
                  </Text>
                ))}
              </View>
            )}
            {children(preview, active)}
          </>
        )}
        <FormActions>
          <Action label="Cancel" accessibilityLabel={`Cancel (${title})`} disabled={busy} onPress={close} />
          <Action
            primary
            label={
              decision.busy
                ? preview || decision.recovery
                  ? 'Recording decision…'
                  : 'Loading preview…'
                : review.labels[active]
            }
            disabled={!ready}
            onPress={confirm}
          />
        </FormActions>
      </View>
    );
  }
  return (
    <>
      {(available.length > 0 || deletable) && (
        <FormActions>
          {deletable && (
            <Action
              destructive
              label="Delete"
              accessibilityLabel={`Delete (${context})`}
              disabled={busy}
              onPress={() => {
                removal.reset();
                setDeleting(true);
              }}
            />
          )}
          {actionKinds.map((kind) => {
            const label = kind === 'approve' ? approveLabel : copy.DECISIONS[kind];
            return (
              <Action
                key={kind}
                label={label}
                accessibilityLabel={`${label} (${context})`}
                primary={kind === primaryKind}
                disabled={busy}
                onPress={() => begin(kind)}
              />
            );
          })}
        </FormActions>
      )}
      {KINDS.map((kind) => {
        const recovery = decisions[kind].recovery;
        if (!recovery) return null;
        const label = `Recover ${copy.DECISIONS[kind].toLowerCase()} receipt`;
        return (
          <View key={`recover-${kind}`} style={look.list}>
            <Text style={look.muted}>
              The original decision receipt is uncertain. Recover it with the same request.
            </Text>
            <Actions>
              <Action
                label={label}
                accessibilityLabel={`${label} (${context})`}
                disabled={busy}
                onPress={() => void decisions[kind].recover()}
              />
            </Actions>
            {active !== kind && !!decisions[kind].error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {decisions[kind].error}
              </Text>
            )}
          </View>
        );
      })}
      {deleting && (
        <CustomModal
          visible
          title={`Delete ${noun}?`}
          busy={removal.isPending}
          onClose={() => setDeleting(false)}
          actions={
            <Action
              label={removal.isPending ? 'Deleting…' : 'Delete'}
              accessibilityLabel={`${removal.isPending ? 'Deleting…' : 'Delete'} (${context})`}
              destructive
              disabled={removal.isPending}
              onPress={() => removal.mutate(proposal.uuid, { onSuccess: () => setDeleting(false) })}
            />
          }
        >
          <Text style={styles.text}>This deletes the {noun} and its decisions for everyone. This can’t be undone.</Text>
          {removal.isError && (
            <Text accessibilityRole="alert" style={styles.error}>
              {failureSentence(removal.error, `The ${noun} was not deleted. Try again.`)}
            </Text>
          )}
        </CustomModal>
      )}
    </>
  );
}
