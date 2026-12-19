import type { Company, CompanyFormData, CompanyRegistration, CompanyType, FormErrors } from '../types';
import { isValidFullName } from './validation';

const initialFormData: CompanyFormData = {
  name: '',
  tradingName: '',
  companyType: 'pty',
  acn: '',
  abn: '',
};

export const COMPANY_REGISTRATION_FIELDS = Object.keys(initialFormData) as (keyof CompanyFormData)[];

export function initialCompanyForm(): CompanyFormData {
  return { ...initialFormData };
}

export function companyFormFromDetail(
  detail: Pick<Company, 'name' | 'tradingName' | 'companyType' | 'acn' | 'abn'>,
): CompanyFormData {
  return {
    name: detail.name || '',
    tradingName: detail.tradingName || '',
    companyType: detail.companyType || 'pty',
    acn: detail.acn || '',
    abn: detail.abn || '',
  };
}

function companyNumberDigits(value: string): string {
  return value.replace(/\s/g, '');
}

export function companyFormErrors(form: CompanyFormData): FormErrors {
  const newErrors: FormErrors = {};

  if (!form.name.trim()) {
    newErrors.name = ['Company name is required'];
  }

  const acnDigits = companyNumberDigits(form.acn);
  if (!acnDigits) {
    newErrors.acn = ['ACN is required'];
  } else if (acnDigits.length !== 9) {
    newErrors.acn = ['ACN must be exactly 9 digits'];
  } else if (!/^\d+$/.test(acnDigits)) {
    newErrors.acn = ['ACN must contain only numbers'];
  }

  const abnDigits = companyNumberDigits(form.abn);
  if (abnDigits && abnDigits.length !== 11) {
    newErrors.abn = ['ABN must be exactly 11 digits'];
  } else if (abnDigits && !/^\d+$/.test(abnDigits)) {
    newErrors.abn = ['ABN must contain only numbers'];
  }

  return newErrors;
}

export function companyProfileError(fullName: string): string | null {
  return isValidFullName(fullName)
    ? null
    : 'Please ensure your full name (first and last) is set in your profile before registering a company.';
}

export function companyRegistrationDetails(form: CompanyFormData, includeCleared = false) {
  const cleared = includeCleared ? '' : undefined;
  return {
    name: form.name,
    tradingName: form.tradingName || cleared,
    companyType: form.companyType as CompanyType,
    acn: companyNumberDigits(form.acn),
    abn: form.abn ? companyNumberDigits(form.abn) : cleared,
  };
}

export function companyRegistrationRequest(form: CompanyFormData, fullName: string): CompanyRegistration {
  const nameParts = fullName.trim().split(/\s+/);
  return {
    ...companyRegistrationDetails(form),
    primaryContact: {
      firstName: nameParts[0] || '',
      lastName: nameParts.slice(1).join(' ') || '',
    },
  };
}
