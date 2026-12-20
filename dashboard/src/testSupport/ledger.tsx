import { COMPANY_TOKEN_ENDPOINTS, REGISTER_COPY, type TokenHoldersResponse } from '@ledova/shared';
import { Link, useLocation } from 'react-router-dom';

export const REGISTER = COMPANY_TOKEN_ENDPOINTS.REGISTER;
export const IMPORTS = COMPANY_TOKEN_ENDPOINTS.REGISTER_IMPORTS;
const GRANTS = COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANTS;
const TRANSFERS = COMPANY_TOKEN_ENDPOINTS.REGISTER_TRANSFERS;
export const PARTICULARS = COMPANY_TOKEN_ENDPOINTS.REGISTER_PARTICULARS_CHANGES;
export const APPOINTMENTS = '/api/v1/company-authority/appointments/';
export const PROFILES = '/api/user-profiles/';
export const NO_REGISTER = REGISTER_COPY.NO_REGISTER;

interface Listed {
  uuid: string;
  companyUuid: string;
  companyName: string;
}

export const harbour = (uuid: string): Listed => ({
  uuid,
  companyUuid: 'harbour',
  companyName: 'Harbour Example Pty Ltd',
});
export const inland = (uuid: string): Listed => ({
  uuid,
  companyUuid: 'inland',
  companyName: 'Inland Example Pty Ltd',
});

export function register(uuid = 'ordinary', overrides: Partial<TokenHoldersResponse> = {}): TokenHoldersResponse {
  return {
    token: {
      uuid,
      name: uuid === 'ordinary' ? 'Ordinary shares' : 'Preference shares',
      symbol: uuid.toUpperCase(),
    },
    initialized: true,
    issuedSupply: '9007199254740993',
    holders: [
      {
        member: 'member-one',
        name: 'Example Member',
        holderType: 'member',
        balance: '9007199254740993',
        shareClass: 'Ordinary shares',
        source: 'register',
        identitySource: 'particulars',
        enteredOn: '2026-09-01',
        percentage: 100,
      },
    ],
    totalHolders: 1,
    formerMembers: [],
    formerMembersAsAt: null,
    ...overrides,
  };
}

export function page(classes: Listed[] = [harbour('ordinary')], next: string | null = null) {
  return { data: { results: classes, count: classes.length, next, previous: null } };
}

export function noCommands(url: string) {
  return [IMPORTS, GRANTS, TRANSFERS, PARTICULARS, APPOINTMENTS].includes(url) || url.endsWith('/register/entries/')
    ? { data: { results: [], count: 0, next: null, previous: null } }
    : null;
}

export function LedgerLocation() {
  const location = useLocation();
  return <output aria-label="Ledger location">{JSON.stringify(location)}</output>;
}

export function CompanyContextLinks() {
  const location = useLocation();
  return (
    <>
      <Link to={{ search: '?company=harbour', hash: location.hash }}>Use Harbour company</Link>
      <Link to={{ search: '?company=inland', hash: location.hash }}>Use Inland company</Link>
    </>
  );
}

export function shareholderRegisters() {
  const original = register();
  const shared = original.holders[0];
  const ordinary = register('ordinary', {
    issuedSupply: '9007199254741018',
    totalHolders: 26,
    formerMembers: [
      {
        uuid: 'former-record',
        member: 'former-member-private',
        name: 'Departed Shareholder',
        residentialAddress: '2 Former Street, Sydney NSW 2000',
        sharesAtCessation: '7',
        ceasedOn: '2026-08-01',
        identitySource: 'recorded',
        identitySourceDisplay: 'Company records',
        identityRecordedAt: '2026-08-01T00:00:00Z',
        sourceEntry: 'former-entry',
        sourceEntrySequence: 1,
        sourceEntryKind: 'transfer',
        sourceEffectiveOn: '2026-08-01',
        corrects: null,
        correctedBy: null,
        returnedOn: null,
        returnedEntry: null,
      },
    ],
    holders: [
      shared,
      {
        ...shared,
        member: 'member-two',
        holderType: 'unidentified',
        balance: '1',
        percentage: 0,
      },
      ...Array.from({ length: 24 }, (_, index) => ({
        ...shared,
        member: `member-${index + 3}`,
        name: `Zed Member${String(index + 1).padStart(2, '0')}`,
        balance: '1',
        percentage: 0,
      })),
    ],
  });
  const former = ordinary.formerMembers[0];
  const preference = register('preference', {
    holders: [{ ...shared, name: 'Preference Member Name', shareClass: 'Preference shares', enteredOn: '2026-09-03' }],
  });
  return { original, shared, ordinary, former, preference };
}
