export const SIGNUP_LOAD_FAILED = 'We could not load your details. Please try again.';

export const SIGNUP_COMPLETION_FAILED = 'Your sign-up could not be finished. Please try again.';

export const SIGNUP_NETWORK_ERROR = 'Network error. Please check your connection.';

export const SIGNUP_INVITE_ONLY_NOTICE =
  'Sign-up here is by invitation. Use the email address your invitation was sent to.';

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
