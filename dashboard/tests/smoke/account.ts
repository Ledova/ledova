import { expect, type Locator, type Page } from '@playwright/test';
import { EMPTY, LONG_NAME, LONG_PERSON, signedInAccountFixtures, type Role } from './fixtures.ts';

export { LONG_NAME, LONG_PERSON };
export type { Role };

export async function serveASignedInAccount(page: Page, role: Role, count = 2) {
  const { transfer, ordinary, company, memberRecord, otherRecord, members, classes, ownership } =
    signedInAccountFixtures(role, count);
  const reads = { memberLists: 0, appointments: 0, companies: 0 };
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
