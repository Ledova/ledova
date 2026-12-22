export const SIGNUP_LOAD_FAILED = 'We could not load your details. Please try again.';

export const SIGNUP_COMPLETION_FAILED = 'Your sign-up could not be finished. Please try again.';

export const SIGNUP_NETWORK_ERROR = 'Network error. Please check your connection.';

export const COMPANY_APPROVAL_NOTICE =
  'The operator of this site approves company accounts first. To register a company, wait until yours is approved, then sign in again.';

export const COMPANY_DRAFT_ACN_NOTICE =
  'Saving these details does not reserve the ACN. It must be available when you complete signup.';

export const SIGNUP_ACCOUNT_TYPES = [
  {
    role: 'investor',
    title: 'Individual investor',
    description: 'Invest in private-company shares and track your holdings.',
  },
  {
    role: 'company',
    title: 'Company representative',
    description: 'Register your company and manage its share register.',
  },
] as const;
