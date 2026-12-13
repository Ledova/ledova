import { expect, type Locator, type Page } from '@playwright/test';

export type Role = 'investor' | 'company' | 'both';

const EMPTY = { results: [], count: 0, next: null, previous: null };
export const LONG_NAME = 'HARBOUR ROBOTICS AND AUTONOMOUS MARINE SYSTEMS HOLDINGS PTY LTD';
export const LONG_PERSON = 'Ada Augusta Byron King Lovelace Harbour Robotics Company Administrator';
export async function serveASignedInAccount(page: Page, role: Role, count = 2) {
  const holdings = [
    { member: 'founder', name: 'Founder', balance: '100' },
    { member: 'investor', name: 'Investor', balance: '35' },
    ...Array.from({ length: count - 2 }, (_, i) => ({
      member: `person-${i + 3}`,
      name: `Sample holder ${String(i + 3).padStart(3, '0')}`,
      balance: '10',
    })),
  ];
  const transfer = {
    uuid: 'transfer-a',
    company: 'company',
    token: 'ordinary',
    fromMember: holdings[0].member,
    fromName: holdings[0].name,
    fromResidentialAddress: '1 Demo Street',
    toMember: holdings[1].member,
    name: holdings[1].name,
    residentialAddress: '2 Demo Street',
    shares: '10',
    status: 'submitted',
    stage: 'submitted',
    providedBy: 'company',
    preparedByName: 'Demo Preparer',
    approvingDirector: 'Demo Director',
    authorityReference: 'Resolution A',
    reason: 'Company-approved gift',
    terms: 'Gift of 10 ORD shares',
    signedOn: '2026-10-21',
    lodgedOn: '2026-10-22',
    companyEventOn: '2026-10-22',
    createdAt: '2026-10-22T00:00:00Z',
    decisions: [],
  };
  const total = holdings.reduce((sum, holder) => sum + Number(holder.balance), 0);
  const ordinary = {
    token: { uuid: 'ordinary', name: 'Ordinary shares', symbol: 'ORD' },
    initialized: true,
    issuedSupply: String(total),
    totalHolders: holdings.length,
    formerMembers: [],
    formerMembersAsAt: null,
    holders: holdings.map((holder) => ({
      ...holder,
      percentage: Number(((100 * Number(holder.balance)) / total).toFixed(2)),
      holderType: 'member',
      enteredOn: '2026-10-11',
      identitySource: 'company_recorded',
      shareClass: 'ORD',
      source: 'register',
    })),
  };
  const reads = { memberLists: 0, appointments: 0, companies: 0 };
  const company = {
    uuid: 'company',
    name: LONG_NAME,
    status: 'draft',
    statusDisplay: 'Draft',
    companyTypeDisplay: 'Proprietary Limited (Pty Ltd)',
    acn: '929000000',
    isOwner: role !== 'investor',
    administrativeAccess: { draftSetup: role !== 'investor', capabilities: role !== 'investor' ? ['admin'] : [] },
  };
  const memberRecord = {
    uuid: 'own-record',
    member: 'investor',
    company: { uuid: company.uuid, name: company.name, acn: company.acn },
    name: 'Ada Lovelace',
    residentialAddress: 'Demo address',
    identitySource: 'company_recorded',
    ownership: null,
    classes: [
      {
        uuid: 'ordinary',
        name: 'Ordinary shares',
        symbol: 'ORD',
        shares: '35',
        enteredOn: '2026-10-11',
        ceasedOn: null,
        amountPaid: '350.00',
      },
    ],
    awards: [],
  };
  const otherRecord = {
    ...memberRecord,
    uuid: 'other-record',
    member: 'other-member',
    company: { uuid: 'other-company', name: 'Second Demo Pty Ltd', acn: '929000001' },
    classes: [{ ...memberRecord.classes[0], uuid: 'other-ordinary', shares: '12' }],
  };
  const members = role === 'company' ? [] : role === 'both' ? [memberRecord, otherRecord] : [memberRecord];
  const classes = [ordinary.token, { uuid: 'preference', name: 'Preference shares', symbol: 'PRF' }].map((item) => ({
    ...item,
    companyUuid: 'company',
    isTransferable: true,
    companyName: LONG_NAME,
  }));
  const ownership = {
    company: company.uuid,
    companyName: LONG_NAME,
    asAt: '2026-10-26T00:00:00Z',
    complete: true,
    issuedSupply: role === 'company' ? '0' : String(total + 5),
    totalHolders: role === 'company' ? 0 : ordinary.totalHolders,
    classes:
      role === 'company'
        ? []
        : [
            {
              uuid: 'ordinary',
              name: 'Ordinary shares',
              symbol: 'ORD',
              tokenType: 'ordinary',
              initialized: true,
              issuedSupply: ordinary.issuedSupply,
              totalHolders: ordinary.totalHolders,
              sequence: 1,
              recordedAt: '2026-10-26T00:00:00Z',
            },
            {
              uuid: 'preference',
              name: 'Preference shares',
              symbol: 'PRF',
              tokenType: 'preference',
              initialized: true,
              issuedSupply: '5',
              totalHolders: 1,
              sequence: 1,
              recordedAt: '2026-10-26T00:00:00Z',
            },
          ],
  };
  await page.route('**/api/**', (route) => {
    const answer = (body: unknown) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/tokens/member-records/') reads.memberLists += 1;
    if (path === '/api/v1/company-authority/appointments/') reads.appointments += 1;
    if (path === '/api/v1/companies/') reads.companies += 1;
    if (path === '/api/auth/verify/') return answer({ valid: true });
    if (path === '/api/user-preferences/')
      return answer({ userProfile: 'profile', userAccount: { uuid: 'account', role } });
    if (path === '/api/user-profiles/')
      return answer({
        ...EMPTY,
        count: 1,
        results: [{ uuid: 'profile', isSignupCompleted: true, fullName: LONG_PERSON, email: 'ada@example.test' }],
      });
    if (path === '/api/v1/companies/')
      return answer({ ...EMPTY, count: role === 'investor' ? 0 : 1, results: role === 'investor' ? [] : [company] });
    if (path === '/api/v1/companies/company/') return answer(company);
    if (path === '/api/v1/tokens/member-records/') return answer({ ...EMPTY, count: members.length, results: members });
    if (path === '/api/v1/tokens/member-records/own-record/') return answer(memberRecord);
    if (path === '/api/v1/tokens/member-records/other-record/') return answer(otherRecord);
    if (path.startsWith('/api/v1/tokens/member-records/') && path.endsWith('/entries/')) return answer({ entries: [] });
    if (path === '/api/v1/company-authority/companies/company/team/') return answer([]);
    if (path === '/api/v1/company-authority/appointments/' && role !== 'investor')
      return answer({
        ...EMPTY,
        count: 1,
        results: [
          {
            uuid: 'appointment',
            company: 'company',
            companyName: LONG_NAME,
            companyStatus: 'draft',
            companyStatusDisplay: 'Draft',
            capabilities: ['admin'],
            delegatableCapabilities: ['admin'],
            status: 'active',
            isEffective: true,
            revokedAt: null,
            expiresAt: null,
            source: 'initial',
          },
        ],
      });
    if (path === '/api/v1/tokens/register-people/')
      return answer({
        company: company.uuid,
        members:
          role !== 'both'
            ? []
            : ordinary.holders.map(({ member, name, balance, enteredOn }) => ({
                member,
                name,
                enteredOn,
                residentialAddress: 'Demo address',
                currentShares: member === 'founder' ? String(Number(balance) + 5) : balance,
                lastCeasedOn: null,
                particularsRetained: true,
                onRegister: true,
              })),
      });
    if (path === '/api/v1/tokens/register/')
      return answer({ ...EMPTY, count: role === 'both' ? classes.length : 0, results: role === 'both' ? classes : [] });
    if (path === '/api/v1/tokens/register-transfers/' && role === 'both') {
      const query = new URL(route.request().url()).searchParams;
      if (query.get('company') === 'company' || query.get('token') === 'ordinary')
        return answer({ ...EMPTY, count: 1, results: [transfer] });
    }
    if (role === 'both' && path === '/api/v1/tokens/register-transfers/transfer-a/decision-preview/')
      return answer({
        ...transfer,
        completeTransfer: true,
        applyAppointment: 'appointment',
        effectiveOn: transfer.companyEventOn,
        fromCurrentShares: '100',
        fromAfterShares: '90',
        toCurrentShares: '35',
        toAfterShares: '45',
        issuedSupply: ordinary.issuedSupply,
        afterIssuedSupply: ordinary.issuedSupply,
        canDecide: true,
        unmetRequirements: [],
        previewDigest: 'a'.repeat(64),
      });
    if (path === '/api/v1/tokens/ownership/') return answer(ownership);
    if (path === '/api/v1/tokens/ordinary/holders/') return answer(ordinary);
    if (path === '/api/v1/tokens/preference/holders/')
      return answer({
        ...ordinary,
        token: { ...ordinary.token, uuid: 'preference', name: 'Preference shares', symbol: 'PRF' },
        issuedSupply: '5',
        totalHolders: 1,
        holders: [{ ...ordinary.holders[0], balance: '5', percentage: 100, shareClass: 'PRF' }],
      });
    if (path === '/api/v1/tokens/ordinary/ownership-holders/')
      return answer({
        count: ordinary.totalHolders,
        next: null,
        previous: null,
        token: 'ordinary',
        sequence: 1,
        issuedSupply: ordinary.issuedSupply,
        asAt: '2026-10-26T00:00:00Z',
        results: ordinary.holders.map(({ member, name, balance, percentage }) => ({
          member,
          name,
          balance,
          percentage: percentage.toFixed(2),
        })),
      });
    return answer(EMPTY);
  });
  return reads;
}

export async function openGroup(aside: Locator, name: string) {
  const group = aside.getByRole('button', { name, exact: true });
  if ((await group.getAttribute('aria-expanded')) !== 'true') await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  return aside.locator(`[id="${await group.getAttribute('aria-controls')}"]`);
}

export async function visibleSidebar(page: Page) {
  if (page.viewportSize()!.width < 1024) {
    const opener = page.getByRole('button', { name: 'Open navigation' });
    if ((await opener.getAttribute('aria-expanded')) !== 'true') await opener.click();
    await expect(page.getByRole('button', { name: 'Close navigation', exact: true })).toBeVisible();
  }
  const aside = page.locator('aside').filter({ visible: true });
  await expect(aside).toHaveCount(1);
  return aside;
}
