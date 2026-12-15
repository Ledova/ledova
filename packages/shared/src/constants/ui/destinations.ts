import type { AccountRole } from '../../types/domain/user-preferences';

export type Audience = 'everyone' | 'investing' | 'company';

export interface Destination {
  path: string;
  title: string;
  audience: Audience;
  views?: Record<string, string>;
  tasks?: Record<string, string>;
}

export const REGISTER_INTRO = {
  activity: 'Review issues, transfers, opening records and corrections.',
  issue: 'Track proposed and completed share issues.',
  transfer: 'Track transfers between shareholders.',
  corrections: 'Changes to holdings, opening records and shareholder details.',
  awards: 'Awards and vesting are separate from issued shares.',
} as const;

export const DESTINATIONS = {
  memberRecords: { path: '/member-records', title: 'My shares', audience: 'everyone' },
  home: { path: '/home', title: 'My shares', audience: 'everyone', views: { documents: 'Documents' } },
  companyClass: { path: '/company/ledger/:uuid', title: 'Share class', audience: 'everyone' },
  companyRegister: {
    path: '/company/ledger',
    title: 'Ledger',
    audience: 'everyone',
    views: {
      activity: 'Activity',
      shareholders: 'Shareholders',
      awards: 'Employee share scheme',
      documents: 'Documents',
    },
    tasks: { issue: 'Issue shares', transfer: 'Transfer shares', history: 'History', corrections: 'Corrections' },
  },
  companyRegisterSetup: { path: '/company/ledger/setup', title: 'Add share class', audience: 'everyone' },
  companyRegisterImport: {
    path: '/company/ledger/:uuid/import',
    title: 'Set up your ledger',
    audience: 'everyone',
  },
  companyRegisterTransfer: {
    path: '/company/ledger/:uuid/transfer',
    title: 'Non-paid transfer',
    audience: 'everyone',
  },
  companyRegisterParticulars: {
    path: '/company/ledger/members/:member/particulars',
    title: 'Particulars change',
    audience: 'everyone',
  },
  companyShareholder: { path: '/company/ledger/members/:member', title: 'Shareholder', audience: 'everyone' },
  companyRegisterAward: { path: '/company/ledger/:uuid/awards/:award', title: 'Employee award', audience: 'everyone' },
  company: { path: '/company', title: 'Company', audience: 'everyone' },
  companyAuthority: { path: '/company/authority', title: 'Representative authority', audience: 'company' },
  companyAuthorityRequest: {
    path: '/company/authority/requests/:uuid',
    title: 'Authority request',
    audience: 'company',
  },
  companyTeam: { path: '/company/team', title: 'Company team', audience: 'everyone' },
  certificates: { path: '/documents/certificates', title: 'Certificates', audience: 'everyone' },
  userProfile: { path: '/user-profile', title: 'Profile', audience: 'everyone' },
  settings: { path: '/settings', title: 'Settings', audience: 'everyone' },
} as const satisfies Record<string, Destination>;

export const SUPPORTING_DOCUMENTS = [
  {
    route: 'Shareholders',
    view: '#shareholders',
    label: 'Shareholders',
    detail: 'Uploaded certificates and shareholder agreements',
  },
  {
    route: 'EmployeeScheme',
    view: '#awards',
    label: 'Employee awards',
    detail: 'Award agreements and vesting documents',
  },
  { route: 'Ledger', view: '', label: 'Share classes', detail: 'Documents attached to class rights' },
] as const;

const WORKSPACE_VIEWS = {
  Profile: [
    { route: 'Settings', label: 'Profile', to: `${DESTINATIONS.settings.path}#profile` },
    { route: 'Account', label: 'Account', to: `${DESTINATIONS.settings.path}#account` },
  ],
  Access: [
    { route: 'MemberAccess', label: 'Member access', to: `${DESTINATIONS.companyRegister.path}#member-access` },
    { route: 'Team', label: 'Team', to: DESTINATIONS.companyTeam.path },
  ],
  Reports: [
    {
      route: 'InspectionCopies',
      label: 'Inspection copies',
      to: `${DESTINATIONS.companyRegister.path}#inspection-copies`,
    },
    { route: 'CompanyPack', label: 'Company pack', to: `${DESTINATIONS.companyRegister.path}#company-pack` },
  ],
} as const;

export type WorkspaceView = (typeof WORKSPACE_VIEWS)[keyof typeof WORKSPACE_VIEWS][number]['route'];

export function workspaceViews(company?: { canManage: boolean; canReadRegister: boolean } | null) {
  const read = company?.canReadRegister;
  const manage = company?.canManage;
  return {
    Profile: WORKSPACE_VIEWS.Profile,
    Access: WORKSPACE_VIEWS.Access.filter(({ route }) => manage && (route === 'Team' || read)),
    Reports: WORKSPACE_VIEWS.Reports.filter(({ route }) => read && (route === 'InspectionCopies' || manage)),
  };
}

export function workspaceGroup(company: Parameters<typeof workspaceViews>[0], current: string) {
  return Object.entries(workspaceViews(company)).find(([, items]) => items.some(({ route }) => route === current));
}

export type DestinationKey = keyof typeof DESTINATIONS;

export interface DestinationParent {
  destination: DestinationKey;
  view?: string;
  back?: false;
}

export const DESTINATION_PARENTS: Partial<Record<DestinationKey, DestinationParent>> = {
  memberRecords: { destination: 'home', back: false },
  companyClass: { destination: 'companyRegister' },
  companyRegisterSetup: { destination: 'companyRegister' },
  companyRegisterImport: { destination: 'companyRegister' },
  companyRegisterTransfer: { destination: 'companyRegister' },
  companyRegisterParticulars: { destination: 'companyRegister', view: 'shareholders' },
  companyShareholder: { destination: 'companyRegister', view: 'shareholders' },
  companyRegisterAward: { destination: 'companyRegister', view: 'awards' },
  company: { destination: 'settings' },
  companyTeam: { destination: 'settings' },
  userProfile: { destination: 'settings' },
};

const AUDIENCES_OF: Record<AccountRole, readonly Audience[]> = {
  investor: ['everyone', 'investing'],
  company: ['everyone', 'company'],
  both: ['everyone', 'investing', 'company'],
};

export function canOpen(role: AccountRole, audience: Audience): boolean {
  return Object.prototype.hasOwnProperty.call(AUDIENCES_OF, role)
    ? AUDIENCES_OF[role].includes(audience)
    : audience === 'everyone';
}

export function landingFor(role: AccountRole): string {
  return canOpen(role, 'company') ? DESTINATIONS.companyRegister.path : DESTINATIONS.home.path;
}
