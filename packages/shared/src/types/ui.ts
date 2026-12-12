import type { UserProfile } from './domain';

export interface ReviewData {
  userProfile: UserProfile | null;
}

export interface PasswordValidation {
  isValid: boolean;
  lengthValid: boolean;
  notNumeric: boolean;
}
