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
