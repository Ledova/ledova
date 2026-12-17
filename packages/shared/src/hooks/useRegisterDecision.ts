import { REGISTER_ALLOTMENT_COPY, REGISTER_ALLOTMENT_UNMET_COPY } from '../constants/business/register-allotments';
import {
  previewRegisterAllotmentDecision,
  decideRegisterAllotment,
  deleteRegisterAllotment,
} from '../services/register-allotments';
import { isRegisterAllotmentDecisionReceipt } from '../utils/register-allotments';
import type { RegisterAllotment, RegisterAllotmentDecisionPreview } from '../types';
import { useEffect, useRef, useState } from 'react';
import { useMountedRef } from './useMountedRef';
import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { REGISTER_IMPORT_COPY, REGISTER_IMPORT_UNMET_COPY } from '../constants/business/register-imports';
import { REGISTER_GRANT_COPY, REGISTER_GRANT_UNMET_COPY } from '../constants/business/register-grants';
import { REGISTER_TRANSFER_COPY, REGISTER_TRANSFER_UNMET_COPY } from '../constants/business/register-transfers';
import {
  decideRegisterTransfer,
  deleteRegisterTransfer,
  previewRegisterTransferDecision,
} from '../services/register-transfers';
import { decideRegisterGrant, deleteRegisterGrant, previewRegisterGrantDecision } from '../services/register-grants';
import {
  decideRegisterImport,
  deleteRegisterImport,
  previewRegisterImportDecision,
} from '../services/register-imports';
import type {
  RegisterDecideRequest,
  RegisterDecisionKind,
  RegisterDecisionRequest,
  RegisterImport,
  RegisterImportDecisionPreview,
  RegisterGrant,
  RegisterGrantDecisionPreview,
  RegisterTransfer,
  RegisterTransferDecisionPreview,
} from '../types';
import { failureStatus, createUserFriendlyError, refusalSentence, failureSentence } from '../utils/errors';
import { isRegisterDecisionReceipt, type RegisterSteps } from '../utils/register-commands';
import { isRegisterGrantDecisionReceipt } from '../utils/register-grants';
import { isRegisterTransferDecisionReceipt } from '../utils/register-transfers';
import { useApiClient } from './useApiClient';

type DecisionPreview = { previewDigest: string; canDecide: boolean };

export type RegisterDecisionFamily<Proposal, Preview extends DecisionPreview> = {
  request?: (data: RegisterDecisionRequest) => RegisterDecisionRequest;
  preview: (
    apiClient: AxiosInstance,
    uuid: string,
    data: RegisterDecisionRequest,
    config?: AxiosRequestConfig,
  ) => Promise<{ data: Preview }>;
  decide: (
    apiClient: AxiosInstance,
    uuid: string,
    data: RegisterDecideRequest,
    config?: AxiosRequestConfig,
  ) => Promise<{ data: Proposal }>;
  remove: (apiClient: AxiosInstance, uuid: string, config?: AxiosRequestConfig) => Promise<{ status: number }>;
  isReceipt: (proposal: Proposal, uuid: string, request: RegisterDecideRequest, preview?: Preview) => boolean;
  unmet: Record<string, string>;
  copy: { PREVIEW_FAILED: string; DECIDE_FAILED: string; DECISION_RECEIPT_FAILED: string };
};

export const REGISTER_IMPORT_DECISIONS: RegisterDecisionFamily<RegisterImport, RegisterImportDecisionPreview> = {
  preview: previewRegisterImportDecision,
  decide: decideRegisterImport,
  remove: deleteRegisterImport,
  isReceipt: isRegisterDecisionReceipt,
  unmet: REGISTER_IMPORT_UNMET_COPY,
  copy: REGISTER_IMPORT_COPY,
};

const REGISTER_ALLOTMENT_DECISIONS: RegisterDecisionFamily<RegisterAllotment, RegisterAllotmentDecisionPreview> = {
  preview: previewRegisterAllotmentDecision,
  decide: decideRegisterAllotment,
  remove: deleteRegisterAllotment,
  isReceipt: isRegisterAllotmentDecisionReceipt,
  unmet: REGISTER_ALLOTMENT_UNMET_COPY,
  copy: REGISTER_ALLOTMENT_COPY,
};

const REGISTER_GRANT_DECISIONS: RegisterDecisionFamily<RegisterGrant, RegisterGrantDecisionPreview> = {
  preview: previewRegisterGrantDecision,
  decide: decideRegisterGrant,
  remove: deleteRegisterGrant,
  isReceipt: isRegisterGrantDecisionReceipt,
  unmet: REGISTER_GRANT_UNMET_COPY,
  copy: REGISTER_GRANT_COPY,
};

export function grantDecisions(
  stage: RegisterGrant['stage'],
  steps: RegisterSteps,
  guard?: (kind: RegisterDecisionKind) => void,
) {
  const applyAppointment = stage === 'submitted' && steps.approve ? steps.apply?.uuid : undefined;
  const family: RegisterDecisionFamily<RegisterGrant, RegisterGrantDecisionPreview> = {
    ...REGISTER_GRANT_DECISIONS,
    request: (request) =>
      applyAppointment && request.kind === 'approve' ? { ...request, completeIssue: true, applyAppointment } : request,
  };
  return {
    family,
    combined: !!applyAppointment,
    steps: stage === 'approved' ? { ...steps, approve: undefined } : { ...steps, apply: undefined },
    labels: {
      approve: applyAppointment ? 'Approve and issue' : 'Approve',
      apply: 'Record issue',
      reject: 'Reject issue',
    },
    newEffectGuard: (kind: RegisterDecisionKind) => {
      guard?.(kind);
      if (applyAppointment && kind === 'approve') guard?.('apply');
    },
  };
}

export function allotmentDecisions(steps: RegisterSteps, onEffect: (kind: RegisterDecisionKind) => void) {
  const family: RegisterDecisionFamily<RegisterAllotment, RegisterAllotmentDecisionPreview> = {
    ...REGISTER_ALLOTMENT_DECISIONS,
    request: (request) =>
      request.kind === 'approve'
        ? { ...request, completeIssue: true, applyAppointment: steps.apply?.uuid ?? request.appointment }
        : request,
  };
  return {
    family,
    steps: { ...steps, apply: undefined },
    guard: (kind: RegisterDecisionKind) => {
      onEffect(kind);
      if (kind === 'approve') {
        if (!steps.apply) throw new Error('Company authority to record share issues is required.');
        onEffect('apply');
      }
    },
  };
}

const REGISTER_TRANSFER_DECISIONS: RegisterDecisionFamily<RegisterTransfer, RegisterTransferDecisionPreview> = {
  preview: previewRegisterTransferDecision,
  decide: decideRegisterTransfer,
  remove: deleteRegisterTransfer,
  isReceipt: isRegisterTransferDecisionReceipt,
  unmet: REGISTER_TRANSFER_UNMET_COPY,
  copy: REGISTER_TRANSFER_COPY,
};

export function transferDecisions(steps: RegisterSteps, guard: () => void) {
  const family: RegisterDecisionFamily<RegisterTransfer, RegisterTransferDecisionPreview> = {
    ...REGISTER_TRANSFER_DECISIONS,
    request: (request) =>
      request.kind === 'approve'
        ? { ...request, completeTransfer: true, applyAppointment: steps.apply?.uuid ?? request.appointment }
        : request,
  };
  return {
    family,
    steps: { ...steps, apply: undefined },
    guard: (kind: RegisterDecisionKind) => {
      guard();
      if (kind === 'approve' && !steps.apply)
        throw new Error('Company authority to record share transfers is required.');
    },
  };
}

type RegisterDecisionTarget<Preview> = {
  uuid: string;
  signature: string;
  request: RegisterDecideRequest;
  preview: Preview;
};

type RegisterDecisionOptions<Proposal> = {
  appointment: string | undefined;
  newKey: () => string;
  guard: () => void;
  newEffectGuard?: () => void;
  requestConfig?: () => AxiosRequestConfig;
  onDecided: (proposal: Proposal) => Promise<unknown> | void;
  onRefused?: () => Promise<unknown> | void;
};

export function useRegisterDecision<Proposal, Preview extends DecisionPreview>(
  family: RegisterDecisionFamily<Proposal, Preview>,
  proposal: { uuid: string } | undefined,
  options: RegisterDecisionOptions<Proposal>,
) {
  const apiClient = useApiClient();
  const mounted = useMountedRef();
  const pending = useRef(false);
  const confirmation = useRef<RegisterDecisionTarget<Preview> | null>(null);
  const retry = useRef<RegisterDecisionTarget<Preview> | null>(null);
  const [target, setTarget] = useState<RegisterDecisionTarget<Preview> | null>(null);
  const [recovery, setRecovery] = useState<RegisterDecisionTarget<Preview> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(
    () => () => {
      confirmation.current = null;
      retry.current = null;
    },
    [],
  );
  const settle = (next: RegisterDecisionTarget<Preview> | null) => {
    confirmation.current = next;
    if (mounted.current) setTarget(next);
  };
  const guardNewEffect = options.newEffectGuard
    ? () => {
        options.guard();
        options.newEffectGuard!();
      }
    : options.guard;
  const requestFor = (appointment: string, kind: RegisterDecisionKind, reason = '') => {
    const base = { appointment, kind, reason };
    return family.request?.(base) ?? base;
  };
  const current =
    !!target &&
    proposal?.uuid === target.uuid &&
    !!options.appointment &&
    target.signature === JSON.stringify(requestFor(options.appointment, target.request.kind, target.request.reason));
  const open = async (kind: RegisterDecisionKind, reason = '') => {
    if (pending.current) return;
    if (retry.current) {
      settle(retry.current);
      return;
    }
    if (!proposal || !options.appointment) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    settle(null);
    let refused = false;
    try {
      guardNewEffect();
      const request = requestFor(options.appointment, kind, reason);
      const response = await family.preview(apiClient, proposal.uuid, request, {
        ...(options.requestConfig?.() ?? {}),
        ledovaSubmissionGuard: guardNewEffect,
      });
      guardNewEffect();
      if (!/^[0-9a-f]{64}$/.test(response.data.previewDigest))
        throw createUserFriendlyError(family.copy.PREVIEW_FAILED);
      const signature = JSON.stringify(request);
      const key = options.newKey();
      settle({
        uuid: proposal.uuid,
        signature,
        preview: response.data,
        request: { ...request, idempotencyKey: key, previewDigest: response.data.previewDigest, confirmation: true },
      });
    } catch (failure) {
      if (mounted.current) setError(failureSentence(failure, family.copy.PREVIEW_FAILED));
      const status = failureStatus(failure);
      refused = status === 400 || status === 404;
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
    if (refused) await options.onRefused?.();
  };
  const retain = (current: RegisterDecisionTarget<Preview> | null) => {
    retry.current = current;
    if (mounted.current) setRecovery(current);
  };
  const dispatch = async (current: RegisterDecisionTarget<Preview>, recovering = false) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const dispatchGuard = recovering ? options.guard : guardNewEffect;
      dispatchGuard();
      retain(current);
      const response = await family.decide(apiClient, current.uuid, current.request, {
        ...(options.requestConfig?.() ?? {}),
        ledovaSubmissionGuard: dispatchGuard,
      });
      options.guard();
      if (!family.isReceipt(response.data, current.uuid, current.request, current.preview))
        throw createUserFriendlyError(family.copy.DECISION_RECEIPT_FAILED);
      retain(null);
      settle(null);
      await options.onDecided(response.data);
    } catch (failure) {
      const status = failureStatus(failure);
      if (status === 400 || status === 409) retain(null);
      settle(null);
      if (mounted.current)
        setError(
          refusalSentence(failure, family.unmet, family.copy.DECIDE_FAILED) ??
            failureSentence(failure, family.copy.DECIDE_FAILED),
        );
      if (status === 400 || status === 404 || status === 409) await options.onRefused?.();
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const confirm = async () => {
    if (current && target === confirmation.current && target.preview.canDecide) await dispatch(target);
  };
  const recover = async () => {
    if (retry.current) await dispatch(retry.current, true);
  };
  return {
    target,
    current,
    busy,
    error,
    open,
    confirm,
    recovery,
    recover,
    cancel: () => {
      if (!pending.current) settle(null);
    },
  };
}
