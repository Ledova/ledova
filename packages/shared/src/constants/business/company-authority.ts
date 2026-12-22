import type { CompanyCapability } from '../../types';
import { TERMS_VERSION } from './terms';

export const COMPANY_AUTHORITY_DECLARATION_VERSION = '2026-10-04';

export const COMPANY_SIGNUP_DECLARATION_VERSION = TERMS_VERSION;

export const COMPANY_SIGNUP_DECLARATION = `I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version ${TERMS_VERSION}) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.`;

export const COMPANY_SIGNUP_DECLARATIONS: readonly { version: string; text: string }[] = [
  {
    version: '2026-10-14',
    text: 'I am authorised to set up and administer this company’s workspace, including managing its users, and I accept the Terms of Service (version 2026-10-14) on the company’s behalf. The company is responsible for the company and share information it provides, its ASIC filings and legal obligations.',
  },
  {
    version: '2026-11-09',
    text: 'I am authorised to set up and administer this company’s workspace, including managing its users, and I accept the Terms of Service (version 2026-11-09) on the company’s behalf. The company is responsible for the company and share information it provides, its ASIC filings and legal obligations.',
  },
  {
    version: '2026-11-15',
    text: 'I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version 2026-11-15) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.',
  },
  {
    version: '2026-11-21',
    text: 'I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version 2026-11-21) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.',
  },
  {
    version: '2026-11-22',
    text: 'I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version 2026-11-22) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.',
  },
  {
    version: '2026-12-10',
    text: 'I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version 2026-12-10) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.',
  },
  { version: COMPANY_SIGNUP_DECLARATION_VERSION, text: COMPANY_SIGNUP_DECLARATION },
];

export const COMPANY_AUTHORITY_DECLARATION =
  'I am authorised to act for this company. The company is responsible for the company and share information it provides, its ASIC filings and legal obligations.';

export const COMPANY_AUTHORITY_CAPABILITIES = [
  { value: 'admin', label: 'Manage company information and team' },
  { value: 'prepare', label: 'Prepare register changes (includes reading the register)' },
  { value: 'approve', label: 'Approve register changes (includes reading the register)' },
  { value: 'apply', label: 'Apply authorised changes (includes reading the register)' },
  { value: 'finance', label: 'Company finance (record only)' },
  { value: 'read_register', label: 'Read company register' },
] as const satisfies readonly { value: CompanyCapability; label: string }[];

export const AUTHORITY_REQUEST_TONES = new Map<string, 'waiting'>([['pending', 'waiting']]);
