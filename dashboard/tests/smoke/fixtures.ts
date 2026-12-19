export type Role = 'investor' | 'company' | 'both';

export const EMPTY = { results: [], count: 0, next: null, previous: null };
export const LONG_NAME = 'HARBOUR ROBOTICS AND AUTONOMOUS MARINE SYSTEMS HOLDINGS PTY LTD';
export const LONG_PERSON = 'Ada Augusta Byron King Lovelace Harbour Robotics Company Administrator';
export function signedInAccountFixtures(role: Role, count: number) {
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
  return { transfer, ordinary, company, memberRecord, otherRecord, members, classes, ownership };
}
