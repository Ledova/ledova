import type { ClassRightsDocument, PasswordValidation } from '../types';

export function validatePassword(password: string): PasswordValidation {
  const lengthValid = password.length >= 8;
  const notNumeric = !/^\d+$/.test(password);
  return { isValid: lengthValid && notNumeric, lengthValid, notNumeric };
}

export const PASSWORD_PROBLEMS = {
  CURRENT: 'Enter your current password.',
  LENGTH: 'Use at least 8 characters for the new password.',
  NUMERIC: 'Use letters or symbols as well as numbers in the new password.',
  MATCH: 'The new passwords do not match.',
} as const;

export function newPasswordProblem(password: string): string | null {
  const { lengthValid, notNumeric } = validatePassword(password);
  return !lengthValid ? PASSWORD_PROBLEMS.LENGTH : !notNumeric ? PASSWORD_PROBLEMS.NUMERIC : null;
}

export function changePasswordProblems(current: string, next: string, confirm: string) {
  return {
    currentPassword: !current && PASSWORD_PROBLEMS.CURRENT,
    newPassword: newPasswordProblem(next),
    newPasswordConfirm: next !== confirm && PASSWORD_PROBLEMS.MATCH,
  };
}

export function formatVerificationToken(token: string): string {
  return token.trim().replace(/[^0-9]/g, '');
}

export function isValidFullName(fullName: string): boolean {
  return fullName.trim().split(/\s+/).length >= 2;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export const isSha256Hex = (value: unknown): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

export function isRetainedDocument(document: Partial<ClassRightsDocument>, company: string, documentType: string) {
  return (
    document.company === company &&
    document.documentType === documentType &&
    document.providedBy === 'company' &&
    typeof document.name === 'string' &&
    !!document.name.trim() &&
    typeof document.fileSize === 'number' &&
    Number.isSafeInteger(document.fileSize) &&
    document.fileSize > 0 &&
    typeof document.mimeType === 'string' &&
    !!document.mimeType.trim() &&
    isSha256Hex(document.sha256)
  );
}
