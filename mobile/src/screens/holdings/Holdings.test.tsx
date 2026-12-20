import { SettingsScreen } from '../settings';
import { usePreventRemove } from '@react-navigation/native';
import {
  ApiClientProvider,
  AUTH_QUERY_KEY,
  COMPANY_AUTHORITY_DECLARATION,
  COMPANY_AUTHORITY_DECLARATION_VERSION,
  COMPANY_ENDPOINTS,
  COMPANY_SIGNUP_DECLARATION,
  COMPANY_SIGNUP_DECLARATION_VERSION,
  COMPANY_TOKEN_ENDPOINTS as URLS,
  REGISTER_ALLOTMENT_COPY,
  REGISTER_AWARD_COPY,
  REGISTER_GRANT_COPY,
  REGISTER_IMPORT_COPY,
  REGISTER_TRANSFER_COPY,
  USER_PREFERENCES_QUERY_KEY,
  USER_PROFILE_ENDPOINTS,
  formatDate,
  formatShortDate,
  memberDocumentsKey,
  importsKey,
  grantsKey,
  ownAppointmentsKey,
  ownershipCompaniesKey,
  registerClassesKey,
  sydneyToday,
  shareClassKey,
  classRightsKey,
  utcToday,
  type ClassRightsRequest,
  type ClassRightsRevision,
  type CompanyAuthorityRequest,
  type CompanyTeamAppointment,
  type OwnCompanyAppointment,
  type OwnMemberRecord,
  type OrderSubmissionOwner,
  type MemberInvitationCreate,
  type RegisterAllotment,
  type RegisterAllotmentDecideRequest,
  type RegisterAllotmentDecisionRequest,
  type RegisterAllotmentPreparation,
  type RegisterAward,
  type RegisterAwardPreparation,
  type RegisterAwardVesting,
  type RegisterAwardVestingPreparation,
  type RegisterDecideRequest,
  type RegisterEntry,
  type RegisterGrant,
  type RegisterGrantDecideRequest,
  type RegisterGrantDecisionRequest,
  type RegisterGrantPreparation,
  type RegisterImport,
  type RegisterImportPreparation,
  type RegisterMemberDocumentRequest,
  type RegisterMemberDocument,
  type RegisterParticularsChange,
  type RegisterTransfer,
  type RegisterTransferDecideRequest,
  type RegisterTransferDecisionRequest,
  type RegisterTransferPreparation,
  type TokenCreate,
} from '@ledova/shared';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react-native';
import { useState } from 'react';
import type { AxiosInstance } from 'axios';
import { File, type PickSingleFileResult } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { MemberRecordsProvider } from '../../contexts';
import { AppMenu } from '../../navigation/AppMenu';
import { apiClient } from '../../services/apiClient';
import { getSessionEpoch, invalidateSessionScope } from '../../services/sessionScope';
import { FileField } from '../../components/Field';
import { useRetainedScope } from '../../hooks/useRetainedScope';
import type { PickedDocument } from '../../services/documentCopies';
import {
  REGISTER,
  awardFrom,
  grantFrom,
  vestingFrom,
} from '../../../../packages/shared/tests/fixtures/employee-awards';
import {
  allotmentDecision,
  allotmentFrom,
  allotmentPreview,
} from '../../../../packages/shared/tests/fixtures/external-allotments';
import { MEMBER_CODE, MEMBER_ENTRY, MEMBER_RECORD } from '../../../../packages/shared/tests/fixtures/member-access';
import { TRANSFER } from '../../../../packages/shared/tests/fixtures/register-transfers';
import { destinationOf } from '../../components/notifications/NotificationsPanel';
import { CertificatesScreen } from '../documents/CertificatesScreen';
import { CompanyPackScreen } from '../documents/CompanyPackScreen';
import { InspectionCopiesScreen } from '../documents/InspectionCopiesScreen';
import { ActivityScreen } from '../ledger/ActivityScreen';
import { CorrectionsScreen } from '../ledger/CorrectionsScreen';
import { IssueSharesScreen } from '../ledger/IssueSharesScreen';
import { LedgerScreen } from '../ledger/LedgerScreen';
import { ShareClassScreen } from '../ledger/ShareClassScreen';
import { TransferPreparationScreen } from '../ledger/TransferPreparationScreen';
import { TransferSharesScreen } from '../ledger/TransferSharesScreen';
import { AuthorityRequestScreen } from '../settings/AuthorityRequestScreen';
import { AuthorityScreen } from '../settings/AuthorityScreen';
import { YourAppointments } from '../settings/Appointments';
import { TeamScreen } from '../settings/TeamScreen';
import { EmployeeAwardScreen } from '../shareholders/EmployeeAwardScreen';
import { EmployeeSchemeScreen } from '../shareholders/EmployeeSchemeScreen';
import { MemberAccessScreen } from '../shareholders/MemberAccessScreen';
import { ShareholderScreen } from '../shareholders/ShareholderScreen';
import { ShareholdersScreen } from '../shareholders/ShareholdersScreen';
import { DashboardScreen } from './DashboardScreen';
import { InvitationScreen } from './InvitationScreen';

const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
const mockDeletedCopies = jest.fn<void, [string]>();
const mockMissingCopies = new Set<string>();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    popTo: mockNavigate,
    replace: mockNavigate,
    getState: () => ({ routes: [] }),
    setOptions: jest.fn(),
    setParams: mockSetParams,
  }),
  useIsFocused: () => true,
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
}));
jest.mock('../../components/AnchoredPanel', () => ({
  ...jest.requireActual('../../components/AnchoredPanel'),
  useAnchor: () => (button: unknown, open: (anchor: { top: number; right: number }) => void) =>
    button && open({ top: 0, right: 0 }),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-crypto', () => {
  let count = 0;
  return { randomUUID: () => `00000000-0000-4000-8000-${String((count += 1)).padStart(12, '0')}` };
});
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    exists = false;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
    }
    list() {
      return [];
    }
  }
  class File extends Directory {
    static pickFileAsync = jest.fn(async () => {
      const file = new File('file:///cache/picked/synthetic.pdf');
      mockMissingCopies.delete(file.uri);
      return { result: file, canceled: false };
    });
    get type() {
      return this.uri.endsWith('.txt') ? 'text/plain' : 'application/pdf';
    }
    size = 4;
    get name() {
      return this.uri.split('/').pop() ?? '';
    }
    create() {}
    writeSync() {}
    info() {
      return { exists: !mockMissingCopies.has(this.uri) };
    }
    delete() {
      mockDeletedCopies(this.uri);
      mockMissingCopies.add(this.uri);
    }
  }
  return { Directory, File, Paths: { cache: new Directory('file:///cache'), document: new Directory('file:///docs') } };
});
jest.mock('../../services/apiClient', () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
const api = {
  get: jest.mocked(apiClient.get),
  post: jest.mocked(apiClient.post),
  patch: jest.mocked(apiClient.patch),
  delete: jest.mocked(apiClient.delete),
};
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: 0 } },
});
const page = (results: unknown[]) => ({ data: { results, next: null, count: results.length } });
const OTHER_CODE = 'B'.repeat(43);
const PROFILE = {
  uuid: 'profile-one',
  email: 'member@example.test',
  fullName: 'Synthetic Profile Person',
  residentialAddress: 'Synthetic personal address',
  dateJoined: '2026-10-01T00:00:00Z',
  lastLogin: '2026-10-30T00:00:00Z',
};
const OTHER_MEMBER = '25252525-2525-4525-8525-252525252525';
const PAST_RECORD = {
  ...MEMBER_RECORD,
  uuid: '13131313-1313-4313-8313-131313131313',
  company: { uuid: '14141414-1414-4414-8414-141414141414', name: 'Alpha Former Company', acn: '987654321' },
  member: '15151515-1515-4515-8515-151515151515',
  classes: [
    { ...MEMBER_RECORD.classes[0], uuid: '16161616-1616-4616-8616-161616161616', shares: '0', ceasedOn: '2026-03-31' },
  ],
  awards: [],
};
const OWNED_RECORD = {
  ...MEMBER_RECORD,
  ownership: {
    company: MEMBER_RECORD.company.uuid,
    companyName: MEMBER_RECORD.company.name,
    asAt: '2026-10-31T00:00:00Z',
    complete: true,
    issuedSupply: '40',
    totalHolders: 3,
    classes: [
      {
        uuid: MEMBER_RECORD.classes[0].uuid,
        name: MEMBER_RECORD.classes[0].name,
        symbol: MEMBER_RECORD.classes[0].symbol,
        tokenType: 'ordinary',
        issuedSupply: '40',
        initialized: true,
        totalHolders: 3,
        ownShares: '10',
        recordedAt: '2026-10-30T00:00:00Z',
        sequence: 1,
      },
    ],
  },
};
const ADMINISTERED = {
  uuid: '26262626-2626-4626-8626-262626262626',
  name: 'Synthetic Administered Company',
  isOwner: true,
  status: 'active',
  administrativeAccess: { capabilities: ['admin'], draftSetup: false },
};
const COMPANY_DETAILS = {
  ...ADMINISTERED,
  statusDisplay: 'Active',
  tradingName: '',
  companyType: 'pty',
  companyTypeDisplay: 'Proprietary limited',
  acn: '992000021',
  abn: '',
  email: 'company@example.test',
  phone: '',
  addressLine1: '1 Synthetic Street',
  addressLine2: '',
  city: 'Sydney',
  state: 'NSW',
  postcode: '2000',
  country: 'Australia',
  shareOwnershipWithMembers: false,
};
const FOUNDERS = { uuid: '27272727-2727-4727-8727-272727272727', name: 'Founders', symbol: 'FND' };
const ELSEWHERE = { uuid: '41414141-4141-4141-8141-414141414141', name: 'Elsewhere', symbol: 'ELS' };
const ELSEWHERE_COMPANY = '42424242-4242-4242-8242-424242424242';
const HOLDERS = Array.from({ length: 26 }, (_, index) => ({
  member: `holder-${index + 1}`,
  name: `Synthetic Holder ${index + 1}`,
  balance: index === 0 ? '5' : '1',
  percentage: '0',
}));
const SPLIT_HOLDERS = [
  { member: 'split-a', name: 'Synthetic Split A', balance: '65', percentage: '65' },
  { member: 'split-b', name: 'Synthetic Split B', balance: '35', percentage: '35' },
];
const HOLDER_A = {
  member: '35353535-3535-4535-8535-353535353535',
  name: 'Synthetic Holder A',
  balance: '5',
  percentage: 62.5,
  enteredOn: '2026-10-26',
  holderType: 'member' as const,
  identitySource: 'recorded',
  shareClass: FOUNDERS.uuid,
  source: 'register',
};
const HOLDER_B = { ...HOLDER_A, member: '36363636-3636-4636-8636-363636363636', name: 'Synthetic Holder B' };
const LINK = {
  uuid: '37373737-3737-4737-8737-373737373737',
  company: ADMINISTERED.uuid,
  member: HOLDER_A.member,
  acceptedEmail: 'holder-a@example.test',
  createdAt: '2026-10-27T00:00:00Z',
  current: true,
  invitation: '38383838-3838-4838-8838-383838383838',
  user: 2,
  userAccount: '39393939-3939-4939-8939-393939393939',
};
const LINKS = [
  LINK,
  {
    ...LINK,
    uuid: '40404040-4040-4040-8040-404040404040',
    member: HOLDER_B.member,
    acceptedEmail: 'holder-b@example.test',
  },
];
const APPOINTMENTS = '/api/v1/company-authority/appointments/';
const TEAM_INVITATIONS = '/api/v1/company-authority/invitations/';
const ADMINISTRATION: OwnCompanyAppointment = {
  uuid: '28282828-2828-4828-8828-282828282828',
  company: ADMINISTERED.uuid,
  companyName: ADMINISTERED.name,
  companyStatus: 'active',
  companyStatusDisplay: 'Active',
  capabilities: ['admin'],
  delegatableCapabilities: [],
  status: 'active',
  isEffective: true,
  revocationBlockedReason: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: '2026-10-01T00:00:00Z',
  source: 'initial',
  declarationText: COMPANY_SIGNUP_DECLARATION,
  declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION,
  signupTerms: null,
};
const READER: CompanyTeamAppointment = {
  uuid: '29292929-2929-4929-8929-292929292929',
  company: ADMINISTERED.uuid,
  name: 'Synthetic Register Reader',
  email: 'reader@example.test',
  capabilities: ['read_register'],
  delegatableCapabilities: [],
  status: 'active',
  isEffective: true,
  revocationBlockedReason: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: '2026-10-20T00:00:00Z',
  source: 'invitation',
};
const REVOKED = { status: 'revoked' as const, revokedAt: '2026-11-03T00:00:00Z', isEffective: false };
const AUTHORITY_REQUESTS = '/api/v1/company-authority/requests/';
const IDENTITY = { name: ADMINISTERED.name, acn: '992000021', abn: '', companyType: 'pty' as const };
const PERSON = { userId: 1, profileUuid: 'profile-one', email: PROFILE.email, fullName: PROFILE.fullName };
const ADMITTED: CompanyAuthorityRequest = {
  uuid: '30303030-3030-4030-8030-303030303030',
  company: ADMINISTERED.uuid,
  requesterProfile: 'profile-one',
  idempotencyKey: '31313131-3131-4131-8131-313131313131',
  purpose: 'initial',
  companyIdentityRaw: IDENTITY,
  companyIdentity: IDENTITY,
  personIdentityRaw: PERSON,
  personIdentity: PERSON,
  requestedCapabilities: ['admin'],
  delegatableCapabilities: [],
  requestedExpiresAt: null,
  originalFilename: '',
  fileSize: 0,
  mimeType: '',
  fileSha256: '',
  requestDigest: 'synthetic-digest',
  createdAt: '2026-10-27T00:00:00Z',
  fileUrl: null,
  status: 'admitted',
  withdrawnAt: null,
  verificationStatus: 'self_declared',
  verificationMessage: 'Authorisation declared by the company representative.',
  appointment: {
    uuid: '32323232-3232-4232-8232-323232323232',
    capabilities: ['admin'],
    delegatableCapabilities: [],
    expiresAt: null,
    createdAt: '2026-10-27T00:00:00Z',
    revokedAt: null,
    status: 'active',
    isEffective: true,
    revocationBlockedReason: null,
    declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION,
    declarationText: COMPANY_SIGNUP_DECLARATION,
  },
};
const PENDING: CompanyAuthorityRequest = {
  ...ADMITTED,
  uuid: '33333333-3333-4333-8333-333333333333',
  companyIdentityRaw: { ...IDENTITY, name: 'Synthetic Draft Company' },
  status: 'pending',
  verificationStatus: 'unavailable',
  appointment: null,
};
const CERTIFIED: RegisterEntry = {
  uuid: '34343434-3434-4434-8434-343434343434',
  sequence: 13,
  kind: 'issue',
  companyEventOn: '2026-10-26',
  effectiveOn: '2026-10-26',
  recordedAt: '2026-10-26T00:00:00Z',
  corrects: null,
  correctedBy: null,
  deletable: true,
  changes: [{ member: 'holder-1', name: 'Synthetic Holder 1', shares: '5' }],
};
const DIGEST = 'b'.repeat(64);
const OPENING: RegisterImport = {
  uuid: '49494949-4949-4949-8949-494949494949',
  company: ADMINISTERED.uuid,
  token: FOUNDERS.uuid,
  asAt: '2026-10-26',
  members: [
    {
      member: HOLDER_A.member,
      name: HOLDER_A.name,
      residentialAddress: `${HOLDER_A.name} address`,
      shares: '5',
      enteredOn: '2026-10-26',
      amountPaid: null,
    },
  ],
  formerMembers: [],
  approvingDirector: 'Synthetic Director',
  authority: 'director_resolution',
  authorityReference: 'Synthetic opening minute',
  reason: 'Opening records',
  sourceReference: '',
  sourceConfirmed: false,
  sourceDocument: null,
  registerEvidence: null,
  registerSequence: null,
  asicDocument: null,
  asicEvidence: null,
  asicFingerprint: '',
  asicIssuedTotal: null,
  asicMemberCount: null,
  asicSnapshot: {},
  correctionAllowed: false,
  correctionOf: null,
  decisions: [],
  evidenceFingerprint: '',
  evidenceSnapshot: {},
  preparedByName: 'Synthetic Preparer',
  preparingAppointment: ADMINISTRATION.uuid,
  providedBy: 'company',
  rejectionReason: '',
  reviewedAt: null,
  reviewedBy: null,
  status: 'submitted',
  stage: 'submitted',
  submittedBy: 1,
  createdAt: '2026-10-26T00:00:00Z',
};
const PREFERENCE = { uuid: '53535353-5353-4353-8353-535353535353', name: 'Preference shares', symbol: 'PRF' };
const importFrom = ({
  operationId,
  tokenId,
  appointment,
  members,
  registerEvidence,
  asicEvidence,
  asicIssuedTotal,
  asicMemberCount,
  correctionOf,
  ...request
}: RegisterImportPreparation): RegisterImport => ({
  ...OPENING,
  ...request,
  uuid: operationId,
  token: tokenId,
  preparingAppointment: appointment,
  members: members.map(({ documents, ...member }) => ({
    ...member,
    amountPaid: null,
    ...(documents && {
      documents: documents.map((document) => ({
        ...document,
        snapshot: {
          evidence: document.evidence,
          company: ADMINISTERED.uuid,
          documentType: 'supporting',
          providedBy: 'company',
          name: 'synthetic.pdf',
          fileSize: 4,
          mimeType: 'application/pdf',
          sha256: 'a'.repeat(64),
        },
      })),
    }),
  })),
  registerEvidence: registerEvidence ?? null,
  asicEvidence: asicEvidence ?? null,
  asicIssuedTotal: asicIssuedTotal ?? null,
  asicMemberCount: asicMemberCount ?? null,
  correctionOf: correctionOf ?? null,
  authority: 'company_records',
  authorityReference: request.sourceReference,
  approvingDirector: '',
  createdAt: '2026-11-04T08:00:00Z',
});
const PARTICULARS_EDIT: RegisterParticularsChange = {
  uuid: '50505050-5050-4050-8050-505050505050',
  company: ADMINISTERED.uuid,
  member: HOLDER_A.member,
  name: HOLDER_A.name,
  residentialAddress: `${HOLDER_A.name} new address`,
  asAt: '2026-10-28',
  reason: '',
  previousParticulars: { name: HOLDER_A.name, residentialAddress: `${HOLDER_A.name} address`, asAt: '2026-10-26' },
  preparingAppointment: ADMINISTRATION.uuid,
  preparedByName: 'Synthetic Preparer',
  providedBy: 'company',
  status: 'applied',
  stage: 'applied',
  evidenceFingerprint: '',
  evidenceSnapshot: {},
  supportingEvidence: null,
  rejectionReason: '',
  reviewedAt: '2026-10-28T00:00:00Z',
  reviewedBy: 1,
  submittedBy: 1,
  createdAt: '2026-10-28T00:00:00Z',
};
const SECOND_ENTRY = {
  ...MEMBER_ENTRY,
  uuid: '19191919-1919-4919-8919-191919191919',
  sequence: 2,
  kind: 'TRANSFER',
  delta: '5',
};

const preferences = { userProfile: 'profile-one', userAccount: { uuid: 'account-one', role: 'investor' } };
const owner = { userUuid: 'profile-one', ownerAccountUuid: 'account-one' };
let ownRecord: OwnMemberRecord;
let associated: boolean;
let previousRecords: OwnMemberRecord[];
let companyDetails: typeof COMPANY_DETAILS;
let refused: boolean;
let administered: boolean;
let appointed: boolean;
let own: OwnCompanyAppointment;
let revoked: boolean;
let revokedLink: string;
let awards: RegisterAward[];
let vestings: RegisterAwardVesting[];
let rights: ClassRightsRevision[];
let documentClasses: boolean;
let unopenedPreference: boolean;
let preferenceName: string;
let preferenceUpdatedAt: string;
let importsWait: Promise<void> | null;
let classesWait: Promise<void> | null;
let importsReadFailure: boolean;
let preferencesWait: Promise<void> | null;
let preferencesFailure: boolean;
let directoryFailure: boolean;
let loseInvitationReply: boolean;
let appointmentsWait: Promise<void> | null;
let loseVestingReply: boolean;
let classReadFailure: boolean;
let ownershipMode: 'paged' | 'empty-class' | 'valid-split' | 'empty-page' | 'single-row' | 'short-page';
const supportingDocuments: RegisterMemberDocument[] = [];
let allotments: RegisterAllotment[];
let grants: RegisterGrant[];
let transfers: RegisterTransfer[];
let imports: RegisterImport[];
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client}>
    <ApiClientProvider client={api as unknown as AxiosInstance}>
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 0, left: 0 }}>
        <MemberRecordsProvider>{children}</MemberRecordsProvider>
      </SafeAreaInsetsContext.Provider>
    </ApiClientProvider>
  </QueryClientProvider>
);
const pauseAccountRead = async () => {
  let release: () => void = () => undefined;
  preferencesWait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reading: Promise<void> = Promise.resolve();
  await act(async () => {
    reading = client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true });
  });
  await waitFor(() => expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.fetchStatus).toBe('fetching'));
  return async () => {
    await act(async () => {
      preferencesWait = null;
      release();
      await reading;
    });
  };
};
const companyChoiceKey = `ledova.company.${owner.userUuid}.${owner.ownerAccountUuid}`;
const acceptOfficerPage = (
  <TeamScreen route={{ key: 'accept-first-officer', name: 'Team', params: { accept: true } }} />
);
const companyOfficerPage = (
  <TeamScreen route={{ key: 'accept-first-officer', name: 'Team', params: { accept: false } }} />
);
const settled = () => waitFor(() => expect(client.isFetching()).toBe(0));
const refetchExact = (queryKey: QueryKey) =>
  act(async () => {
    await client.refetchQueries({ queryKey, exact: true });
  });
const importPosts = () =>
  api.post.mock.calls.filter(([url]) => url === URLS.BASE || url.startsWith(URLS.REGISTER_IMPORTS));
const outputPosts = () => api.post.mock.calls.filter(([url]) => /\/register\/|\/pack\/$/.test(url));
const shareholder = { company: ADMINISTERED.uuid, member: HOLDER_A.member };
const founders = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid };
const decision = (kind: string) => ({ appointment: ADMINISTRATION.uuid, kind, reason: '' });
const decided = (kind: string) => ({
  ...decision(kind),
  idempotencyKey: expect.stringMatching(/^00000000-0000-4000-8000-/),
  previewDigest: DIGEST,
  confirmation: true,
});
const bringing = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, from: 'Corrections' as const };
const setup = { company: ADMINISTERED.uuid };
const evidence = expect.stringMatching(/^eeeeeeee-/);
const record = MEMBER_RECORD.uuid;
const token = MEMBER_RECORD.classes[0].uuid;
const certificatesPage = (
  <CertificatesScreen route={{ key: 'certificates', name: 'Certificates', params: { record, token } }} />
);
const holderA = {
  member: HOLDER_A.member,
  name: HOLDER_A.name,
  residentialAddress: `${HOLDER_A.name} address`,
  identityChoice: 'existing',
};
const copied = { sourceReference: 'Company-provided share records', sourceConfirmed: true, formerMembers: [] };
async function resetServer() {
  ownRecord = OWNED_RECORD;
  associated = false;
  previousRecords = [PAST_RECORD];
  companyDetails = COMPANY_DETAILS;
  refused = false;
  administered = false;
  appointed = false;
  own = ADMINISTRATION;
  revoked = false;
  revokedLink = '';
  awards = [];
  vestings = [];
  rights = [];
  documentClasses = false;
  unopenedPreference = false;
  preferenceName = PREFERENCE.name;
  preferenceUpdatedAt = '2026-11-15T00:00:00Z';
  importsWait = null;
  classesWait = null;
  importsReadFailure = false;
  preferencesWait = null;
  preferencesFailure = false;
  directoryFailure = false;
  loseInvitationReply = true;
  appointmentsWait = null;
  loseVestingReply = false;
  classReadFailure = false;
  ownershipMode = 'paged';
  supportingDocuments.length = 0;
  allotments = [];
  grants = [];
  transfers = [];
  imports = [OPENING];
  client.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
  client.setQueryData(USER_PREFERENCES_QUERY_KEY, { data: preferences });
  api.delete.mockReset().mockImplementation(async (url) => {
    if (url !== URLS.DETAIL(PREFERENCE.uuid)) throw new Error('Unexpected synthetic deletion');
    unopenedPreference = false;
    return { status: 204 };
  });
  const members = [HOLDER_A, HOLDER_B].map(({ member, name }) => ({
    member,
    name,
    residentialAddress: `${name} address`,
    currentShares: '1',
    enteredOn: '2026-10-26',
    lastCeasedOn: null,
    particularsRetained: true,
  }));
  const addedPeople: Record<string, unknown>[] = [];
  api.get.mockReset().mockImplementation(async (url, config) => {
    if (url === '/api/user-preferences/') {
      if (preferencesWait) await preferencesWait;
      if (preferencesFailure) throw new Error('Synthetic preferences refusal');
      return { data: preferences };
    }
    if (url === USER_PROFILE_ENDPOINTS.BASE) return page([PROFILE]);
    if (url === COMPANY_ENDPOINTS.BASE) {
      if (directoryFailure) throw new Error('Synthetic directory refusal');
      return page(administered ? [ADMINISTERED] : []);
    }
    if (url === COMPANY_ENDPOINTS.DETAIL(ADMINISTERED.uuid)) return { data: companyDetails };
    if (url === APPOINTMENTS) {
      if (appointmentsWait) await appointmentsWait;
      return page(appointed ? [own] : []);
    }
    if (url === `${APPOINTMENTS}team/`) return { data: [revoked ? { ...READER, ...REVOKED } : READER] };
    if (url === TEAM_INVITATIONS) return page([]);
    if (url === AUTHORITY_REQUESTS) return page([PENDING, ADMITTED]);
    if (url === URLS.REGISTER) {
      const company = (config?.params as { company_uuid?: string } | undefined)?.company_uuid;
      if (classesWait && !company) await classesWait;
      const classes = [
        {
          ...FOUNDERS,
          companyUuid: ADMINISTERED.uuid,
          isTransferable: true,
          tokenTypeDisplay: 'Ordinary',
          canDelete: false,
          deletionBlockedReason: 'Issued shares keep this class in the register.',
        },
        { ...ELSEWHERE, companyUuid: ELSEWHERE_COMPANY },
        ...(documentClasses || unopenedPreference
          ? [
              {
                ...FOUNDERS,
                ...PREFERENCE,
                name: preferenceName,
                companyUuid: ADMINISTERED.uuid,
                canDelete: true,
                updatedAt: preferenceUpdatedAt,
                tokenTypeDisplay: 'Preference',
              },
            ]
          : []),
      ];
      return page(classes.filter((item) => !company || item.companyUuid === company));
    }
    if (url === URLS.HOLDERS(ELSEWHERE.uuid)) {
      const holders = [{ ...HOLDER_A, member: 'elsewhere-holder', name: 'Synthetic Elsewhere Holder', balance: '1' }];
      return { data: { ...REGISTER, token: { ...REGISTER.token, ...ELSEWHERE }, issuedSupply: '1', holders } };
    }
    if (url === URLS.HOLDERS(FOUNDERS.uuid)) {
      const holders = [HOLDER_A, { ...HOLDER_B, balance: '3', percentage: 37.5 }];
      return {
        data: {
          ...REGISTER,
          token: { ...REGISTER.token, ...FOUNDERS },
          issuedSupply: '8',
          totalHolders: holders.length,
          holders,
        },
      };
    }
    if (url === URLS.REGISTER_PEOPLE)
      return { data: { company: ADMINISTERED.uuid, members: [...members, ...addedPeople] } };
    if (url === URLS.HOLDERS(PREFERENCE.uuid)) {
      const token = { ...REGISTER.token, ...PREFERENCE };
      if (documentClasses)
        return {
          data: {
            ...REGISTER,
            token,
            issuedSupply: '2',
            totalHolders: 1,
            holders: [{ ...HOLDER_A, balance: '2', percentage: 100 }],
          },
        };
      return { data: { ...REGISTER, token, initialized: false, issuedSupply: null } };
    }
    if (url === URLS.REGISTER_MEMBERS(FOUNDERS.uuid) || url === URLS.REGISTER_MEMBERS(PREFERENCE.uuid)) {
      return { data: { members, awardRecipients: [] } };
    }
    if (url === URLS.REGISTER_AWARDS) {
      const { token, member } = (config?.params ?? {}) as { token?: string; member?: string };
      return page(awards.filter((award) => (!token || award.token === token) && (!member || award.member === member)));
    }
    if (awards.some((award) => url === URLS.REGISTER_AWARD(award.uuid)))
      return { data: awards.find((award) => url === URLS.REGISTER_AWARD(award.uuid)) };
    if (url === URLS.REGISTER_AWARD_VESTINGS) return page(vestings);
    if (vestings.some((event) => url === URLS.REGISTER_AWARD_VESTING(event.uuid)))
      return { data: vestings.find((event) => url === URLS.REGISTER_AWARD_VESTING(event.uuid)) };
    if (url === URLS.REGISTER_AWARD_ENDS || url === URLS.REGISTER_AWARD_VESTING_REVERSALS) return page([]);
    if (url === URLS.REGISTER_GRANTS) return page(grants);
    if (url === URLS.REGISTER_ALLOTMENTS) return page(allotments);
    if (url === URLS.REGISTER_TRANSFERS) return page(transfers);
    if (url === URLS.REGISTER_IMPORTS) {
      if (importsWait) await importsWait;
      if (importsReadFailure) throw new Error('Synthetic imports read refusal');
      const { token } = (config?.params ?? {}) as { token?: string };
      return page(imports.filter((proposal) => proposal.token === token));
    }
    if (url === URLS.REGISTER_PARTICULARS_CHANGES) return page([PARTICULARS_EDIT]);
    if (url === URLS.MEMBER_INVITATIONS) return page([]);
    if (url === URLS.REGISTER_ENTRIES(FOUNDERS.uuid)) return { data: { results: [CERTIFIED], next: null, count: 1 } };
    if (url === URLS.REGISTER_ENTRIES(PREFERENCE.uuid)) return page([]);
    if (url === URLS.DETAIL(FOUNDERS.uuid)) {
      if (classReadFailure) throw new Error('Synthetic class read failure');
      const company = { company: ADMINISTERED.uuid, companyUuid: ADMINISTERED.uuid, companyName: ADMINISTERED.name };
      return { data: { ...FOUNDERS, ...company, tokenTypeDisplay: 'Ordinary' } };
    }
    if (url === URLS.DETAIL(PREFERENCE.uuid)) {
      if (classReadFailure) throw new Error('Synthetic class read failure');
      const company = { company: ADMINISTERED.uuid, companyUuid: ADMINISTERED.uuid, companyName: ADMINISTERED.name };
      return {
        data: {
          ...FOUNDERS,
          ...PREFERENCE,
          name: preferenceName,
          ...company,
          tokenType: 'preference',
          tokenTypeDisplay: 'Preference',
          canEditDetails: true,
          updatedAt: preferenceUpdatedAt,
        },
      };
    }
    if (url === URLS.CLASS_RIGHTS(FOUNDERS.uuid) || url === URLS.CLASS_RIGHTS(PREFERENCE.uuid)) {
      const administrationAppointment = own.capabilities.includes('admin') ? own.uuid : null;
      const revisions = rights.filter((revision) => url === URLS.CLASS_RIGHTS(revision.token));
      return {
        data: { ...page(revisions).data, previous: null, current: revisions[0] ?? null, administrationAppointment },
      };
    }
    if (url === URLS.REGISTER_MEMBER_DOCUMENTS) {
      const {
        company,
        member,
        token,
        idempotency_key: key,
      } = (config?.params ?? {}) as {
        company?: string;
        member?: string;
        token?: string;
        idempotency_key?: string;
      };
      return page(
        supportingDocuments.filter(
          (document) =>
            document.company === company &&
            (!member || document.member === member) &&
            (!token || document.token === token) &&
            (!key || document.idempotencyKey === key),
        ),
      );
    }
    if (supportingDocuments.some((document) => url === URLS.REGISTER_MEMBER_DOCUMENT_FILE(document.uuid)))
      return { data: new ArrayBuffer(4), headers: { 'content-type': 'application/pdf' } };
    const preview = {
      token: FOUNDERS.uuid,
      appointment: ADMINISTRATION.uuid,
      registerSequence: 13,
      sourceDigest: DIGEST,
    };
    if (url === URLS.REGISTER_CERTIFICATE(FOUNDERS.uuid))
      return { data: { ...preview, entry: CERTIFIED.uuid, sequence: 13, pageCount: 1 } };
    if (url === URLS.REGISTER_INSPECTION_COPY(FOUNDERS.uuid)) return { data: preview };
    if (url === URLS.REGISTER_INSPECTION_COPIES(FOUNDERS.uuid)) return { data: { copies: [] } };
    if (url === COMPANY_ENDPOINTS.PACKS(ADMINISTERED.uuid))
      return {
        data: {
          packs: [
            {
              digest: DIGEST,
              recipient: 'Synthetic protected recipient',
              instruction: 'Synthetic private instruction',
              preparedAt: '2026-11-04T00:00:00Z',
              preparedByName: PROFILE.fullName,
              classes: 1,
            },
          ],
        },
      };
    if (url === URLS.OWNERSHIP) {
      const founders = { ...FOUNDERS, tokenType: 'ordinary', initialized: true, recordedAt: '2026-11-01T00:00:00Z' };
      const totals =
        ownershipMode === 'paged'
          ? { issuedSupply: '30', totalHolders: 26 }
          : ownershipMode === 'empty-class'
            ? { issuedSupply: '0', totalHolders: 0 }
            : { issuedSupply: '100', totalHolders: 2 };
      const classes = [{ ...founders, ...totals, sequence: 1 }];
      return { data: { company: ADMINISTERED.uuid, asAt: '2026-11-01T00:00:00Z', complete: true, ...totals, classes } };
    }
    if (url === URLS.OWNERSHIP_HOLDERS(FOUNDERS.uuid)) {
      if (ownershipMode === 'paged') {
        const { page: shown, page_size: size } = config?.params as { page: number; page_size: number };
        const results = HOLDERS.slice((shown - 1) * size, shown * size);
        return { data: { count: 26, token: FOUNDERS.uuid, sequence: 1, issuedSupply: '30', results } };
      }
      const results =
        ownershipMode === 'valid-split'
          ? SPLIT_HOLDERS
          : ownershipMode === 'empty-page'
            ? []
            : ownershipMode === 'single-row'
              ? SPLIT_HOLDERS.slice(0, 1)
              : ownershipMode === 'short-page'
                ? SPLIT_HOLDERS.map((holder, index) => (index === 1 ? { ...holder, balance: '15' } : holder))
                : [];
      const empty = ownershipMode === 'empty-class';
      return {
        data: {
          count: empty ? 0 : 2,
          token: FOUNDERS.uuid,
          sequence: 1,
          issuedSupply: empty ? '0' : '100',
          results,
        },
      };
    }
    if (url === URLS.MEMBER_ASSOCIATIONS)
      return page(LINKS.map((link) => ({ ...link, current: link.uuid !== revokedLink })));
    if (url === URLS.MEMBER_RECORDS) {
      if (refused) throw Object.assign(new Error('Current member access refused'), { response: { status: 404 } });
      return page(associated ? [...previousRecords, ownRecord] : []);
    }
    if (url === URLS.MEMBER_RECORD(PAST_RECORD.uuid)) return { data: PAST_RECORD };
    if (url === URLS.MEMBER_ENTRIES(PAST_RECORD.uuid)) return { data: { entries: [] } };
    if (url === URLS.MEMBER_RECORD(MEMBER_RECORD.uuid)) return { data: ownRecord };
    if (url === URLS.MEMBER_ENTRIES(MEMBER_RECORD.uuid))
      return { data: { entries: [{ ...MEMBER_ENTRY, companyEventOn: null }, SECOND_ENTRY] } };
    throw new Error(`Unexpected GET ${url}`);
  });
  api.post.mockReset().mockImplementation(async (url, value) => {
    const body = value as Record<string, string>;
    if (url === URLS.REGISTER_PEOPLE) {
      const { operationId: uuid, appointment: preparingAppointment, company, member, name, residentialAddress } = body;
      const row = { member, name, residentialAddress };
      addedPeople.push({
        ...row,
        onRegister: false,
        currentShares: '0',
        particularsRetained: true,
        enteredOn: null,
        lastCeasedOn: null,
      });
      return { data: { ...row, uuid, preparingAppointment, company, createdAt: '2026-10-26T00:00:00Z' } };
    }
    if (url === `${TEAM_INVITATIONS}accept/`) {
      appointed = true;
      own = {
        ...ADMINISTRATION,
        source: 'invitation',
        declarationText: COMPANY_AUTHORITY_DECLARATION,
        declarationVersion: COMPANY_AUTHORITY_DECLARATION_VERSION,
      };
      return { data: own };
    }
    if (url === URLS.MEMBER_INVITATION_SEND_EMAIL) {
      const request = value as MemberInvitationCreate;
      if (loseInvitationReply) {
        loseInvitationReply = false;
        throw Object.assign(new Error('Synthetic lost invitation response'), { response: { status: 503 } });
      }
      return {
        data: {
          uuid: request.operationId,
          company: request.company,
          member: request.member,
          appointment: request.appointment,
          intendedEmail: request.intendedEmail,
          emailDelivery: 'accepted',
        },
      };
    }
    if (url === URLS.MEMBER_INVITATION_PREVIEW) {
      const other = body.code === OTHER_CODE;
      return {
        data: {
          company: { uuid: MEMBER_RECORD.company.uuid, name: MEMBER_RECORD.company.name },
          member: { uuid: other ? OTHER_MEMBER : MEMBER_RECORD.member, name: MEMBER_RECORD.name },
          intendedEmail: 'member@example.test',
          acceptanceDeadline: '2026-11-30T00:00:00Z',
          status: associated && !other ? 'accepted' : 'pending',
        },
      };
    }
    if (url === URLS.MEMBER_INVITATION_ACCEPT) {
      associated = true;
      if (
        body.code === OTHER_CODE &&
        api.post.mock.calls.filter(
          ([target, sent]) => target === url && (sent as Record<string, string>).code === OTHER_CODE,
        ).length === 1
      )
        throw new Error('Synthetic interrupted acceptance receipt');
      return {
        data: {
          uuid: MEMBER_RECORD.uuid,
          company: MEMBER_RECORD.company.uuid,
          member: MEMBER_RECORD.member,
          userAccount: body.userAccount,
          invitation: 'invite-one',
          current: true,
        },
      };
    }
    if (url === URLS.REGISTER_EVIDENCE) {
      const field = (name: string) => String((value as FormData).getAll(name)[0]);
      return {
        data: {
          uuid: field('idempotency_key').replace(/^0{8}/, 'eeeeeeee'),
          company: field('company_id'),
          appointment: field('appointment'),
          kind: field('kind'),
          idempotencyKey: field('idempotency_key'),
          originalFilename: 'synthetic.pdf',
          fileSize: 4,
          mimeType: 'application/pdf',
          sha256: 'a'.repeat(64),
          providedBy: 'company',
          createdAt: '2026-11-04T00:00:00Z',
        },
      };
    }
    if (url === URLS.REGISTER_AWARDS) {
      const award = { ...awardFrom(value as RegisterAwardPreparation), company: ADMINISTERED.uuid };
      awards = [{ ...award, name: HOLDER_B.name, recipientName: HOLDER_B.name }];
      return { data: awards[0] };
    }
    if (url === URLS.REGISTER_AWARD_VESTINGS) {
      const vesting = { ...vestingFrom(value as RegisterAwardVestingPreparation), company: ADMINISTERED.uuid };
      vestings = [vesting];
      awards = awards.map((award) => ({
        ...award,
        vestedShares: vesting.shares,
        availableShares: vesting.shares,
        unvestedRemainingShares: String(BigInt(award.shares) - BigInt(vesting.shares)),
      }));
      if (loseVestingReply) {
        loseVestingReply = false;
        throw Object.assign(new Error('Synthetic lost vesting response'), { response: { status: 503 } });
      }
      return { data: vesting };
    }
    if (url === URLS.REGISTER_ALLOTMENTS) {
      const address = `${HOLDER_A.name} address`;
      const prepared = allotmentFrom(value as RegisterAllotmentPreparation);
      allotments = [{ ...prepared, company: ADMINISTERED.uuid, name: HOLDER_A.name, residentialAddress: address }];
      return { data: allotments[0] };
    }
    if (allotments[0] && url === URLS.REGISTER_ALLOTMENT_PREVIEW(allotments[0].uuid)) {
      const request = value as RegisterAllotmentDecisionRequest;
      const currentHolders = [HOLDER_A, { ...HOLDER_B, balance: '3' }].map(({ member, name, balance }) => ({
        member,
        name,
        shares: balance,
      }));
      return {
        data: {
          ...allotmentPreview(allotments[0]),
          completeIssue: !!request.completeIssue,
          applyAppointment: request.applyAppointment ?? null,
          className: FOUNDERS.name,
          classCode: FOUNDERS.symbol,
          currentHolders,
          currentShares: '5',
          afterShares: '7',
          issuedSupply: '8',
          afterIssuedSupply: '10',
        },
      };
    }
    if (allotments[0] && url === URLS.REGISTER_ALLOTMENT_DECIDE(allotments[0].uuid)) {
      allotments = [allotmentDecision(allotments[0], value as RegisterAllotmentDecideRequest)];
      return { data: allotments[0] };
    }
    if (url === URLS.REGISTER_GRANTS) {
      grants = [
        grantFrom(value as RegisterGrantPreparation, {
          company: ADMINISTERED.uuid,
          name: HOLDER_B.name,
          residentialAddress: `${HOLDER_B.name} address`,
          createdAt: '2026-11-04T01:00:00Z',
        }),
      ];
      return { data: grants[0] };
    }
    if (grants[0] && url === URLS.REGISTER_GRANT_PREVIEW(grants[0].uuid)) {
      const request = value as RegisterGrantDecisionRequest;
      return {
        data: {
          ...grants[0],
          completeIssue: !!request.completeIssue,
          applyAppointment: request.applyAppointment ?? null,
          effectiveOn: grants[0].companyEventOn,
          previewDigest: DIGEST,
          canDecide: true,
          unmetRequirements: [],
          registerSequence: 1,
          currentShares: '3',
          afterShares: '13',
          issuedSupply: '8',
          afterIssuedSupply: '18',
          awardPromisedShares: '40',
          awardVestedShares: '10',
          awardIssuedShares: '0',
          awardAvailableShares: '10',
        },
      };
    }
    if (grants[0] && url === URLS.REGISTER_GRANT_DECIDE(grants[0].uuid)) {
      const request = value as RegisterGrantDecideRequest;
      const decidedAt = '2026-11-04T02:00:00Z';
      const approval = {
        uuid: '47474747-4747-4747-8747-474747474747',
        appointment: request.appointment,
        kind: 'approve' as const,
        completeIssue: false,
        approvalAppointment: null,
        digest: 'a'.repeat(64),
        idempotencyKey: '48484848-4848-4848-8848-484848484848',
        reason: '',
        decidedAt,
        decidedBy: 1,
        decidedByName: PROFILE.fullName,
      };
      grants = [
        {
          ...grants[0],
          status: 'applied',
          stage: 'applied',
          registerEntry: '46464646-4646-4646-8646-464646464646',
          effectiveOn: grants[0].companyEventOn,
          reviewedAt: decidedAt,
          reviewedBy: 1,
          decisions: [
            approval,
            {
              ...approval,
              uuid: request.idempotencyKey,
              appointment: request.applyAppointment!,
              kind: 'apply',
              completeIssue: true,
              approvalAppointment: request.appointment,
              digest: request.previewDigest,
              idempotencyKey: request.idempotencyKey,
            },
          ],
        },
      ];
      awards = awards.map((award) => ({
        ...award,
        issuedShares: '10',
        availableShares: '0',
        remainingUnissuedShares: '30',
      }));
      return { data: grants[0] };
    }
    if (url === URLS.REGISTER_TRANSFERS) {
      const { operationId, tokenId, appointment, ...request } = value as RegisterTransferPreparation;
      transfers = [
        {
          ...TRANSFER,
          ...request,
          uuid: operationId,
          company: ADMINISTERED.uuid,
          token: tokenId,
          preparingAppointment: appointment,
          fromName: HOLDER_A.name,
          fromResidentialAddress: `${HOLDER_A.name} address`,
          name: HOLDER_B.name,
          residentialAddress: `${HOLDER_B.name} address`,
          createdAt: '2026-11-04T03:00:00Z',
        },
      ];
      return { data: transfers[0] };
    }
    if (transfers[0] && url === URLS.REGISTER_TRANSFER_PREVIEW(transfers[0].uuid)) {
      const request = value as RegisterTransferDecisionRequest;
      return {
        data: {
          ...transfers[0],
          effectiveOn: transfers[0].companyEventOn,
          previewDigest: DIGEST,
          completeTransfer: request.completeTransfer === true,
          applyAppointment: request.applyAppointment ?? null,
          canDecide: true,
          unmetRequirements: [],
          registerSequence: 1,
          fromCurrentShares: '5',
          fromAfterShares: '4',
          toCurrentShares: '3',
          toAfterShares: '4',
          issuedSupply: '8',
          afterIssuedSupply: '8',
        },
      };
    }
    if (transfers[0] && url === URLS.REGISTER_TRANSFER_DECIDE(transfers[0].uuid)) {
      const request = value as RegisterTransferDecideRequest;
      const decidedAt = '2026-11-04T04:00:00Z';
      const decision = {
        uuid: request.idempotencyKey,
        appointment: request.applyAppointment ?? request.appointment,
        kind: 'apply' as const,
        digest: request.previewDigest,
        idempotencyKey: request.idempotencyKey,
        reason: '',
        decidedAt,
        decidedBy: 1,
        decidedByName: PROFILE.fullName,
        completeTransfer: true,
        approvalAppointment: request.appointment,
      };
      transfers = [
        {
          ...transfers[0],
          status: 'applied',
          stage: 'applied',
          registerEntry: '47474747-4747-4747-8747-474747474747',
          effectiveOn: transfers[0].companyEventOn,
          reviewedAt: decidedAt,
          reviewedBy: 1,
          decisions: [decision],
        },
      ];
      return { data: transfers[0] };
    }
    if (url === URLS.BASE) {
      const request = value as TokenCreate;
      return { data: { ...request, uuid: PREFERENCE.uuid, companyUuid: request.company } };
    }
    if (url === URLS.REGISTER_IMPORTS) {
      imports = [importFrom(value as RegisterImportPreparation), ...imports];
      return { data: imports[0] };
    }
    const opening = imports.find(
      ({ uuid }) => url === URLS.REGISTER_IMPORT_PREVIEW(uuid) || url === URLS.REGISTER_IMPORT_DECIDE(uuid),
    );
    if (opening && url === URLS.REGISTER_IMPORT_PREVIEW(opening.uuid)) {
      const comparison = opening.members.map(({ member, name, shares, enteredOn }) => ({
        member,
        name,
        imported: shares,
        importedEnteredOn: enteredOn,
        stored: null,
        enteredOn: null,
      }));
      const totals = { importedTotal: '5', importedMemberCount: opening.members.length };
      const figures = { statedTotal: null, statedMemberCount: null, sourceReference: opening.sourceReference };
      const preview = { previewDigest: DIGEST, registerSequence: 13, canDecide: true, unmetRequirements: [] };
      const correcting = { correctionOf: opening.correctionOf, correctionAllowed: false };
      return { data: { ...preview, ...totals, ...figures, ...correcting, comparison, opensRegister: true } };
    }
    if (opening && url === URLS.REGISTER_IMPORT_DECIDE(opening.uuid)) {
      const request = value as RegisterDecideRequest;
      const decidedAt = '2026-11-04T09:00:00Z';
      const decision = {
        uuid: request.idempotencyKey,
        appointment: request.appointment,
        kind: request.kind,
        digest: request.previewDigest,
        idempotencyKey: request.idempotencyKey,
        reason: request.reason ?? '',
        decidedAt,
        decidedBy: 1,
        decidedByName: PROFILE.fullName,
      };
      const applied =
        request.kind === 'apply'
          ? { status: 'applied' as const, stage: 'applied', reviewedAt: decidedAt, correctionAllowed: true }
          : request.kind === 'reject'
            ? {
                status: 'rejected' as const,
                stage: 'rejected',
                reviewedAt: decidedAt,
                rejectionReason: request.reason ?? '',
              }
            : { stage: 'approved' };
      const decided = { ...opening, ...applied, decisions: [...opening.decisions, decision] };
      imports = imports.map((proposal) => (proposal.uuid === opening.uuid ? decided : proposal));
      return { data: decided };
    }
    if (url === URLS.REGISTER_MEMBER_DOCUMENTS) {
      const request = value as RegisterMemberDocumentRequest;
      const snapshot: RegisterMemberDocument['snapshot'] = {
        evidence: request.evidence,
        company: request.companyId,
        documentType: 'supporting',
        providedBy: 'company',
        name: 'synthetic.pdf',
        fileSize: 4,
        mimeType: 'application/pdf',
        sha256: 'a'.repeat(64),
      };
      const { companyId, ...document } = request;
      const stored = {
        ...document,
        uuid: request.idempotencyKey,
        company: companyId,
        sourceImport: null,
        snapshot,
        createdAt: '2026-11-04T00:00:00Z',
      };
      supportingDocuments.push(stored);
      return { data: stored };
    }
    if (url === URLS.CLASS_RIGHTS(FOUNDERS.uuid)) {
      const request = value as ClassRightsRequest;
      rights = [
        {
          uuid: '43434343-4343-4343-8343-434343434343',
          token: FOUNDERS.uuid,
          revision: request.previousRevision + 1,
          appointment: request.appointment,
          summary: request.summary,
          attributes: request.attributes ?? {},
          effectiveDate: request.effectiveDate ?? null,
          documentReference: '',
          documents: [],
          idempotencyKey: request.idempotencyKey,
          recordedBy: 1,
          recordedByName: PROFILE.fullName,
          createdAt: '2026-11-04T00:00:00Z',
        },
      ];
      return { data: rights[0] };
    }
    const file = (type: string) => ({ data: new ArrayBuffer(4), headers: { 'content-type': type } });
    if (url === URLS.REGISTER_CERTIFICATE(FOUNDERS.uuid)) return file('application/pdf');
    if (url === URLS.REGISTER_INSPECTION_COPY(FOUNDERS.uuid)) return file('text/csv');
    if (url === COMPANY_ENDPOINTS.PACK(ADMINISTERED.uuid)) return file('application/zip');
    if (url === `${AUTHORITY_REQUESTS}${PENDING.uuid}/admit/`)
      return { data: { ...PENDING, status: 'admitted', appointment: ADMITTED.appointment } };
    if (url === `${AUTHORITY_REQUESTS}${ADMITTED.uuid}/revoke/`)
      return { data: { ...ADMITTED, appointment: { ...ADMITTED.appointment!, ...REVOKED } } };
    if (url === URLS.MEMBER_ASSOCIATION_REVOKE(LINK.uuid)) {
      revokedLink = LINK.uuid;
      return { data: { ...LINK, current: false } };
    }
    if (url === `${APPOINTMENTS}${READER.uuid}/revoke/`) {
      revoked = true;
      const { name: _name, email: _email, ...appointment } = READER;
      return {
        data: {
          ...appointment,
          ...REVOKED,
          companyName: ADMINISTERED.name,
          companyStatus: 'active',
          companyStatusDisplay: 'Active',
          declarationText: COMPANY_AUTHORITY_DECLARATION,
          declarationVersion: COMPANY_AUTHORITY_DECLARATION_VERSION,
          signupTerms: null,
        },
      };
    }
    throw new Error(`Unexpected POST ${url}`);
  });
  api.patch.mockReset().mockImplementation(async (url, changes) => {
    if (url === COMPANY_ENDPOINTS.DETAIL(ADMINISTERED.uuid)) {
      companyDetails = { ...companyDetails, ...(changes as object) };
      return { data: companyDetails };
    }
    if (url !== URLS.DETAIL(PREFERENCE.uuid)) throw new Error(`Unexpected PATCH ${url}`);
    preferenceName = (changes as { name: string }).name;
    preferenceUpdatedAt = '2026-11-15T01:00:00Z';
    throw new Error('Synthetic lost class save reply');
  });
  await AsyncStorage.removeItem(companyChoiceKey);
}

describe('focused member and officer cases', () => {
  beforeEach(resetServer);
  afterEach(async () => {
    await cleanup();
    client.clear();
  });

  it('keeps a picked file while its field is hidden and deletes replaced or refused copies', async () => {
    function PickedFile({ shown }: { shown: boolean }) {
      const [file, setFile] = useState<PickedDocument | null>(null);
      return shown ? <FileField label="Retained file" value={file} onFile={setFile} disabled={false} /> : null;
    }
    const picker = jest.mocked<() => Promise<PickSingleFileResult>>(File.pickFileAsync);
    const chosen = 'file:///cache/picked/synthetic.pdf';
    const picked = await render(<PickedFile shown />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file. Choose file' }));
    await screen.findByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' });
    await picked.rerender(<PickedFile shown={false} />);
    expect(mockDeletedCopies).not.toHaveBeenCalledWith(chosen);
    await picked.rerender(<PickedFile shown />);
    picker.mockResolvedValueOnce({ result: null, canceled: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' }));
    expect(screen.getByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' })).toBeTruthy();
    let finishPick: (file: File) => void = () => undefined;
    const delayedPick = () =>
      new Promise<PickSingleFileResult>((resolve) => {
        finishPick = (file) => resolve({ result: file, canceled: false });
      });
    picker.mockImplementationOnce(delayedPick);
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' }));
    await picked.rerender(<PickedFile shown={false} />);
    await act(async () => finishPick(new File(chosen)));
    expect(mockDeletedCopies).not.toHaveBeenCalledWith(chosen);
    await picked.rerender(<PickedFile shown />);
    const replacementFile = new File('file:///cache/picked/replacement.pdf');
    picker.mockResolvedValueOnce({ result: replacementFile, canceled: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' }));
    await screen.findByRole('button', { name: 'Retained file, replacement.pdf. Choose file' });
    expect(mockDeletedCopies.mock.calls.filter(([uri]) => uri === chosen)).toHaveLength(1);
    picker.mockImplementationOnce(delayedPick);
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file, replacement.pdf. Choose file' }));
    await picked.rerender(<PickedFile shown={false} />);
    const late = new File('file:///cache/picked/late.pdf');
    await act(async () => finishPick(late));
    expect(mockDeletedCopies).toHaveBeenCalledWith(late.uri);
    expect(mockDeletedCopies).not.toHaveBeenCalledWith(replacementFile.uri);
    await picked.rerender(<PickedFile shown />);
    expect(screen.getByRole('button', { name: 'Retained file, replacement.pdf. Choose file' })).toBeTruthy();
    const refusedFile = new File('file:///cache/picked/refused.txt');
    picker.mockResolvedValueOnce({ result: refusedFile, canceled: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file, replacement.pdf. Choose file' }));
    await waitFor(() => expect(mockDeletedCopies).toHaveBeenCalledWith(refusedFile.uri));
    expect(mockDeletedCopies).toHaveBeenCalledWith(replacementFile.uri);
    await fireEvent.press(screen.getByRole('button', { name: 'Retained file. Choose file' }));
    await screen.findByRole('button', { name: 'Retained file, synthetic.pdf. Choose file' });
    await act(async () => invalidateSessionScope());
    expect(mockMissingCopies.has(chosen)).toBe(true);
    await picked.unmount();
  });

  it('drops a retained company scope when the account changes or the scope becomes unavailable', async () => {
    const firstOwner = { userUuid: 'scope-user', ownerAccountUuid: 'first-account' };
    const otherOwner = { userUuid: 'scope-user', ownerAccountUuid: 'other-account' };
    let currentScopeOwner: OrderSubmissionOwner | null = firstOwner;
    const scopeOwner = () => currentScopeOwner;
    const initialScope: {
      owner: OrderSubmissionOwner | null;
      requested: string | undefined;
      available: boolean;
      selection: string | null | undefined;
    } = {
      owner: firstOwner,
      requested: 'company/first-record',
      available: true,
      selection: 'company',
    };
    const retained = await renderHook(
      ({ owner, requested, available, selection }: typeof initialScope) =>
        useRetainedScope(owner, scopeOwner, requested, available, selection),
      {
        initialProps: initialScope,
      },
    );
    await retained.rerender({ ...initialScope, requested: undefined, available: false });
    expect(retained.result.current.scope).toBe(initialScope.requested);
    expect(retained.result.current.currentOwner()).toBeNull();
    await retained.rerender(initialScope);
    expect(retained.result.current.currentOwner()).toBe(firstOwner);
    await retained.rerender({ ...initialScope, requested: 'fallback-company/other-record' });
    expect(retained.result.current.scope).toBe(initialScope.requested);
    expect(retained.result.current.available).toBe(false);
    expect(retained.result.current.currentOwner()).toBeNull();
    await retained.rerender({
      ...initialScope,
      requested: 'other-company/other-record',
      selection: 'other-company',
      available: false,
    });
    expect(retained.result.current.scope).toBeUndefined();
    await retained.rerender({
      ...initialScope,
      requested: 'company/other-record',
      selection: undefined,
      available: false,
    });
    expect(retained.result.current.scope).toBeUndefined();
    currentScopeOwner = otherOwner;
    await retained.rerender({ ...initialScope, owner: otherOwner, available: false });
    expect(retained.result.current.scope).toBeUndefined();
    await retained.rerender({ ...initialScope, owner: otherOwner });
    await act(async () => invalidateSessionScope());
    expect(retained.result.current.currentOwner()).toBeNull();
    await retained.rerender({ ...initialScope, owner: otherOwner, available: false });
    expect(retained.result.current.scope).toBeUndefined();
    await retained.unmount();
  });

  it('records an accepted officer invitation without changing the chosen company', async () => {
    const officer = await render(<TeamScreen />, { wrapper });
    await waitFor(() => expect(mockSetParams).toHaveBeenLastCalledWith({ accept: true }));
    await officer.rerender(acceptOfficerPage);
    await fireEvent.changeText(await screen.findByLabelText('Invitation code'), MEMBER_CODE);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Accept company authorisation declaration' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Accept (invitation)', disabled: false }));
    const officerReceipt = `Appointment recorded for ${ADMINISTERED.name}.`;
    await screen.findByText(officerReceipt);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByText(officerReceipt)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Done', disabled: false }));
    expect(mockSetParams).toHaveBeenLastCalledWith({ accept: false });
    await officer.rerender(companyOfficerPage);
    await screen.findByRole('button', { name: /^Revoke appointment \(Synthetic Register Reader/, disabled: false });
    expect(await AsyncStorage.getItem(companyChoiceKey)).toBeNull();
    expect(api.post.mock.calls).toContainEqual([
      `${TEAM_INVITATIONS}accept/`,
      { code: MEMBER_CODE, declarationVersion: COMPANY_AUTHORITY_DECLARATION_VERSION, acceptDeclaration: true },
      expect.anything(),
    ]);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    await officer.unmount();
    client.clear();
    client.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
    client.setQueryData(USER_PREFERENCES_QUERY_KEY, { data: preferences });
    await AsyncStorage.setItem(companyChoiceKey, ELSEWHERE_COMPANY);
    const deniedCompanyOfficer = await render(acceptOfficerPage, { wrapper });
    await fireEvent.changeText(await screen.findByLabelText('Invitation code'), OTHER_CODE);
    expect(screen.queryByRole('button', { name: /^Revoke appointment \(/ })).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Accept company authorisation declaration' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Accept (invitation)', disabled: false }));
    await screen.findByText(officerReceipt);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByText(officerReceipt)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Revoke appointment \(/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Done', disabled: false }));
    expect(mockSetParams).toHaveBeenLastCalledWith({ accept: false });
    await deniedCompanyOfficer.rerender(companyOfficerPage);
    await screen.findByRole('button', { name: /^Revoke appointment \(Synthetic Register Reader/, disabled: false });
    expect(await AsyncStorage.getItem(companyChoiceKey)).toBe(ELSEWHERE_COMPANY);
    expect(api.post.mock.calls.filter(([url]) => url === `${TEAM_INVITATIONS}accept/`)).toHaveLength(2);
    expect(api.post.mock.calls).toContainEqual([
      `${TEAM_INVITATIONS}accept/`,
      { code: OTHER_CODE, declarationVersion: COMPANY_AUTHORITY_DECLARATION_VERSION, acceptDeclaration: true },
      expect.anything(),
    ]);
    await deniedCompanyOfficer.unmount();
    await AsyncStorage.removeItem(companyChoiceKey);
  });
});

describe('member and administered company journey (steps share one fake server and run in order)', () => {
  let view: Awaited<ReturnType<typeof render>>;
  let awardPage: React.JSX.Element;
  const dashboard = <DashboardScreen route={{ key: 'dashboard', name: 'Dashboard', params: undefined }} />;
  const menu = <AppMenu visible current="Documents" route="Certificates" onSelect={jest.fn()} onClose={jest.fn()} />;
  const adding = { ...founders, from: 'Shareholders' as const };
  const scheme = <EmployeeSchemeScreen />;
  const awardPosts = () =>
    api.post.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARDS || url === URLS.REGISTER_AWARD_VESTINGS);
  const issuePosts = () => api.post.mock.calls.filter(([url]) => /\/register-(allotments|grants)\//.test(url));
  const grantSummary = 'Synthetic Holder B, 10 shares. Show details and documents';
  const combined = { completeIssue: true, applyAppointment: ADMINISTRATION.uuid };
  const allotmentSummary = 'Synthetic Holder A, 2 shares. Show details and documents';
  const transferPosts = () => api.post.mock.calls.filter(([url]) => url.startsWith(URLS.REGISTER_TRANSFERS));
  beforeAll(resetServer);
  afterAll(async () => {
    await cleanup();
    client.clear();
  });

  it('associates a member by invitation code, keeps an interrupted acceptance recoverable and switches to their company on Dashboard', async () => {
    api.get.mockClear();
    api.post.mockClear();
    mockSetParams.mockClear();
    view = await render(dashboard, { wrapper });
    await fireEvent.press(await screen.findByRole('button', { name: 'Accept invitation' }));
    expect(mockNavigate).toHaveBeenCalledWith('Invitation');
    await view.rerender(<InvitationScreen />);
    await fireEvent.changeText(
      screen.getByLabelText('Link or code from the email'),
      ` https://ledova.example/member-invitation#${MEMBER_CODE} `,
    );
    expect(await screen.findByText(MEMBER_RECORD.company.name)).toBeTruthy();
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map((query) => query.queryKey),
      ),
    ).not.toContain(MEMBER_CODE);
    await fireEvent.press(screen.getByRole('button', { name: 'Accept (invitation)' }));
    expect(await screen.findByText('Invitation accepted. Your company records are available.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'View my records' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('Dashboard', { record });
    const openRecords = (params: { record: string; award?: string }) =>
      view.rerender(<DashboardScreen route={{ key: 'dashboard', name: 'Dashboard', params }} />);
    await openRecords({ record });
    await waitFor(() => expect(mockSetParams).toHaveBeenCalledWith({ record: undefined, award: undefined }));
    await view.rerender(dashboard);
    expect(await screen.findByLabelText('Issued shares: 40')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Switch company' }));
    expect(screen.getByRole('button', { name: `${MEMBER_RECORD.company.name}, Member` })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: `${PAST_RECORD.company.name}, Member` }));
    expect(await screen.findByLabelText('Your issued shares: 0')).toBeTruthy();
    const award = MEMBER_RECORD.awards[0];
    await openRecords({ record: 'ended-association', award: award.uuid });
    await screen.findByText('Records unavailable');
    expect(screen.queryByText('Ownership overview')).toBeNull();
    await openRecords({ record, award: 'missing-award' });
    await screen.findByText('Records unavailable');
    expect(screen.queryByText('Your employee awards')).toBeNull();
    const pastCertificates = (
      <CertificatesScreen route={{ key: 'past', name: 'Certificates', params: { record: PAST_RECORD.uuid } }} />
    );
    await view.rerender(pastCertificates);
    await screen.findByText('No register entries for this class yet.');
    previousRecords = [];
    ownRecord = {
      ...MEMBER_RECORD,
      classes: [],
      awards: [{ ...award, uuid: 'other-award', terms: 'Other terms' }, award],
    };
    mockSetParams.mockClear();
    refused = true;
    await openRecords({ record, award: award.uuid });
    await screen.findByText('Your ownership records could not be loaded.');
    expect(screen.queryByText('Ownership overview')).toBeNull();
    expect(mockSetParams).not.toHaveBeenCalled();
    refused = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(mockSetParams).toHaveBeenCalledWith({ record: undefined, award: undefined }));
    await view.rerender(dashboard);
    await settled();
    expect(await screen.findByText(award.terms)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.queryByText('Other terms')).toBeNull();
    expect(screen.getByLabelText('Your issued shares: 0')).toBeTruthy();
    previousRecords = [PAST_RECORD];
    ownRecord = OWNED_RECORD;
    await act(async () => screen.getByTestId('dashboard-scroll').props.refreshControl.props.onRefresh());
    expect(await screen.findByLabelText('Issued shares: 40')).toBeTruthy();
    expect(screen.queryByLabelText('Your companies')).toBeNull();
    expect(screen.getByLabelText('Your shares: 10')).toBeTruthy();
    expect(screen.getByLabelText('Current shareholders: 3')).toBeTruthy();
    expect(screen.getByText('ORD · 100.00% of all shares')).toBeTruthy();
    expect(screen.getByText(/You hold 10\s+25\.00% of class/)).toBeTruthy();
    await view.rerender(<InvitationScreen />);
    await fireEvent.changeText(screen.getByLabelText('Link or code from the email'), OTHER_CODE);
    const acceptOther = await screen.findByRole('button', { name: 'Accept (invitation)' });
    expect(screen.queryByText('Invitation accepted. Your company records are available.')).toBeNull();
    await fireEvent.press(acceptOther);
    await screen.findByRole('button', { name: 'Retry original member action' });
    await view.rerender(pastCertificates);
    expect(screen.getByText('Retry or finish your pending request before opening this company.')).toBeTruthy();
    expect(screen.queryByText('Certificate records')).toBeNull();
    await view.rerender(dashboard);
    await fireEvent.press(await screen.findByRole('button', { name: 'Retry original member action' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry original member action' })).toBeNull());
    const acceptances = api.post.mock.calls.filter(([url]) => url === URLS.MEMBER_INVITATION_ACCEPT);
    expect(acceptances).toHaveLength(3);
    expect(acceptances[1][1]).toEqual(acceptances[2][1]);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Explore Ordinary (ORD), 40 issued shares, 100.00% of company issued shares, You hold 10, 25.00% of class',
      }),
    );
    expect(screen.getByLabelText('Your share of this class: 25.00%')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Certificates' }));
    expect(mockNavigate).toHaveBeenCalledWith('Certificates', { record, token, fromDashboard: true });
    ownRecord = MEMBER_RECORD;
    await view.rerender(certificatesPage);
    expect(await screen.findByText('Transfer')).toBeTruthy();
    expect(screen.getByText('+5 ORD shares')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Filters|Request certificate|Withdraw request|Share PDF/ })).toBeNull();
    await view.rerender(
      <CertificatesScreen
        route={{ key: 'ended', name: 'Certificates', params: { record: 'ended-association', token } }}
      />,
    );
    expect(await screen.findByText('This company no longer records you as a member.')).toBeTruthy();
    expect(screen.queryByText('Certificate records')).toBeNull();
    await view.rerender(certificatesPage);
    await act(async () => screen.getByTestId('certificates-scroll').props.refreshControl.props.onRefresh());
    expect(await screen.findByText('Transfer')).toBeTruthy();
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it("opens a member's certificate records and none from another company for an ended association", async () => {
    view = await render(<SettingsScreen />, { wrapper });
    expect(await screen.findByText('Personal information')).toBeTruthy();
    expect(screen.queryByText('Company details')).toBeNull();
    expect(api.get.mock.calls.filter(([url]) => url === COMPANY_ENDPOINTS.DETAIL(ADMINISTERED.uuid))).toHaveLength(0);
    const registerReads = () =>
      api.get.mock.calls.filter(
        ([url]) =>
          url === URLS.OWNERSHIP ||
          url === URLS.DETAIL(MEMBER_RECORD.classes[0].uuid) ||
          /\/(register|holders|packs|class-rights|register-member-documents)\/|-holders\/$/.test(url),
      );
    await view.rerender(menu);
    expect(await screen.findByRole('button', { name: 'Documents', selected: true })).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: /Ledger|Activity|Issue shares|Transfer shares|Corrections|Inspection copies|Company pack|Reports|Documents navigation|Shareholders|Employee awards|Member access/,
      }),
    ).toBeNull();
    for (const page of [
      <ActivityScreen key="activity" route={{ key: 'activity', name: 'Activity', params: undefined }} />,
      <InspectionCopiesScreen key="copies" />,
      <CompanyPackScreen key="pack" />,
      <ShareholdersScreen key="shareholders" />,
      <MemberAccessScreen
        key="access"
        route={{
          key: 'access',
          name: 'MemberAccess',
          params: { company: ADMINISTERED.uuid, inviteMember: HOLDER_A.member },
        }}
      />,
      <ShareholderScreen key="shareholder" route={{ key: 'shareholder', name: 'Shareholder', params: shareholder }} />,
      <ShareholderScreen
        key="member-company"
        route={{
          key: 'member-company',
          name: 'Shareholder',
          params: { company: MEMBER_RECORD.company.uuid, member: MEMBER_RECORD.member },
        }}
      />,
      <EmployeeSchemeScreen key="scheme" />,
      <LedgerScreen key="ledger" route={{ key: 'ledger', name: 'Ledger' }} />,
      <IssueSharesScreen key="issues" route={{ key: 'issues', name: 'IssueShares', params: undefined }} />,
      <TransferSharesScreen key="transfers" route={{ key: 'transfers', name: 'TransferShares', params: undefined }} />,
      <CorrectionsScreen key="corrections" route={{ key: 'corrections', name: 'Corrections', params: undefined }} />,
      <ShareClassScreen
        key="setup"
        route={{ key: 'setup', name: 'RegisterSetup', params: { company: MEMBER_RECORD.company.uuid } }}
      />,
      <TransferPreparationScreen
        key="transfer"
        route={{
          key: 'transfer',
          name: 'TransferPreparation',
          params: { company: MEMBER_RECORD.company.uuid, token, fromMember: MEMBER_RECORD.member },
        }}
      />,
      <ShareClassScreen
        key="class"
        route={{ key: 'class', name: 'ShareClass', params: { company: MEMBER_RECORD.company.uuid, token } }}
      />,
      <EmployeeAwardScreen
        key="award"
        route={{
          key: 'award',
          name: 'EmployeeAward',
          params: { company: MEMBER_RECORD.company.uuid, token: MEMBER_RECORD.classes[0].uuid, award: 'own-award' },
        }}
      />,
    ]) {
      await view.rerender(page);
      expect(await screen.findByText('Choose company on Dashboard')).toBeTruthy();
    }
    const peopleReads = () =>
      api.get.mock.calls.filter(([url]) =>
        /\/(register-people|register-award[a-z-]*|register-allotments|register-grants|register-transfers|register-imports|register-particulars-changes|member-invitations|member-associations)\//.test(
          url,
        ),
      );
    await view.rerender(<CertificatesScreen route={{ key: 'member', name: 'Certificates', params: undefined }} />);
    expect(await screen.findByText('Transfer')).toBeTruthy();
    expect(screen.queryByText('Supporting documents')).toBeNull();
    expect(registerReads()).toHaveLength(0);
    expect(peopleReads()).toHaveLength(0);
    expect(outputPosts()).toHaveLength(0);
    administered = true;
    appointed = true;
    own = { ...ADMINISTRATION, capabilities: ['read_register'] };
    await act(async () => {
      await client.refetchQueries({
        queryKey: ownershipCompaniesKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
      });
      await client.refetchQueries({ queryKey: ownAppointmentsKey(owner), exact: true });
    });
    await view.rerender(dashboard);
    await fireEvent.press(await screen.findByRole('button', { name: 'Switch company' }));
    expect(screen.getByRole('button', { name: `${PAST_RECORD.company.name}, Member` })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: `${ADMINISTERED.name}, Company administrator` }));
    expect(await screen.findByLabelText('Issued shares: 30')).toBeTruthy();
    expect(screen.getByText('Company administrator')).toBeTruthy();
    expect(screen.getByLabelText('Current shareholders: 26')).toBeTruthy();
    expect(screen.queryByLabelText(/^Your shares/)).toBeNull();
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Explore Founders (FND), 30 issued shares, 100.00% of company issued shares',
      }),
    );
    expect(
      await screen.findByRole('button', { name: 'Highlight Synthetic Holder 1’s holding, 5 shares, 16.67% of FND' }),
    ).toBeTruthy();
    expect(screen.getByText('1–10 of 26 shareholders')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next (Class shareholders)' }));
    expect(await screen.findByText('11–20 of 26 shareholders')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next (Class shareholders)' }));
    expect(await screen.findByText('21–26 of 26 shareholders')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to overview' }));
    for (const incomplete of ['empty-page', 'single-row', 'short-page'] as const) {
      ownershipMode = incomplete;
      await act(async () => screen.getByTestId('dashboard-scroll').props.refreshControl.props.onRefresh());
      await fireEvent.press(await screen.findByRole('button', { name: /^Explore Founders \(FND\),/ }));
      expect(await screen.findByText('The class’s shareholders could not be confirmed.')).toBeTruthy();
      expect(screen.queryByText('Synthetic Split A')).toBeNull();
      expect(screen.queryByText('Synthetic Split B')).toBeNull();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Back to overview' }));
    }
    ownershipMode = 'valid-split';
    await act(async () => screen.getByTestId('dashboard-scroll').props.refreshControl.props.onRefresh());
    await fireEvent.press(await screen.findByRole('button', { name: /^Explore Founders \(FND\),/ }));
    expect(
      await screen.findByRole('button', { name: 'Highlight Synthetic Split A’s holding, 65 shares, 65.00% of FND' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Highlight Synthetic Split B’s holding, 35 shares, 35.00% of FND' }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to overview' }));
    ownershipMode = 'empty-class';
    await act(async () => screen.getByTestId('dashboard-scroll').props.refreshControl.props.onRefresh());
    await fireEvent.press(await screen.findByRole('button', { name: /^Explore Founders \(FND\),/ }));
    expect(await screen.findByText('No current shareholders yet.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to overview' }));
    ownershipMode = 'paged';
    await act(async () => screen.getByTestId('dashboard-scroll').props.refreshControl.props.onRefresh());
    await fireEvent.press(await screen.findByRole('button', { name: /^Explore Founders \(FND\),/ }));
    expect(
      await screen.findByRole('button', { name: 'Highlight Synthetic Holder 1’s holding, 5 shares, 16.67% of FND' }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Class details (Founders)' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('ShareClass', founders);
    expect(
      registerReads().every(
        ([url, config]) =>
          url === URLS.OWNERSHIP_HOLDERS(FOUNDERS.uuid) ||
          Object.values((config as { params: object }).params).includes(ADMINISTERED.uuid),
      ),
    ).toBe(true);
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it('reads the team only with current administration and revokes only the confirmed appointment or request', async () => {
    view = await render(<TeamScreen />, { wrapper });
    expect(
      await screen.findByText(
        'Current personal Manage company information and team authority is required to read or change other appointments.',
      ),
    ).toBeTruthy();
    expect(api.get.mock.calls.filter(([url]) => url === `${APPOINTMENTS}team/`)).toHaveLength(0);
    own = ADMINISTRATION;
    await act(async () => screen.getByTestId('team-scroll').props.refreshControl.props.onRefresh());
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Revoke appointment \(Synthetic Register Reader/ }),
    );
    const revocations = () => api.post.mock.calls.filter(([url]) => url.endsWith('/revoke/'));
    expect(revocations()).toHaveLength(0);
    const restoreTeam = await pauseAccountRead();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Revoke (appointment)' })).toBeNull());
    await restoreTeam();
    await screen.findByRole('button', { name: 'Revoke (appointment)', disabled: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke (appointment)' }));
    expect(revocations()).toEqual([[`${APPOINTMENTS}${READER.uuid}/revoke/`, {}, expect.anything()]]);
    expect(await screen.findByText('Revoked')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Revoke appointment \(Synthetic Register Reader/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Revoke appointment \(Synthetic Administered Company/ })).toBeNull();
    await view.rerender(<YourAppointments />);
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Revoke appointment \(Synthetic Administered Company/ }),
    );
    expect(screen.getByText(/^Permanently remove your appointment for Synthetic Administered Company\?/)).toBeTruthy();
    expect(revocations()).toHaveLength(1);
    await view.rerender(<AuthorityScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: /^Synthetic Administered Company \(authority request .+, admitted\)$/,
      }),
    );
    expect(mockNavigate).toHaveBeenCalledWith('AuthorityRequest', { uuid: ADMITTED.uuid });
    await view.rerender(
      <AuthorityRequestScreen
        route={{ key: 'authority', name: 'AuthorityRequest', params: { uuid: ADMITTED.uuid } }}
      />,
    );
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Revoke appointment (Synthetic Administered Company)',
        disabled: false,
      }),
    );
    const authorityPosts = () => api.post.mock.calls.filter(([url]) => url.startsWith(AUTHORITY_REQUESTS));
    expect(authorityPosts()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke (appointment)' }));
    expect(authorityPosts()).toEqual([[`${AUTHORITY_REQUESTS}${ADMITTED.uuid}/revoke/`, {}, expect.anything()]]);
    expect(await screen.findByText('Appointment revoked')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Revoke appointment/ })).toBeNull();
    await view.rerender(
      <AuthorityRequestScreen route={{ key: 'pending', name: 'AuthorityRequest', params: { uuid: PENDING.uuid } }} />,
    );
    const establish = { name: 'Establish appointment (Synthetic Draft Company)', disabled: false };
    await fireEvent.press(await screen.findByRole('button', establish));
    expect(screen.getByText('Accept the authority declaration and Terms.')).toBeTruthy();
    expect(authorityPosts()).toHaveLength(1);
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Accept authority declaration and Terms for Synthetic Draft Company' }),
    );
    await fireEvent.press(screen.getByRole('button', establish));
    expect(authorityPosts().slice(1)).toEqual([
      [
        `${AUTHORITY_REQUESTS}${PENDING.uuid}/admit/`,
        expect.objectContaining({ acceptDeclaration: true }),
        expect.anything(),
      ],
    ]);
    await view.rerender(menu);
    expect(await screen.findByRole('button', { name: 'Reports' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Company pack' })).toBeNull();
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it("opens an administered company's Ledger and paged shareholders and deletes only a confirmed unused class", async () => {
    view = await render(<LedgerScreen route={{ key: 'ledger', name: 'Ledger' }} />, { wrapper });
    const foundersRow = await screen.findByRole('button', {
      name: /^Founders, 8 issued shares, FND · 2 current shareholders/,
    });
    expect(screen.queryByRole('button', { name: /^Elsewhere, / })).toBeNull();
    await fireEvent.press(foundersRow);
    expect(mockNavigate).toHaveBeenLastCalledWith('ShareClass', founders);
    unopenedPreference = true;
    await act(async () => screen.getByTestId('ledger-scroll').props.refreshControl.props.onRefresh());
    const selectClasses = { name: 'Select share classes' };
    const selectAll = (count: number) => screen.getByRole('checkbox', { name: `Select all, ${count} selected` });
    const reviewDeletion = () => screen.getByRole('button', { name: 'Review deletion (1)', disabled: false });
    expect(screen.queryByRole('checkbox')).toBeNull();
    await fireEvent.press(await screen.findByRole('button', selectClasses));
    expect(screen.queryByRole('button', { name: 'Add share class' })).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: /^Select Founders,/ }));
    expect(selectAll(1).props.accessibilityState.checked).toBe('mixed');
    expect(screen.queryByRole('button', { name: /^Review deletion/ })).toBeNull();
    await fireEvent.press(selectAll(1));
    expect(screen.getByRole('checkbox', { name: /^Select Preference shares,/ }).props.accessibilityState.checked).toBe(
      true,
    );
    expect(selectAll(2).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(reviewDeletion());
    expect(screen.getByText('Will be kept')).toBeTruthy();
    expect(screen.getAllByText('Issued shares keep this class in the register.').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
    expect(selectAll(2).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel selection' }));
    await fireEvent.press(screen.getByRole('button', selectClasses));
    expect(selectAll(0).props.accessibilityState.checked).toBe(false);
    await fireEvent.press(selectAll(0));
    await fireEvent.press(reviewDeletion());
    await fireEvent.press(screen.getByRole('button', { name: 'Delete', disabled: false }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Close', disabled: false }));
    expect(api.delete).toHaveBeenCalledWith(
      URLS.DETAIL(PREFERENCE.uuid),
      expect.objectContaining({ params: { expected_updated_at: preferenceUpdatedAt } }),
    );
    expect(await screen.findByText('1 share class deleted.')).toBeTruthy();
    expect(screen.queryByRole('button', selectClasses)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add share class' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('RegisterSetup', setup);
    await view.rerender(<ShareholdersScreen />);
    expect(await screen.findByText('5 FND shares · 62.50% of class')).toBeTruthy();
    expect(screen.getByText('1–2 of 2 people')).toBeTruthy();
    expect(screen.queryByText('Synthetic Elsewhere Holder')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Synthetic Holder A, 5 FND shares · 62.50% of class' }));
    expect(mockNavigate).toHaveBeenCalledWith('Shareholder', shareholder);
    await fireEvent.press(await screen.findByRole('button', { name: 'Add shareholder', disabled: false }));
    expect(screen.getByText('Source of shares')).toBeTruthy();
    expect(screen.getByText('Founders · FND')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Record existing holdings' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('RegisterSetup', adding);
    await fireEvent.press(screen.getByRole('button', { name: 'Issue new shares' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', { ...founders, member: 'new' });
    await fireEvent.press(screen.getByRole('button', { name: 'Transfer existing shares' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('TransferPreparation', founders);
    await fireEvent.press(screen.getByRole('button', { name: 'Add person without shares' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Synthetic Recipient');
    await fireEvent.changeText(screen.getByLabelText('Residential address'), 'Synthetic address');
    let finishCheck: () => void = () => undefined;
    appointmentsWait = new Promise<void>((resolve) => {
      finishCheck = resolve;
    });
    const registrations = () => api.post.mock.calls.filter(([url]) => url === URLS.REGISTER_PEOPLE);
    const readsBeforeSave = api.get.mock.calls.filter(([url]) => url === APPOINTMENTS).length;
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    expect(api.get.mock.calls.filter(([url]) => url === APPOINTMENTS)).toHaveLength(readsBeforeSave + 1);
    expect(registrations()).toHaveLength(0);
    expect(client.isFetching({ queryKey: ownAppointmentsKey(owner), exact: true })).toBe(0);
    appointmentsWait = null;
    finishCheck();
    expect(await screen.findByText('Synthetic Recipient added. No shares assigned.')).toBeTruthy();
    expect(registrations()).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to shareholders' }));
    expect(screen.getByText('People without shares')).toBeTruthy();
    expect(screen.getByText('5 FND shares · 62.50% of class')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add shares (Synthetic Recipient)' }));
    expect(screen.queryByRole('button', { name: 'Add person without shares' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Issue new shares' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', {
      ...founders,
      member: (registrations()[0][1] as { member: string }).member,
    });
    let finishAccessRead: () => void = () => undefined;
    appointmentsWait = new Promise<void>((resolve) => {
      finishAccessRead = resolve;
    });
    let accessRead: Promise<void> = Promise.resolve();
    await act(async () => {
      accessRead = client.refetchQueries({ queryKey: ownAppointmentsKey(owner), exact: true });
    });
    for (const page of [
      <MemberAccessScreen key="access" route={{ key: 'access', name: 'MemberAccess', params: undefined }} />,
      <ShareholdersScreen key="shareholders" />,
      <EmployeeSchemeScreen key="scheme" />,
      <IssueSharesScreen key="issue" route={{ key: 'issue', name: 'IssueShares', params: undefined }} />,
      <TransferSharesScreen key="transfer" route={{ key: 'transfer', name: 'TransferShares', params: undefined }} />,
      <CorrectionsScreen key="corrections" route={{ key: 'corrections', name: 'Corrections', params: undefined }} />,
      <CompanyPackScreen key="pack" />,
      <InspectionCopiesScreen key="copies" />,
    ]) {
      await view.rerender(page);
      expect(screen.getByText('Loading the register…')).toBeTruthy();
      expect(screen.queryByText(/The selected company is unavailable for this page/)).toBeNull();
    }
    await act(async () => {
      appointmentsWait = null;
      finishAccessRead();
      await accessRead;
    });
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it('revokes member access only after confirmation and retries an interrupted invitation', async () => {
    view = await render(dashboard, { wrapper });
    const finishAccessAccountRead = await pauseAccountRead();
    await view.rerender(<MemberAccessScreen route={{ key: 'access', name: 'MemberAccess', params: undefined }} />);
    expect(screen.getByText('Loading the register…')).toBeTruthy();
    expect(screen.queryByText(/The selected company is unavailable for this page/)).toBeNull();
    await finishAccessAccountRead();
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Revoke access (Synthetic Holder A, holder-a@example.test)' }),
    );
    await fireEvent.changeText(screen.getByLabelText('Company action reason'), 'Synthetic revocation reason');
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke access for Synthetic Holder A' }));
    const accessPosts = () => api.post.mock.calls.filter(([url]) => /\/member-associations\/|send-email\/$/.test(url));
    expect(screen.getByText('They lose access to their own records. Relinking needs a new invitation.')).toBeTruthy();
    expect(accessPosts()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() =>
      expect(accessPosts()).toEqual([
        [
          URLS.MEMBER_ASSOCIATION_REVOKE(LINK.uuid),
          expect.objectContaining({ appointment: ADMINISTRATION.uuid, reason: 'Synthetic revocation reason' }),
          expect.anything(),
        ],
      ]),
    );
    expect(await screen.findByText('Revoked access')).toBeTruthy();
    expect(api.get.mock.calls.filter(([url]) => url === URLS.HOLDERS(ELSEWHERE.uuid))).toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'Revoke access (Synthetic Holder B, holder-b@example.test)' }),
    ).toBeTruthy();
    const memberInvitationPage = (member: string) => (
      <MemberAccessScreen
        route={{
          key: 'retained-invitation',
          name: 'MemberAccess',
          params: { company: ADMINISTERED.uuid, inviteMember: member },
        }}
      />
    );
    await view.rerender(memberInvitationPage(HOLDER_A.member));
    await fireEvent.changeText(await screen.findByLabelText('Intended recipient email'), 'holder-a@example.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Send (invitation)', disabled: false }));
    const retryInvitation = await screen.findByRole('button', {
      name: 'Retry original company member action',
      disabled: false,
    });
    const staleInvitationAction = retryInvitation.props.onAccessibilityTap;
    expect(jest.mocked(usePreventRemove)).toHaveBeenLastCalledWith(true, expect.any(Function));
    const invitationPosts = () => api.post.mock.calls.filter(([url]) => url === URLS.MEMBER_INVITATION_SEND_EMAIL);
    expect(invitationPosts()).toHaveLength(1);
    directoryFailure = true;
    await refetchExact(ownershipCompaniesKey(owner));
    expect(await screen.findByText('Your company access could not be confirmed.')).toBeTruthy();
    expect(screen.queryByLabelText('Intended recipient email')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry original company member action' })).toBeNull();
    await act(async () => staleInvitationAction());
    expect(invitationPosts()).toHaveLength(1);
    directoryFailure = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect((await screen.findByLabelText('Intended recipient email')).props.value).toBe('holder-a@example.test');
    const recoveredInvitation = await screen.findByRole('button', {
      name: 'Retry original company member action',
      disabled: false,
    });
    expect(screen.getByRole('button', { name: 'Member or award recipient: Synthetic Holder A' })).toBeTruthy();
    await fireEvent.press(recoveredInvitation);
    expect(
      await screen.findByText('The invitation email was accepted for sending. Awaiting the recipient’s acceptance.'),
    ).toBeTruthy();
    expect(invitationPosts()).toHaveLength(2);
    expect(invitationPosts()[1][1]).toEqual(invitationPosts()[0][1]);
    expect(invitationPosts()[0][1]).toEqual({
      operationId: expect.any(String),
      company: ADMINISTERED.uuid,
      member: HOLDER_A.member,
      appointment: ADMINISTRATION.uuid,
      intendedEmail: 'holder-a@example.test',
    });
    await view.rerender(memberInvitationPage(HOLDER_B.member));
    expect((await screen.findByLabelText('Intended recipient email')).props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Member or award recipient: Synthetic Holder B' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry original company member action' })).toBeNull();
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it('records an employee award and its vesting only for the chosen class and person', async () => {
    view = await render(scheme, { wrapper });
    expect(await screen.findByText(REGISTER_AWARD_COPY.EMPTY)).toBeTruthy();
    expect(screen.getByText('Founders · FND')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: REGISTER_AWARD_COPY.SUBMIT, disabled: false }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Recipient: New person' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder B/ }));
    await fireEvent.changeText(screen.getByLabelText(REGISTER_AWARD_COPY.SHARES), '40');
    await fireEvent.press(screen.getByRole('button', { name: 'Document. Choose file' }));
    await screen.findByRole('button', { name: 'Document, synthetic.pdf. Choose file' });
    await fireEvent.changeText(screen.getByLabelText('Terms'), 'Synthetic award terms');
    await fireEvent.changeText(screen.getByLabelText('Schedule'), 'Synthetic vesting schedule');
    await fireEvent.press(screen.getByRole('button', { name: REGISTER_AWARD_COPY.SUBMIT }));
    const agreement = `${HOLDER_B.name} (employee award, agreement ${formatDate(utcToday())})`;
    await fireEvent.press(await screen.findByRole('button', { name: agreement }));
    const recorded = awards[0];
    expect(awardPosts()).toEqual([
      [
        URLS.REGISTER_AWARDS,
        {
          operationId: recorded.uuid,
          appointment: ADMINISTRATION.uuid,
          tokenId: FOUNDERS.uuid,
          member: HOLDER_B.member,
          newMember: false,
          shares: '40',
          termsOn: utcToday(),
          terms: 'Synthetic award terms',
          schedule: 'Synthetic vesting schedule',
          agreementEvidence: evidence,
        },
        expect.anything(),
      ],
    ]);
    const awarded = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, award: recorded.uuid };
    expect(mockNavigate).toHaveBeenCalledWith('EmployeeAward', awarded);
    awardPage = <EmployeeAwardScreen route={{ key: 'awarded', name: 'EmployeeAward', params: awarded }} />;
    await view.rerender(awardPage);
    expect(await screen.findByText('40 shares promised')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Record vesting', disabled: false }));
    await fireEvent.changeText(screen.getByLabelText('Shares in this event'), '10');
    await fireEvent.press(screen.getByRole('button', { name: 'Document. Choose file' }));
    await screen.findByRole('button', { name: 'Document, synthetic.pdf. Choose file' });
    loseVestingReply = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Record vesting' }));
    await screen.findByText(REGISTER_AWARD_COPY.VESTING_FAILED);
    const pendingVesting = vestings[0].uuid;
    const staleVestingAction = screen.getByRole('button', { name: 'Record vesting' }).props.onAccessibilityTap;
    preferencesFailure = true;
    await refetchExact(USER_PREFERENCES_QUERY_KEY);
    expect(await screen.findByText('Your account could not be loaded.')).toBeTruthy();
    expect(screen.queryByLabelText('Shares in this event')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Record vesting' })).toBeNull();
    await act(async () => staleVestingAction());
    expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARD_VESTING(pendingVesting))).toHaveLength(0);
    preferencesFailure = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Record vesting' });
    expect(screen.getByLabelText('Shares in this event').props.value).toBe('10');
    expect(screen.getByRole('button', { name: 'Document, synthetic.pdf. Choose file' })).toBeTruthy();
    expect(mockMissingCopies.has('file:///cache/picked/synthetic.pdf')).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Record vesting' }));
    expect(await screen.findByText('Vesting history')).toBeTruthy();
    expect(api.get.mock.calls).toContainEqual([URLS.REGISTER_AWARD_VESTING(pendingVesting), expect.anything()]);
    expect(awardPosts().slice(1)).toEqual([
      [
        URLS.REGISTER_AWARD_VESTINGS,
        {
          operationId: vestings[0].uuid,
          appointment: ADMINISTRATION.uuid,
          award: recorded.uuid,
          shares: '10',
          vestedOn: utcToday(),
          evidence,
        },
        expect.anything(),
      ],
    ]);
    await fireEvent.press(await screen.findByRole('button', { name: 'Issue vested shares' }));
    const vestedIssue = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, award: recorded.uuid };
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', vestedIssue);
    await view.rerender(<IssueSharesScreen route={{ key: 'vested', name: 'IssueShares', params: vestedIssue }} />);
    expect(await screen.findByText('10 vested shares available to issue')).toBeTruthy();
    await settled();
    expect(screen.getByRole('radio', { name: 'Non-paid issue', checked: true })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.SHARES), '10');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.COMPANY_EVENT_ON), utcToday());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.DIRECTOR), 'Synthetic Director');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.AUTHORITY_REFERENCE), 'Synthetic minute');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.REASON), 'Vested award issue');
    await fireEvent.press(screen.getByRole('button', { name: 'Authority document. Choose file' }));
    await screen.findByRole('button', { name: 'Authority document, synthetic.pdf. Choose file' });
    expect(issuePosts()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Prepare issue' }));
    expect(await screen.findByRole('button', { name: 'Approve and issue', disabled: false })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel (Review share issue)' }));
    expect(await screen.findByRole('button', { name: grantSummary })).toBeTruthy();
    await settled();
    expect(screen.getByText('Needs a decision · 1')).toBeTruthy();
    expect(screen.getByLabelText('Status: Prepared')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Record issue/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Review and approve \(grant for Synthetic Holder B / })).toBeTruthy();
    const grant = grants[0];
    const preview = [
      URLS.REGISTER_GRANT_PREVIEW(grant.uuid),
      { ...decision('approve'), ...combined },
      expect.anything(),
    ];
    expect(issuePosts()).toEqual([
      [
        URLS.REGISTER_GRANTS,
        {
          operationId: grant.uuid,
          appointment: ADMINISTRATION.uuid,
          tokenId: FOUNDERS.uuid,
          member: HOLDER_B.member,
          newMember: false,
          award: recorded.uuid,
          shares: '10',
          companyEventOn: utcToday(),
          termsOn: utcToday(),
          terms: 'Synthetic award terms',
          approvingDirector: 'Synthetic Director',
          authorityReference: 'Synthetic minute',
          reason: 'Vested award issue',
          authorityEvidence: evidence,
          termsEvidence: recorded.agreementEvidence,
          acceptanceRequired: false,
          acceptanceEvidence: null,
        },
        expect.anything(),
      ],
      preview,
    ]);
    await view.rerender(awardPage);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: /^10 shares, prepared .+ \(issue from the award for Synthetic Holder B\), Prepared$/,
      }),
    );
    const issueRecord = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, record: grant.uuid };
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', issueRecord);
    await view.rerender(dashboard);
    const attention = await screen.findByRole('button', { name: '1 decision to review' });
    expect(screen.getAllByText(/^(Needs attention|Ownership overview)$/).map((node) => node.props.children)).toEqual([
      'Needs attention',
      'Ownership overview',
    ]);
    await fireEvent.press(attention);
    const attentionFilter = { company: ADMINISTERED.uuid, attention: true };
    expect(mockNavigate).toHaveBeenLastCalledWith('Activity', attentionFilter);
    await view.rerender(<ActivityScreen route={{ key: 'activity', name: 'Activity', params: attentionFilter }} />);
    const pendingGrant = await screen.findByRole('button', { name: /^Award issue · Synthetic Holder B/ });
    client.setQueryData(grantsKey(owner, FOUNDERS.uuid), []);
    await fireEvent.press(pendingGrant);
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', issueRecord);
    await view.rerender(<IssueSharesScreen route={{ key: 'record', name: 'IssueShares', params: founders }} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Prepare (issue)' }));
    expect(await screen.findByRole('radio', { name: 'Investor issue' })).toBeTruthy();
    await view.rerender(<IssueSharesScreen route={{ key: 'record', name: 'IssueShares', params: issueRecord }} />);
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Review and approve \(grant for Synthetic Holder B / }),
    );
    expect(await screen.findByText('Approval records this issue and updates ownership immediately.')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Approve and issue', disabled: false }));
    expect(await screen.findByText('Issued · 1')).toBeTruthy();
    expect(issuePosts().slice(2)).toEqual([
      preview,
      [URLS.REGISTER_GRANT_DECIDE(grant.uuid), { ...decided('approve'), ...combined }, expect.anything()],
    ]);
    expect(awardPosts()).toHaveLength(2);
    expect(transferPosts()).toHaveLength(0);
  });

  it('prepares share issues and a transfer only for the chosen class and people', async () => {
    view = await render(<ShareholderScreen route={{ key: 'holder-a', name: 'Shareholder', params: shareholder }} />, {
      wrapper,
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Change holdings' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Transfer in' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('TransferPreparation', { ...founders, toMember: HOLDER_A.member });
    await fireEvent.press(screen.getByRole('button', { name: 'Issue new shares' }));
    const investorIssue = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, member: HOLDER_A.member };
    expect(mockNavigate).toHaveBeenLastCalledWith('IssueShares', investorIssue);
    await view.rerender(<IssueSharesScreen route={{ key: 'investor', name: 'IssueShares', params: investorIssue }} />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Non-paid issue' }));
    expect(await screen.findByRole('button', { name: 'Issue to: Synthetic Holder A' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.SHARES), '5');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_GRANT_COPY.COMPANY_EVENT_ON), utcToday());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Investor issue' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Issue to: Synthetic Holder A' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder B/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Non-paid issue' }));
    expect(screen.getByLabelText(REGISTER_GRANT_COPY.SHARES).props.value).toBe('');
    await fireEvent.press(screen.getByRole('button', { name: 'Issue to: Synthetic Holder B' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder A/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Investor issue' }));
    expect(await screen.findByRole('button', { name: 'Issue to: Synthetic Holder A' })).toBeTruthy();
    await settled();
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.SHARES), '2');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.CONSIDERATION), '20');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(screen.getByLabelText('Agreement reference'), 'Synthetic agreement');
    await fireEvent.changeText(screen.getByLabelText('Agreement terms'), 'Fully paid in AUD');
    await fireEvent.press(screen.getByRole('button', { name: 'Agreement document. Choose file' }));
    await screen.findByRole('button', { name: 'Agreement document, synthetic.pdf. Choose file' });
    await fireEvent.changeText(screen.getByLabelText('Amount received (AUD)'), '20');
    await fireEvent.press(screen.getByRole('button', { name: 'Receipt document. Choose file' }));
    await screen.findByRole('button', { name: 'Receipt document, synthetic.pdf. Choose file' });
    await fireEvent.changeText(screen.getByLabelText('Receipt date'), '2026-02-31');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Enter a receipt date no later than today (UTC).')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Receipt date'), utcToday());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.COMPANY_EVENT_ON), utcToday());
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.DIRECTOR), 'Synthetic Director');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.AUTHORITY_REFERENCE), 'Synthetic minute');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_ALLOTMENT_COPY.REASON), 'External capital');
    await fireEvent.press(screen.getByRole('button', { name: 'Authority document. Choose file' }));
    await screen.findByRole('button', { name: 'Authority document, synthetic.pdf. Choose file' });
    await fireEvent.press(screen.getByRole('button', { name: REGISTER_ALLOTMENT_COPY.SUBMIT }));
    expect(await screen.findByRole('button', { name: allotmentSummary })).toBeTruthy();
    await settled();
    const allotment = allotments[0];
    expect(issuePosts()).toEqual([
      [
        URLS.REGISTER_ALLOTMENTS,
        {
          operationId: allotment.uuid,
          appointment: ADMINISTRATION.uuid,
          tokenId: FOUNDERS.uuid,
          member: HOLDER_A.member,
          newMember: false,
          shares: '2',
          companyEventOn: utcToday(),
          consideration: '20.00',
          receivedAmount: '20.00',
          currency: 'AUD',
          agreementReference: 'Synthetic agreement',
          agreementOn: utcToday(),
          terms: 'Fully paid in AUD',
          receivedOn: utcToday(),
          approvingDirector: 'Synthetic Director',
          authorityReference: 'Synthetic minute',
          reason: 'External capital',
          authorityEvidence: evidence,
          agreementEvidence: evidence,
          receiptEvidence: evidence,
        },
        expect.anything(),
      ],
    ]);
    await fireEvent.press(
      screen.getByRole('button', { name: /^Review and approve \(allotment for Synthetic Holder A / }),
    );
    expect(await screen.findByText('Ownership impact')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Approve', disabled: false }));
    expect(await screen.findByText('Issued · 2')).toBeTruthy();
    expect(issuePosts().slice(1)).toEqual([
      [URLS.REGISTER_ALLOTMENT_PREVIEW(allotment.uuid), { ...decision('approve'), ...combined }, expect.anything()],
      [URLS.REGISTER_ALLOTMENT_DECIDE(allotment.uuid), { ...decided('approve'), ...combined }, expect.anything()],
    ]);
    await view.rerender(<ShareholderScreen route={{ key: 'transferor', name: 'Shareholder', params: shareholder }} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Change holdings' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Transfer out' }));
    const transferFrom = { company: ADMINISTERED.uuid, token: FOUNDERS.uuid, fromMember: HOLDER_A.member };
    expect(mockNavigate).toHaveBeenLastCalledWith('TransferPreparation', transferFrom);
    await view.rerender(
      <TransferPreparationScreen route={{ key: 'transfer', name: 'TransferPreparation', params: transferFrom }} />,
    );
    expect(await screen.findByRole('button', { name: 'From: Synthetic Holder A' })).toBeTruthy();
    await settled();
    await fireEvent.press(screen.getByRole('button', { name: 'To: none chosen' }));
    expect(screen.queryByRole('radio', { name: /^Synthetic Holder A/ })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder B/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'From: Synthetic Holder A' }));
    expect(screen.queryByRole('radio', { name: /^Synthetic Holder B/ })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder A/ }));
    expect(screen.getByRole('button', { name: 'To: Synthetic Holder B' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(REGISTER_TRANSFER_COPY.SHARES), '1');
    await fireEvent.changeText(screen.getByLabelText(REGISTER_TRANSFER_COPY.COMPANY_EVENT_ON), utcToday());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(screen.getByLabelText('Transfer terms'), 'Gift for no consideration');
    await fireEvent.press(screen.getByRole('button', { name: 'Signed transfer instrument. Choose file' }));
    await screen.findByRole('button', { name: 'Signed transfer instrument, synthetic.pdf. Choose file' });
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(screen.getByLabelText(REGISTER_TRANSFER_COPY.DIRECTOR), 'Synthetic Director');
    await fireEvent.changeText(screen.getByLabelText('Authority reference'), 'Synthetic transfer minute');
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Family gift');
    await fireEvent.press(screen.getByRole('button', { name: 'Authority document. Choose file' }));
    await screen.findByRole('button', { name: 'Authority document, synthetic.pdf. Choose file' });
    expect(transferPosts()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: REGISTER_TRANSFER_COPY.SUBMIT }));
    await waitFor(() => expect(mockNavigate).toHaveBeenLastCalledWith('TransferShares', expect.anything()));
    const transfer = transfers[0];
    const landed = {
      company: ADMINISTERED.uuid,
      token: FOUNDERS.uuid,
      record: transfer.uuid,
      outcome: REGISTER_TRANSFER_COPY.PREPARED,
    };
    expect(mockNavigate).toHaveBeenLastCalledWith('TransferShares', landed);
    expect(transferPosts()).toEqual([
      [
        URLS.REGISTER_TRANSFERS,
        {
          operationId: transfer.uuid,
          appointment: ADMINISTRATION.uuid,
          tokenId: FOUNDERS.uuid,
          fromMember: HOLDER_A.member,
          toMember: HOLDER_B.member,
          newMember: false,
          shares: '1',
          companyEventOn: utcToday(),
          signedOn: utcToday(),
          lodgedOn: utcToday(),
          terms: 'Gift for no consideration',
          approvingDirector: 'Synthetic Director',
          authorityReference: 'Synthetic transfer minute',
          reason: 'Family gift',
          authorityEvidence: evidence,
          instrumentEvidence: evidence,
        },
        expect.anything(),
      ],
    ]);
    await view.rerender(<TransferSharesScreen route={{ key: 'transfers', name: 'TransferShares', params: landed }} />);
    expect(await screen.findByText(REGISTER_TRANSFER_COPY.PREPARED)).toBeTruthy();
    const transferSummary = 'Synthetic Holder A to Synthetic Holder B, 1 share. Show details and documents';
    expect(screen.getByRole('button', { name: transferSummary })).toBeTruthy();
    expect(screen.getByText('Needs a decision · 1')).toBeTruthy();
    expect(screen.getByLabelText('Status: Prepared')).toBeTruthy();
    await settled();
    await fireEvent.press(screen.getByRole('button', { name: `${REGISTER_TRANSFER_COPY.PREPARE} (non-paid)` }));
    expect(mockNavigate).toHaveBeenLastCalledWith('TransferPreparation', founders);
    await fireEvent.press(
      screen.getByRole('button', {
        name: /^Review and approve \(transfer from Synthetic Holder A to Synthetic Holder B /,
      }),
    );
    expect(await screen.findByText('Ownership impact')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Approve', disabled: false }));
    expect(await screen.findByText('Transferred · 1')).toBeTruthy();
    const completed = { completeTransfer: true, applyAppointment: ADMINISTRATION.uuid };
    expect(transferPosts().slice(1)).toEqual([
      [URLS.REGISTER_TRANSFER_PREVIEW(transfer.uuid), { ...decision('approve'), ...completed }, expect.anything()],
      [URLS.REGISTER_TRANSFER_DECIDE(transfer.uuid), { ...decided('approve'), ...completed }, expect.anything()],
    ]);
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(3);
  });

  it('deletes a register entry only after confirmation and brings copied records for the chosen class', async () => {
    const certified = `issue of ${formatDate(CERTIFIED.companyEventOn)}`;
    view = await render(<CorrectionsScreen route={{ key: 'corrections', name: 'Corrections', params: undefined }} />, {
      wrapper,
    });
    const remove = await screen.findByRole('button', { name: `Delete (${certified}, Synthetic Holder 1)` });
    expect(screen.getByLabelText('Share movements: Synthetic Holder 1: +5')).toBeTruthy();
    expect(await screen.findByText('Copied opening')).toBeTruthy();
    expect(screen.getByLabelText('Status: Prepared')).toBeTruthy();
    const particulars = await screen.findByRole('button', { name: `${HOLDER_A.name}. Show details and documents` });
    expect(screen.getByText(`Address changed · ${formatShortDate(PARTICULARS_EDIT.asAt)}`)).toBeTruthy();
    expect(screen.queryByText(`${HOLDER_A.name} new address`)).toBeNull();
    await fireEvent.press(particulars);
    expect(screen.getByText(`${HOLDER_A.name} new address`)).toBeTruthy();
    const opening = `copied opening, record date ${formatDate(OPENING.asAt)}`;
    expect(screen.getByRole('button', { name: `Review (${opening})` })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Bring records (Founders)' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('RegisterSetup', bringing);
    api.delete.mockImplementationOnce(async () => ({ status: 204 }));
    await fireEvent.press(remove);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete (entry)' }));
    expect(
      await screen.findByText(`Issue of ${formatDate(CERTIFIED.companyEventOn)} for Synthetic Holder 1 deleted.`),
    ).toBeTruthy();
    expect(api.delete).toHaveBeenLastCalledWith(
      `${URLS.REGISTER_ENTRIES(FOUNDERS.uuid)}${CERTIFIED.uuid}/`,
      expect.anything(),
    );
    await fireEvent.press(screen.getByRole('button', { name: `Review (${opening})` }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Review import', disabled: false }));
    await waitFor(() => expect(importPosts()).toHaveLength(2));
    await settled();
    await fireEvent.press(screen.getByRole('button', { name: `Confirm (${opening})` }));
    expect(await screen.findByText(REGISTER_IMPORT_COPY.MIRROR_NOTE)).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirm import', disabled: false }));
    await waitFor(() => expect(importPosts()).toHaveLength(4));
    await settled();
    expect(importPosts()).toEqual([
      [URLS.REGISTER_IMPORT_PREVIEW(OPENING.uuid), decision('approve'), expect.anything()],
      [URLS.REGISTER_IMPORT_DECIDE(OPENING.uuid), decided('approve'), expect.anything()],
      [URLS.REGISTER_IMPORT_PREVIEW(OPENING.uuid), decision('apply'), expect.anything()],
      [URLS.REGISTER_IMPORT_DECIDE(OPENING.uuid), decided('apply'), expect.anything()],
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Correct copied opening (Founders)' }));
    expect(mockNavigate).toHaveBeenLastCalledWith('RegisterSetup', bringing);
    await view.rerender(<ShareClassScreen key="add" route={{ key: 'add', name: 'RegisterSetup', params: adding }} />);
    expect(await screen.findByText('Opening holdings')).toBeTruthy();
    expect(screen.getByLabelText('Record date').props.value).toBe(OPENING.asAt);
    expect(screen.getByLabelText('Current shares held').props.value).toBe('');
    expect(screen.queryByLabelText('Reason for correction')).toBeNull();
    expect(screen.queryByLabelText('Draft shareholders')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show company source copies' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel (shareholder edit)' }));
    expect(screen.getByText('1 shareholder in this draft')).toBeTruthy();
    expect(screen.getByText(HOLDER_A.name)).toBeTruthy();
    expect(screen.getByLabelText('Reason for correction')).toBeTruthy();
    expect(importPosts()).toHaveLength(4);
    await view.rerender(<ShareClassScreen route={{ key: 'opening', name: 'RegisterSetup', params: bringing }} />);
    await fireEvent.changeText(await screen.findByLabelText('Reason for correction'), 'Synthetic opening correction');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('2. Class rights, current step')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByLabelText('Review ledger')).toBeTruthy();
    const replacement = imports[0];
    expect(importPosts()[4]).toEqual([
      URLS.REGISTER_IMPORTS,
      {
        operationId: replacement.uuid,
        appointment: ADMINISTRATION.uuid,
        tokenId: FOUNDERS.uuid,
        asAt: OPENING.asAt,
        members: [{ ...holderA, shares: '5', enteredOn: '2026-10-26', allotments: [] }],
        ...copied,
        correctionOf: OPENING.uuid,
        reason: 'Synthetic opening correction',
      },
      expect.anything(),
    ]);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel (ledger setup)', disabled: false }));
    expect(mockNavigate).toHaveBeenLastCalledWith('Corrections', { company: ADMINISTERED.uuid, token: FOUNDERS.uuid });
    await settled();
    expect(awardPosts()).toHaveLength(0);
    expect(issuePosts()).toHaveLength(0);
    expect(transferPosts()).toHaveLength(0);
  });

  it('offers no register action under a read-only appointment', async () => {
    view = await render(awardPage, { wrapper });
    own = { ...ADMINISTRATION, capabilities: ['read_register'] };
    await refetchExact(ownAppointmentsKey(owner));
    await view.rerender(<ShareholdersScreen />);
    expect(await screen.findByText('5 FND shares · 62.50% of class')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add shareholder' })).toBeNull();
    await view.rerender(awardPage);
    expect(await screen.findByText(REGISTER_AWARD_COPY.READ_ONLY_NOTE)).toBeTruthy();
    expect(screen.getByText('40 shares promised')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Record vesting|End unissued rights|Correct)/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^10 shares, prepared/ })).toBeNull();
    await view.rerender(scheme);
    expect(await screen.findByText(REGISTER_AWARD_COPY.READ_ONLY_NOTE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: REGISTER_AWARD_COPY.SUBMIT })).toBeNull();
    expect(awardPosts()).toHaveLength(0);
    await view.rerender(<IssueSharesScreen route={{ key: 'read-only', name: 'IssueShares', params: undefined }} />);
    expect(await screen.findByText(REGISTER_ALLOTMENT_COPY.READ_ONLY_NOTE)).toBeTruthy();
    expect(screen.queryByText(REGISTER_GRANT_COPY.READ_ONLY_NOTE)).toBeNull();
    expect(await screen.findByText('Issued · 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: allotmentSummary })).toBeTruthy();
    expect(screen.getByRole('button', { name: grantSummary })).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: /^(Prepare \(issue\)|Prepare issue|Prepare$|Review and approve|Record issue|Reject)/,
      }),
    ).toBeNull();
    expect(issuePosts()).toHaveLength(0);
    const pending = { ...transfers[0], uuid: '48484848-4848-4848-8848-484848484848', status: 'submitted' as const };
    transfers = [
      { ...pending, stage: 'submitted', registerEntry: null, reviewedAt: null, decisions: [] },
      ...transfers,
    ];
    await view.rerender(
      <TransferSharesScreen route={{ key: 'read-only-transfers', name: 'TransferShares', params: undefined }} />,
    );
    expect(await screen.findByText(REGISTER_TRANSFER_COPY.READ_ONLY_NOTE)).toBeTruthy();
    await act(async () => screen.getByTestId('transfer-shares-scroll').props.refreshControl.props.onRefresh());
    expect(await screen.findByLabelText('Status: Prepared')).toBeTruthy();
    expect(screen.getByText('Transferred · 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Transfer \(non-paid\)|Review and approve|Reject)/ })).toBeNull();
    await view.rerender(<ShareholderScreen route={{ key: 'read-only', name: 'Shareholder', params: shareholder }} />);
    expect(await screen.findByText('Founders · FND')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Change holdings|Add shares)$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add (documents)' })).toBeNull();
    expect(transferPosts()).toHaveLength(0);
    await view.rerender(
      <CorrectionsScreen route={{ key: 'read-only-corrections', name: 'Corrections', params: undefined }} />,
    );
    await act(async () => screen.getByTestId('corrections-scroll').props.refreshControl.props.onRefresh());
    expect(await screen.findByText(REGISTER_IMPORT_COPY.READ_ONLY_NOTE)).toBeTruthy();
    await settled();
    expect(screen.getByLabelText('Share movements: Synthetic Holder 1: +5')).toBeTruthy();
    expect(screen.getAllByText('Copied opening correction')).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: /^(Delete|Approve|Apply|Reject|Review|Confirm|Bring records)( |$)/ }),
    ).toBeNull();
    const decidedImports = importPosts().length;
    await view.rerender(<LedgerScreen route={{ key: 'ledger', name: 'Ledger' }} />);
    expect(await screen.findByRole('button', { name: /^Founders, / })).toBeTruthy();
    await settled();
    expect(screen.queryByRole('button', { name: 'Add share class' })).toBeNull();
    await view.rerender(
      <ShareClassScreen route={{ key: 'read-only-setup', name: 'RegisterSetup', params: bringing }} />,
    );
    expect(await screen.findByText(REGISTER_IMPORT_COPY.READ_ONLY_NOTE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Continue|Confirm)$/ })).toBeNull();
    expect(importPosts()).toHaveLength(decidedImports);
    await view.rerender(<></>);
    client.removeQueries({
      queryKey: [...shareClassKey(FOUNDERS.uuid), owner.userUuid, owner.ownerAccountUuid],
      exact: true,
    });
    classReadFailure = true;
    await view.rerender(<ShareClassScreen route={{ key: 'failed-class', name: 'ShareClass', params: founders }} />);
    expect(
      await screen.findByText('This share class could not be loaded. It may be unavailable to this account.'),
    ).toBeTruthy();
    expect(screen.queryByText('Loading the share class…')).toBeNull();
    classReadFailure = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => {
      await client.invalidateQueries({ queryKey: classRightsKey(owner, FOUNDERS.uuid) });
    });
    await view.rerender(<ShareClassScreen route={{ key: 'founders', name: 'ShareClass', params: founders }} />);
    expect(await screen.findByText('No rights recorded.')).toBeTruthy();
    expect(screen.getByText('FND · Ordinary')).toBeTruthy();
    expect(screen.getByLabelText('Issued shares: 8')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
  });
});

describe('company setup and documents journey (steps share one fake server and run in order)', () => {
  let view: Awaited<ReturnType<typeof render>>;
  let preparedOpening: RegisterImport;
  const savedTerms = 'Preference dividends follow the company constitution.';
  const unopened = { company: ADMINISTERED.uuid, token: PREFERENCE.uuid };
  const preparePosts = () => importPosts().filter(([url]) => url === URLS.REGISTER_IMPORTS);
  const bytes = expect.objectContaining({ responseType: 'arraybuffer' });
  const shares = jest.mocked(Sharing.shareAsync);
  const sheet = (name: string) => [`file:///cache/ledova-document-views-v1/${name}`];
  beforeAll(resetServer);
  afterAll(async () => {
    await cleanup();
    client.clear();
  });

  it('saves edited company details and refuses an empty company name', async () => {
    client.clear();
    client.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
    client.setQueryData(USER_PREFERENCES_QUERY_KEY, { data: preferences });
    associated = true;
    administered = true;
    appointed = true;
    own = ADMINISTRATION;
    await AsyncStorage.setItem(companyChoiceKey, ADMINISTERED.uuid);
    view = await render(<SettingsScreen />, { wrapper });
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit (company)' }));
    await fireEvent.changeText(screen.getByLabelText('Company name'), ' ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save (company)' }));
    expect(screen.getByText('Give the company name.')).toBeTruthy();
    expect(api.patch).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Company name'), ADMINISTERED.name);
    await fireEvent.changeText(screen.getByLabelText('Trading name'), 'Synthetic trading name');
    await fireEvent.press(screen.getByRole('button', { name: 'Save (company)' }));
    expect(await screen.findByText('Company details were saved.')).toBeTruthy();
    expect(api.patch.mock.calls).toEqual([
      [COMPANY_ENDPOINTS.DETAIL(ADMINISTERED.uuid), { tradingName: 'Synthetic trading name' }, expect.anything()],
    ]);
    api.patch.mockClear();
    await view.rerender(<></>);
  });

  it("shows an approver a class's setup without letting them prepare it", async () => {
    rights = [
      {
        uuid: '42424242-4242-4242-8242-424242424242',
        token: PREFERENCE.uuid,
        revision: 1,
        appointment: ADMINISTRATION.uuid,
        summary: savedTerms,
        attributes: { voting: { type: 'general' } },
        effectiveDate: null,
        documentReference: '',
        documents: [
          {
            evidence: '44444444-4444-4444-8444-444444444444',
            company: ADMINISTERED.uuid,
            documentType: 'class_rights',
            providedBy: 'company',
            name: 'preference-rights.pdf',
            fileSize: 4,
            mimeType: 'application/pdf',
            sha256: 'a'.repeat(64),
          },
        ],
        idempotencyKey: '45454545-4545-4545-8545-454545454545',
        recordedBy: 1,
        recordedByName: PROFILE.fullName,
        createdAt: '2026-11-04T00:00:00Z',
      },
      ...rights,
    ];
    unopenedPreference = true;
    await act(async () => {
      await client.invalidateQueries({
        queryKey: registerClassesKey(owner),
        exact: true,
      });
    });
    own = { ...ADMINISTRATION, capabilities: ['approve'] };
    await refetchExact(ownAppointmentsKey(owner));
    view = await render(<ShareClassScreen route={{ key: 'approver-class', name: 'ShareClass', params: unopened }} />, {
      wrapper,
    });
    expect(await screen.findByText(savedTerms)).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Ledger setup' })).toBeNull();
    await view.rerender(<></>);
  });

  it("edits an unopened class's details during setup", async () => {
    own = ADMINISTRATION;
    await refetchExact(ownAppointmentsKey(owner));
    view = await render(<ShareClassScreen route={{ key: 'unopened-class', name: 'ShareClass', params: unopened }} />, {
      wrapper,
    });
    expect(await screen.findByRole('header', { name: 'Ledger setup' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Class details' })).toBeNull();
    expect(screen.getByLabelText('Class code: PRF')).toBeTruthy();
    const openingDate = '2026-11-14';
    const recordDate = screen.getByLabelText('Record date');
    await fireEvent.changeText(recordDate, openingDate);
    await fireEvent.press(screen.getByRole('button', { name: 'Edit (Class details)', disabled: false }));
    expect(screen.getByLabelText('Class name').props.value).toBe(PREFERENCE.name);
    expect(screen.queryByLabelText('Record date')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    expect(screen.getByRole('button', { name: '3. Shareholders', disabled: true })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Class name'), 'Discarded class name');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect((await screen.findByLabelText('Record date')).props.value).toBe(openingDate);
    expect(screen.getByLabelText('Record date')).toBe(recordDate);
    expect(screen.getByLabelText(`Class name: ${PREFERENCE.name}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit (Class details)', disabled: false }));
    await fireEvent.changeText(screen.getByLabelText('Class name'), 'Updated preference shares');
    const metadataEditor = screen.getByLabelText('Edit class details');
    await fireEvent.press(screen.getByRole('button', { name: 'Save', disabled: false }));
    expect(await screen.findByRole('button', { name: 'Check original save', disabled: false })).toBeTruthy();
    classReadFailure = true;
    await act(async () => {
      await client.refetchQueries({
        queryKey: [...shareClassKey(PREFERENCE.uuid), owner.userUuid, owner.ownerAccountUuid],
      });
    });
    expect(
      await screen.findByText('This share class could not be loaded. It may be unavailable to this account.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Edit class details')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Check original save' })).toBeNull();
    classReadFailure = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Check original save', disabled: false });
    expect(screen.getByLabelText('Edit class details') === metadataEditor).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Check original save', disabled: false }));
    expect(await screen.findByText('Class details saved.')).toBeTruthy();
    expect((await screen.findByLabelText('Record date')).props.value).toBe(openingDate);
    expect(screen.getByLabelText('Class name: Updated preference shares')).toBeTruthy();
    expect(api.patch.mock.calls).toEqual([
      [
        URLS.DETAIL(PREFERENCE.uuid),
        {
          name: 'Updated preference shares',
          symbol: 'PRF',
          tokenType: 'preference',
          expectedUpdatedAt: '2026-11-15T00:00:00Z',
        },
        expect.anything(),
      ],
    ]);
    await fireEvent.changeText(screen.getByLabelText('Record date'), utcToday());
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('2. Class rights, current step')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add (shareholder)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Company shareholder: none chosen' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'New person' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Synthetic New Shareholder');
    await fireEvent.changeText(screen.getByLabelText('Residential address'), '14 Synthetic Avenue');
    await fireEvent.press(screen.getByRole('button', { name: 'Use record date' }));
    expect(screen.getByLabelText('Date first added to register').props.value).toBe(utcToday());
    await fireEvent.changeText(screen.getByLabelText('Date first added to register'), '2026-10-26');
    await fireEvent.changeText(screen.getByLabelText('Current shares held'), '5');
    await fireEvent.press(screen.getByRole('button', { name: 'Add (shareholder)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show company source copies' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Current share register. Choose file' }));
    await screen.findByRole('button', {
      name: 'Current share register, synthetic.pdf. Choose file',
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Hide company source copies' }));
    const preparedBefore = preparePosts().length;
    let releaseImports: () => void = () => undefined;
    importsWait = new Promise<void>((resolve) => {
      releaseImports = resolve;
    });
    let pendingReview: ReturnType<typeof screen.getByLabelText> | undefined;
    const navigationsBefore = mockNavigate.mock.calls.length + mockSetParams.mock.calls.length;
    try {
      await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
      await waitFor(() => expect(preparePosts()).toHaveLength(preparedBefore + 1));
      pendingReview = screen.getByLabelText('Review ledger');
      expect(screen.queryByText('Loading the register…')).toBeNull();
      expect(screen.queryByText('Checking current class access…')).toBeNull();
      expect(screen.getByLabelText('Class code: PRF')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Edit (Class details)' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Confirm', disabled: true })).toBeTruthy();
      expect(screen.getByRole('button', { name: '1. Share class', disabled: true })).toBeTruthy();
    } finally {
      await act(async () => {
        importsWait = null;
        releaseImports();
      });
    }
    preparedOpening = imports[0];
    await settled();
    expect(mockNavigate.mock.calls.length + mockSetParams.mock.calls.length).toBe(navigationsBefore);
    expect(screen.getByLabelText('Review ledger') === pendingReview).toBe(true);
    const resumedReview = within(screen.getByLabelText('Review ledger'));
    expect(await resumedReview.findByText(savedTerms)).toBeTruthy();
    expect(resumedReview.getByLabelText(/^Voting: General voting/)).toBeTruthy();
    expect(resumedReview.getByText('preference-rights.pdf')).toBeTruthy();
    expect(resumedReview.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
    expect(resumedReview.queryByRole('button', { name: 'Download (preference-rights.pdf)' })).toBeNull();
    expect(preparePosts()).toHaveLength(preparedBefore + 1);
    importsReadFailure = true;
    await act(async () => {
      await client.invalidateQueries({ queryKey: importsKey(owner, PREFERENCE.uuid) });
    });
    expect(await screen.findByText('The register or your appointments could not be loaded.')).toBeTruthy();
    expect(screen.queryByLabelText('Review ledger')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
    importsReadFailure = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Review ledger')).toBeTruthy();
    await view.rerender(<></>);
  });

  it('resumes a saved setup with a new shareholder and its source copies', async () => {
    view = await render(
      <ShareClassScreen
        route={{
          key: 'cold-saved-new-shareholder',
          name: 'ShareClass',
          params: unopened,
        }}
      />,
      { wrapper },
    );
    expect(await screen.findByLabelText('Review ledger')).toBeTruthy();
    await fireEvent.press(
      await screen.findByRole('button', {
        name: '3. Shareholders',
        disabled: false,
      }),
    );
    await waitFor(() =>
      expect(imports.find((proposal) => proposal.uuid === preparedOpening.uuid)?.status).toBe('rejected'),
    );
    await settled();
    expect(screen.getByLabelText('3. Shareholders, current step')).toBeTruthy();
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Edit (shareholder 1)',
        disabled: false,
      }),
    );
    expect(screen.getByRole('button', { name: 'Company shareholder: New person' })).toBeTruthy();
    expect(screen.getByLabelText('Current shares held').props.value).toBe('5');
    expect(screen.getByLabelText('Date first added to register').props.value).toBe('2026-10-26');
    await fireEvent.press(screen.getByRole('button', { name: 'Save (shareholder)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show company source copies' }));
    expect(screen.getByRole('button', { name: 'Current share register. Choose file' })).toBeTruthy();
    expect(screen.getByText(/The retained source copy will be reused unless you choose another file/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '1. Share class' }));
    await fireEvent.changeText(screen.getByLabelText('Record date'), '2026-10-25');
    const beforeInvalid = preparePosts().length;
    await fireEvent.press(screen.getByRole('button', { name: '4. Review' }));
    expect(screen.getByLabelText('3. Shareholders, current step')).toBeTruthy();
    expect(
      screen.getByText(
        'Shareholder 1: enter a name, address, shares and original membership date no later than the record date.',
      ),
    ).toBeTruthy();
    expect(preparePosts()).toHaveLength(beforeInvalid);
    await fireEvent.press(screen.getByRole('button', { name: '1. Share class' }));
    await fireEvent.changeText(screen.getByLabelText('Record date'), '2026-10-26');
    await fireEvent.press(screen.getByRole('button', { name: '4. Review' }));
    await screen.findByLabelText('Review ledger');
    await settled();
    expect(
      importPosts()
        .filter(([url]) => url === URLS.REGISTER_IMPORTS)
        .slice(-1),
    ).toEqual([
      [
        URLS.REGISTER_IMPORTS,
        expect.objectContaining({
          tokenId: PREFERENCE.uuid,
          asAt: '2026-10-26',
          registerEvidence: preparedOpening.registerEvidence,
          members: [
            expect.objectContaining({
              member: preparedOpening.members[0]!.member,
              name: 'Synthetic New Shareholder',
              residentialAddress: '14 Synthetic Avenue',
              identityChoice: 'new',
              shares: '5',
              enteredOn: '2026-10-26',
              allotments: [],
            }),
          ],
        }),
        expect.anything(),
      ],
    ]);
    const preparedAgain = imports[0];
    await screen.findByLabelText('Review ledger');
    await fireEvent.press(await screen.findByRole('button', { name: '3. Shareholders', disabled: false }));
    await waitFor(() =>
      expect(imports.find((proposal) => proposal.uuid === preparedAgain.uuid)?.status).toBe('rejected'),
    );
    await settled();
    expect(screen.getByLabelText('3. Shareholders, current step')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add (shareholder)' })).toBeTruthy();
    await view.rerender(<></>);
  });

  it('sets up a new class with its rights and opening shareholder while the class list loads', async () => {
    unopenedPreference = false;
    preferenceName = PREFERENCE.name;
    preferenceUpdatedAt = '2026-11-15T00:00:00Z';
    imports = imports.filter((proposal) => proposal.token !== PREFERENCE.uuid);
    await act(async () => {
      await client.invalidateQueries({
        queryKey: registerClassesKey(owner),
        exact: true,
      });
    });
    const posted = importPosts().length;
    const withClassesPaused = async (check: () => Promise<void>) => {
      const paused = Promise.withResolvers<void>();
      classesWait = paused.promise;
      try {
        await check();
      } finally {
        await act(async () => {
          classesWait = null;
          paused.resolve();
        });
      }
    };
    await withClassesPaused(async () => {
      view = await render(<ShareClassScreen route={{ key: 'new-class', name: 'RegisterSetup', params: setup }} />, {
        wrapper,
      });
      await waitFor(() => expect(client.getQueryState(registerClassesKey(owner))?.fetchStatus).toBe('fetching'));
      expect(screen.getByText('Loading the register…')).toBeTruthy();
      expect(screen.queryByText(/The selected company is unavailable for this page/)).toBeNull();
    });
    await fireEvent.press(await screen.findByRole('radio', { name: 'Preference (PRF)' }));
    await settled();
    expect(screen.queryByRole('radio', { name: 'Redeemable' })).toBeNull();
    expect(screen.queryByLabelText('Class name')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('2. Class rights, current step')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add (shareholder)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Company shareholder: none chosen' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Synthetic Holder A/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Use record date' }));
    expect(screen.getByLabelText('Date first added to register').props.value).toBe(utcToday());
    await fireEvent.changeText(screen.getByLabelText('Date first added to register'), '2026-10-26');
    await fireEvent.changeText(screen.getByLabelText('Current shares held'), '5');
    await fireEvent.press(screen.getByRole('button', { name: 'Add allocation (shareholder 1)' }));
    await fireEvent.changeText(screen.getByLabelText('Allocation date'), '2026-10-26');
    await fireEvent.changeText(screen.getByLabelText('Allocation shares'), '5');
    await fireEvent.changeText(screen.getByLabelText('Amount paid'), '5');
    await fireEvent.press(screen.getByRole('button', { name: 'Add document' }));
    await fireEvent.press(screen.getByRole('button', { name: 'File. Choose file' }));
    await screen.findByRole('button', { name: 'File, synthetic.pdf. Choose file' });
    await fireEvent.press(screen.getByRole('button', { name: 'Add (shareholder)' }));
    expect(importPosts()).toHaveLength(posted);
    const newPreparations = preparePosts().length;
    const newClassNavigations = mockNavigate.mock.calls.length;
    let newReview: ReturnType<typeof screen.getByLabelText> | undefined;
    await withClassesPaused(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
      await waitFor(() => expect(preparePosts()).toHaveLength(newPreparations + 1));
      newReview = screen.getByLabelText('Review ledger');
      expect(screen.queryByText('Loading the register…')).toBeNull();
      expect(screen.getByRole('button', { name: 'Confirm', disabled: true })).toBeTruthy();
    });
    await settled();
    expect(screen.getByLabelText('Review ledger') === newReview).toBe(true);
    const interrupted = Promise.withResolvers<never>();
    api.post.mockReturnValueOnce(interrupted.promise);
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirm', disabled: false }));
    expect(screen.queryByText(/The confirmation result is uncertain/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Recover confirmation' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirming…', disabled: true })).toBeTruthy();
    await act(async () => interrupted.reject(new Error('Lost response')));
    const retry = await screen.findByRole('button', { name: 'Recover confirmation', disabled: false });
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
    const original = importPosts().at(-1)![1];
    await withClassesPaused(async () => {
      await fireEvent.press(retry);
      await waitFor(() => expect(client.getQueryState(registerClassesKey(owner))?.fetchStatus).toBe('fetching'));
      expect(screen.getByRole('button', { name: 'Confirming…', disabled: true })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Load confirmation' })).toBeNull();
    });
    await waitFor(() => expect(mockNavigate).toHaveBeenLastCalledWith('Dashboard'));
    expect(mockNavigate.mock.calls.slice(newClassNavigations)).toEqual([['Dashboard']]);
    const opened = imports[0];
    const allocation = {
      allottedOn: '2026-10-26',
      fullyPaid: true,
      beneficiallyHeld: null,
      shares: '5',
      amountPaid: '5.00',
      amountUnpaid: '0.00',
      shareReference: null,
      certificateReference: null,
    };
    expect(importPosts().slice(posted)).toEqual([
      [
        URLS.BASE,
        {
          company: ADMINISTERED.uuid,
          name: PREFERENCE.name,
          symbol: PREFERENCE.symbol,
          tokenType: 'preference',
        },
        expect.anything(),
      ],
      [
        URLS.REGISTER_IMPORTS,
        {
          operationId: opened.uuid,
          appointment: ADMINISTRATION.uuid,
          tokenId: PREFERENCE.uuid,
          asAt: utcToday(),
          members: [
            {
              ...holderA,
              shares: '5',
              enteredOn: '2026-10-26',
              documents: [{ evidence, category: 'other' }],
              allotments: [allocation],
            },
          ],
          ...copied,
          reason: 'Mirror the company’s existing share records.',
        },
        expect.anything(),
      ],
      [URLS.REGISTER_IMPORT_PREVIEW(opened.uuid), decision('approve'), expect.anything()],
      [URLS.REGISTER_IMPORT_DECIDE(opened.uuid), decided('approve'), expect.anything()],
      [URLS.REGISTER_IMPORT_DECIDE(opened.uuid), original, expect.anything()],
      [URLS.REGISTER_IMPORT_PREVIEW(opened.uuid), decision('apply'), expect.anything()],
      [URLS.REGISTER_IMPORT_DECIDE(opened.uuid), decided('apply'), expect.anything()],
    ]);
  });

  it('records class rights and shareholder documents only for the chosen class and holder', async () => {
    view = await render(<ShareClassScreen route={{ key: 'founders', name: 'ShareClass', params: founders }} />, {
      wrapper,
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add (Class rights)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voting: Not recorded' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'General voting' }));
    await fireEvent.changeText(screen.getByLabelText('Additional terms'), ' Synthetic class terms ');
    const rightsPosts = () => api.post.mock.calls.filter(([url]) => url.endsWith('/class-rights/'));
    expect(rightsPosts()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Save (Class rights)' }));
    expect(await screen.findByText('Class rights saved.')).toBeTruthy();
    expect(rightsPosts()).toEqual([
      [
        URLS.CLASS_RIGHTS(FOUNDERS.uuid),
        {
          appointment: ADMINISTRATION.uuid,
          previousRevision: 0,
          summary: 'Synthetic class terms',
          attributes: { voting: { type: 'general' } },
          effectiveDate: null,
          documents: [],
          idempotencyKey: expect.stringMatching(/^00000000-0000-4000-8000-/),
        },
        expect.anything(),
      ],
    ]);
    expect(screen.queryByText('Shareholder documents')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add (documents)' })).toBeNull();
    expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_MEMBER_DOCUMENTS)).toHaveLength(0);
    await view.rerender(
      <ShareholderScreen
        route={{
          key: 'holder-b-documents',
          name: 'Shareholder',
          params: { company: ADMINISTERED.uuid, member: HOLDER_B.member },
        }}
      />,
    );
    await waitFor(() =>
      expect(
        client.getQueryState([...memberDocumentsKey(owner, ADMINISTERED.uuid), HOLDER_B.member])?.error,
      ).toBeNull(),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Add (documents)', disabled: false }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save (documents)' }));
    await screen.findByText('Choose at least one document.');
    await fireEvent.press(screen.getByRole('button', { name: 'File. Choose file' }));
    await screen.findByRole('button', { name: 'File, synthetic.pdf. Choose file' });
    expect(screen.queryByText('Choose at least one document.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save (documents)' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save (documents)' })).toBeNull());
    expect(api.post.mock.calls.filter(([url]) => url === URLS.REGISTER_MEMBER_DOCUMENTS)).toEqual([
      [
        URLS.REGISTER_MEMBER_DOCUMENTS,
        expect.objectContaining({
          companyId: ADMINISTERED.uuid,
          member: HOLDER_B.member,
          token: FOUNDERS.uuid,
          category: 'other',
          appointment: ADMINISTRATION.uuid,
        }),
        expect.anything(),
      ],
    ]);
  });

  it('prepares a certificate, an inspection copy and a company pack, reporting a share sheet that cannot open', async () => {
    view = await render(<CertificatesScreen route={{ key: 'register', name: 'Certificates', params: undefined }} />, {
      wrapper,
    });
    expect(await screen.findByText('Supporting documents')).toBeTruthy();
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Prepare certificate (Synthetic Holder 1, 26 Oct 2026)',
        disabled: false,
      }),
    );
    expect(screen.queryByText('Supporting documents')).toBeNull();
    const certificate = {
      name: 'Download (unsigned certificate for Synthetic Holder 1, 26 Oct 2026)',
      disabled: false,
    };
    const preview = { name: 'Preview (unsigned certificate for Synthetic Holder 1, 26 Oct 2026)' };
    const refusal = 'The certificate could not be downloaded. Refresh the preview and try again.';
    shares.mockRejectedValueOnce(new Error('Synthetic share sheet refusal'));
    await fireEvent.press(screen.getByRole('button', preview));
    await fireEvent.press(await screen.findByRole('button', certificate));
    expect(await screen.findByText(refusal)).toBeTruthy();
    expect(screen.queryByText('The unsigned certificate was downloaded.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', preview));
    await fireEvent.press(await screen.findByRole('button', certificate));
    expect(await screen.findByText('The unsigned certificate was downloaded.')).toBeTruthy();
    expect(screen.queryByText(refusal)).toBeNull();
    await view.rerender(<InspectionCopiesScreen />);
    const prepareCopy = { name: 'Prepare (inspection copy)', disabled: false };
    const previewCopy = { name: 'Preview (inspection copy)' };
    const copy = { name: 'Download (inspection copy)', disabled: false };
    await fireEvent.press(await screen.findByRole('button', prepareCopy));
    await fireEvent.changeText(screen.getByLabelText('Written instruction reference'), 'Cancelled request');
    await fireEvent.changeText(screen.getByLabelText('Recipient'), 'Earlier recipient');
    await fireEvent.press(screen.getByRole('button', previewCopy));
    await screen.findByRole('button', copy);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel (inspection copy)' }));
    await fireEvent.press(screen.getByRole('button', prepareCopy));
    expect(screen.queryByRole('button', copy)).toBeNull();
    expect(screen.getByLabelText('Written instruction reference').props.value).toBe('');
    expect(screen.getByLabelText('Recipient').props.value).toBe('');
    await fireEvent.changeText(screen.getByLabelText('Written instruction reference'), 'Synthetic instruction');
    await fireEvent.changeText(screen.getByLabelText('Recipient'), 'Synthetic recipient');
    const restoreInspection = await pauseAccountRead();
    await waitFor(() => expect(screen.queryByLabelText('Written instruction reference')).toBeNull());
    expect(screen.queryByRole('button', previewCopy)).toBeNull();
    await restoreInspection();
    expect((await screen.findByLabelText('Written instruction reference')).props.value).toBe('Synthetic instruction');
    expect(screen.getByLabelText('Recipient').props.value).toBe('Synthetic recipient');
    await fireEvent.press(screen.getByRole('button', previewCopy));
    await fireEvent.press(await screen.findByRole('button', copy));
    expect(await screen.findByText('The inspection copy was downloaded.')).toBeTruthy();
    await view.rerender(<CompanyPackScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Prepare (company pack)', disabled: false }));
    await fireEvent.changeText(screen.getByLabelText('Pack instruction reference'), 'Synthetic pack instruction');
    await fireEvent.changeText(screen.getByLabelText('Pack recipient'), 'Synthetic pack recipient');
    expect(await screen.findByText('For Synthetic protected recipient')).toBeTruthy();
    const restorePack = await pauseAccountRead();
    await waitFor(() => expect(screen.queryByLabelText('Pack instruction reference')).toBeNull());
    expect(screen.queryByText('For Synthetic protected recipient')).toBeNull();
    await restorePack();
    expect((await screen.findByLabelText('Pack instruction reference')).props.value).toBe('Synthetic pack instruction');
    const stalePackAction = screen.getByRole('button', { name: 'Download (company pack)' }).props.onAccessibilityTap;
    const beforePack = outputPosts().length;
    own = { ...ADMINISTRATION, capabilities: ['read_register'] };
    await refetchExact(ownAppointmentsKey(owner));
    expect(await screen.findByText('A current administrator appointment for this company is required.')).toBeTruthy();
    expect(screen.queryByText('For Synthetic protected recipient')).toBeNull();
    expect(screen.queryByText('Instruction: Synthetic private instruction')).toBeNull();
    expect(screen.queryByLabelText('Pack recipient')).toBeNull();
    await act(async () => stalePackAction());
    expect(outputPosts()).toHaveLength(beforePack);
    own = ADMINISTRATION;
    await refetchExact(ownAppointmentsKey(owner));
    expect((await screen.findByLabelText('Pack recipient')).props.value).toBe('Synthetic pack recipient');
    expect(screen.getByLabelText('Pack instruction reference').props.value).toBe('Synthetic pack instruction');
    await fireEvent.press(screen.getByRole('button', { name: 'Download (company pack)' }));
    expect(await screen.findByText('The company pack was downloaded.')).toBeTruthy();
    const issued = [
      URLS.REGISTER_CERTIFICATE(FOUNDERS.uuid),
      { appointment: ADMINISTRATION.uuid, sequence: 13, sourceDigest: DIGEST },
      bytes,
    ];
    expect(outputPosts()).toEqual([
      issued,
      issued,
      [
        URLS.REGISTER_INSPECTION_COPY(FOUNDERS.uuid),
        {
          instruction: 'Synthetic instruction',
          recipient: 'Synthetic recipient',
          requestedOn: sydneyToday(),
          appointment: ADMINISTRATION.uuid,
          sourceDigest: DIGEST,
        },
        bytes,
      ],
      [
        COMPANY_ENDPOINTS.PACK(ADMINISTERED.uuid),
        {
          appointment: ADMINISTRATION.uuid,
          instruction: 'Synthetic pack instruction',
          recipient: 'Synthetic pack recipient',
        },
        bytes,
      ],
    ]);
    expect(shares.mock.calls).toEqual([
      sheet('certificate-FND-13.pdf'),
      sheet('certificate-FND-13.pdf'),
      sheet('register-FND-inspection-copy.csv'),
      sheet(`company-pack-${ADMINISTERED.uuid}.zip`),
    ]);
    documentClasses = true;
    await act(async () => {
      await client.refetchQueries({ queryKey: registerClassesKey(owner), type: 'all', exact: true });
    });
  });

  it('prepares documents for only the chosen class or holder and routes each notification to its page', async () => {
    view = await render(<CertificatesScreen route={{ key: 'multiple', name: 'Certificates', params: undefined }} />, {
      wrapper,
    });
    const chooseClass = { name: 'Share class: Choose a share class' };
    const classPicker = await screen.findByRole('button', chooseClass);
    expect(screen.queryByRole('button', { name: /^Prepare certificate/ })).toBeNull();
    await fireEvent.press(classPicker);
    await fireEvent.press(screen.getByRole('radio', { name: 'Founders · FND' }));
    expect(await screen.findByRole('button', { name: /^Prepare certificate/ })).toBeTruthy();
    await view.rerender(<InspectionCopiesScreen />);
    expect(await screen.findByRole('button', chooseClass)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Prepare (inspection copy)' })).toBeNull();
    await view.rerender(<EmployeeSchemeScreen />);
    expect(await screen.findByText('All share classes')).toBeTruthy();
    expect(screen.queryByRole('button', { name: REGISTER_AWARD_COPY.SUBMIT })).toBeNull();
    await view.rerender(
      <ShareholderScreen route={{ key: 'holder-documents', name: 'Shareholder', params: shareholder }} />,
    );
    expect(await screen.findByText('Preference shares · PRF')).toBeTruthy();
    expect(await screen.findByText('No supporting documents attached.')).toBeTruthy();
    expect(api.get.mock.calls).toContainEqual([
      URLS.REGISTER_MEMBER_DOCUMENTS,
      expect.objectContaining({
        params: expect.objectContaining({ company: ADMINISTERED.uuid, member: HOLDER_A.member }),
      }),
    ]);
    let finishAppointments: () => void = () => undefined;
    appointmentsWait = new Promise<void>((resolve) => {
      finishAppointments = resolve;
    });
    let rereadAppointments: Promise<void> = Promise.resolve();
    await act(async () => {
      rereadAppointments = client.refetchQueries(
        { queryKey: ownAppointmentsKey(owner), exact: true },
        { throwOnError: true },
      );
      rereadAppointments.catch(() => undefined);
    });
    await waitFor(() => expect(client.getQueryState(ownAppointmentsKey(owner))?.fetchStatus).toBe('fetching'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Add (documents)' })).toBeNull());
    await act(async () => {
      appointmentsWait = null;
      finishAppointments();
      await rereadAppointments;
    });
    expect(client.getQueryState(ownAppointmentsKey(owner))?.status).toBe('success');
    await screen.findByRole('button', { name: 'Add (documents)', disabled: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Add (documents)', disabled: false }));
    await settled();
    const sourceReads = () => api.get.mock.calls.filter(([url]) => /\/(holders|register-member-documents)\//.test(url));
    const beforeRefresh = sourceReads().length;
    await act(async () => screen.getByTestId('shareholder-scroll').props.refreshControl.props.onRefresh());
    expect(sourceReads()).toHaveLength(beforeRefresh);
    await fireEvent.press(screen.getByRole('button', { name: 'Share class: Founders · FND' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Preference shares · PRF' }));
    expect(screen.getByRole('button', { name: 'File. Choose file' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add document' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove (document 2)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Category: Other supporting document' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Shareholder agreement' }));
    await fireEvent.press(screen.getByRole('button', { name: 'File. Choose file' }));
    await screen.findByRole('button', { name: 'File, synthetic.pdf. Choose file' });
    expect(screen.getByRole('button', { name: 'Share class: Preference shares · PRF' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Save (documents)' }));
    expect(await screen.findByText('Shareholder agreement · Preference shares · PRF')).toBeTruthy();
    expect(api.post.mock.calls.filter(([url]) => url === URLS.REGISTER_MEMBER_DOCUMENTS)).toHaveLength(1);
    expect(api.post.mock.calls.filter(([url]) => url === URLS.REGISTER_MEMBER_DOCUMENTS)[0]).toEqual([
      URLS.REGISTER_MEMBER_DOCUMENTS,
      expect.objectContaining({
        companyId: ADMINISTERED.uuid,
        member: HOLDER_A.member,
        token: PREFERENCE.uuid,
        category: 'shareholder_agreement',
        appointment: ADMINISTRATION.uuid,
      }),
      expect.anything(),
    ]);
    const document = supportingDocuments[1];
    await fireEvent.press(screen.getByRole('button', { name: 'Download (synthetic.pdf)' }));
    await waitFor(() => expect(shares.mock.calls).toHaveLength(1));
    expect(shares.mock.calls[0]).toEqual(sheet('synthetic.pdf'));
    expect(api.get.mock.calls).toContainEqual([URLS.REGISTER_MEMBER_DOCUMENT_FILE(document.uuid), bytes]);
    own = { ...ADMINISTRATION, capabilities: [] };
    await refetchExact(ownAppointmentsKey(owner));
    expect(await screen.findByText(/The selected company is unavailable for this page/)).toBeTruthy();
    expect(screen.queryByText('synthetic.pdf')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add (documents)' })).toBeNull();
    await view.rerender(certificatesPage);
    expect(await screen.findByText('Transfer')).toBeTruthy();
    refused = true;
    await refetchExact(['member-records', 'profile-one', 'account-one', getSessionEpoch()]);
    await waitFor(() => expect(screen.queryByText('Certificate records')).toBeNull());
    expect(screen.queryByText('Transfer')).toBeNull();
    expect(destinationOf({ type: 'publication', event: 'published', kind: 'meeting_notice' })).toBeUndefined();
    expect(destinationOf({ type: 'certificate', event: 'ready', company: MEMBER_RECORD.company.uuid })).toBeUndefined();
    const award = 'f5f5f5f5-f5f5-4f5f-8f5f-f5f5f5f5f5f5';
    const vested = { type: 'award', event: 'vested', record: MEMBER_RECORD.uuid, award };
    expect(destinationOf(vested)).toEqual({
      screen: 'Dashboard',
      params: { record: MEMBER_RECORD.uuid, award },
      pop: true,
    });
    expect(destinationOf({ ...vested, award: undefined })).toBeUndefined();
  });
});
