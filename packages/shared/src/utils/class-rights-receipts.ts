import type { ClassRightsDocument, ClassRightsRequest, ClassRightsRevision } from '../types';
import { isRightsAttributes, sameRightsAttributes } from './class-rights';
import { isUuid } from './validation';

export type ClassRightsTarget = {
  token: string;
  company: string;
  appointment: string;
  previousRevision: number;
};

export type ClassRightsPending = {
  target: ClassRightsTarget;
  request: ClassRightsRequest;
  documents: ClassRightsDocument[];
};

export function isDocument(document: ClassRightsDocument, company: string) {
  return (
    !!document &&
    document.company === company &&
    isUuid(document.evidence) &&
    document.providedBy === 'company' &&
    document.documentType === 'class_rights' &&
    typeof document.name === 'string' &&
    !!document.name.trim() &&
    Number.isSafeInteger(document.fileSize) &&
    document.fileSize > 0 &&
    typeof document.mimeType === 'string' &&
    !!document.mimeType.trim() &&
    /^[0-9a-f]{64}$/.test(document.sha256)
  );
}

function matchesDocument(actual: ClassRightsDocument, expected: ClassRightsDocument) {
  return (
    actual.evidence === expected.evidence &&
    actual.company === expected.company &&
    actual.name === expected.name &&
    actual.fileSize === expected.fileSize &&
    actual.mimeType === expected.mimeType &&
    actual.sha256 === expected.sha256 &&
    actual.documentType === expected.documentType &&
    actual.providedBy === expected.providedBy
  );
}

export function matchesReceipt(receipt: ClassRightsRevision, { target, request, documents }: ClassRightsPending) {
  return (
    receipt.token === target.token &&
    receipt.idempotencyKey === request.idempotencyKey &&
    receipt.appointment === request.appointment &&
    receipt.revision === request.previousRevision + 1 &&
    receipt.summary === request.summary &&
    receipt.effectiveDate === (request.effectiveDate ?? null) &&
    isRightsAttributes(receipt.attributes) &&
    sameRightsAttributes(receipt.attributes, request.attributes ?? {}) &&
    receipt.documentReference === (request.documentReference ?? '') &&
    Array.isArray(receipt.documents) &&
    receipt.documents.length === documents.length &&
    receipt.documents.every((document, index) => {
      const expected = documents[index];
      return !!expected && matchesDocument(document, expected);
    })
  );
}
