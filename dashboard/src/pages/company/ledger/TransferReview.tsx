import type { ReactNode } from 'react';
import { formatDate, shareCount, type RegisterTransfer, type RegisterTransferDecisionPreview } from '@ledova/shared';
import { ShowMore, Row, Rows, Section, Fact } from '@components/Ledger';
import { Table } from '@components/List';

export function TransferReview({
  preview,
  documents,
  proposal,
  showOwnership = true,
}: {
  preview: RegisterTransferDecisionPreview;
  documents: ReactNode;
  proposal: Pick<RegisterTransfer, 'authorityReference' | 'reason'>;
  showOwnership?: boolean;
}) {
  const from = preview.fromName || 'Name not recorded';
  const to = preview.name || 'Name not recorded';
  return (
    <>
      <Section title="Transfer summary">
        <dl className="grid gap-4 sm:grid-cols-3">
          <Fact label="From">{from}</Fact>
          <Fact label="To">{to}</Fact>
          <Fact label="Shares" numeric>
            {shareCount(preview.shares)}
          </Fact>
        </dl>
      </Section>
      {showOwnership && (
        <Section title="Ownership impact">
          <div className="max-sm:[&_table]:table-fixed max-sm:[&_thead]:sr-only">
            <Table
              caption="Transfer ownership impact"
              columns={[
                { label: 'Shareholder' },
                { label: 'Before', align: 'right' },
                { label: 'After', align: 'right' },
              ]}
            >
              {[
                ['from', from, preview.fromCurrentShares, preview.fromAfterShares],
                ['to', to, preview.toCurrentShares, preview.toAfterShares],
                ['issued', 'Issued shares', preview.issuedSupply, preview.afterIssuedSupply],
              ].map(([id, name, before, after]) => (
                <tr key={id} className="max-sm:block max-sm:space-y-1 max-sm:py-3 max-sm:[overflow-wrap:anywhere]">
                  <th
                    scope="row"
                    className="text-left font-medium max-sm:block max-sm:font-normal max-sm:text-text-muted sm:px-4 sm:py-3"
                  >
                    {name}
                  </th>
                  <td className="tabular-nums max-sm:inline sm:px-4 sm:py-3 sm:text-right">{shareCount(before)}</td>
                  <td className="tabular-nums max-sm:inline sm:px-4 sm:py-3 sm:text-right">
                    <span aria-hidden="true" className="sm:hidden">
                      {' '}
                      →{' '}
                    </span>
                    {shareCount(after)}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </Section>
      )}
      <Section title="Company records">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-base font-medium">Transfer instrument</h3>
            <Rows>
              <Row label="Signed on">{formatDate(preview.signedOn, 'Not recorded')}</Row>
              <Row label="Lodged with company">{formatDate(preview.lodgedOn, 'Not recorded')}</Row>
            </Rows>
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-medium">Company authority</h3>
            <Rows>
              <Row label="Company transfer date">{formatDate(preview.companyEventOn, 'Not recorded')}</Row>
              <Row label="Approving director">{preview.approvingDirector}</Row>
              <Row label="Authority reference">{proposal.authorityReference}</Row>
              <Row label="Reason">{proposal.reason}</Row>
            </Rows>
          </div>
        </div>
        <ShowMore show="Show details and documents" hide="Hide details and documents">
          <Rows>
            <Row label="Transfer terms">{preview.terms}</Row>
            <Row label="Transferor residential address">{preview.fromResidentialAddress}</Row>
            <Row label="Recipient residential address">{preview.residentialAddress}</Row>
            <Row label="Recipient particulars">
              {preview.newParticulars ? 'Retained from the signed instrument' : 'Existing retained particulars'}
            </Row>
            {preview.effectiveOn && preview.effectiveOn !== preview.companyEventOn && (
              <Row label="Ledger date">{formatDate(preview.effectiveOn)}</Row>
            )}
          </Rows>
          {documents}
        </ShowMore>
      </Section>
    </>
  );
}
