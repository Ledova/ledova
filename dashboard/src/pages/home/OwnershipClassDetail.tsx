import type { RefObject } from 'react';
import { generatePath } from 'react-router-dom';
import {
  DESTINATIONS,
  ownershipClassFacts,
  PERSONAL_OWNERSHIP,
  type OwnMemberRecord,
  type OwnershipClass,
  type OwnershipCompany,
  type OwnershipView,
  type useCompanyOwnership,
} from '@ledova/shared';
import { LinkRow, LoadError, Loading, Row, Rows, Section } from '@components/Ledger';
import { Pager } from '@components/List';
import type { CompanyContextValue } from '@hooks/useCompanyContext';
import type { ListParams } from '@hooks/useListParams';
import { OwnershipHolders } from './OwnershipHolders';
import { ownershipColor } from './ownershipColors';

export function OwnershipClassDetail({
  details,
  view,
  selectedClass,
  record,
  company,
  context,
  ownership,
  list,
}: {
  details: RefObject<HTMLHeadingElement | null>;
  view: OwnershipView;
  selectedClass: OwnershipClass | undefined;
  record: OwnMemberRecord | undefined;
  company: OwnershipCompany;
  context: CompanyContextValue | null;
  ownership: Pick<ReturnType<typeof useCompanyOwnership>, 'holders'>;
  list: ListParams<string>;
}) {
  return (
    <Section title={selectedClass?.name ?? 'Class unavailable'} headingRef={details}>
      {!selectedClass ? (
        <p role="status" className="text-sm text-text-muted">
          This share class is no longer available in the company overview.
        </p>
      ) : (
        <>
          <Rows>
            {ownershipClassFacts(view, selectedClass, !!record).map(({ label, value }) => (
              <Row key={label} inline label={label}>
                {value}
              </Row>
            ))}
          </Rows>
          {company.canReadRegister ? (
            <>
              {!selectedClass.initialized ? (
                <p role="status" className="text-sm text-text-muted">
                  Current ownership is not available for this class. Its ledger must be opened and its figures
                  confirmed.
                </p>
              ) : (
                <>
                  <div className="min-h-48" aria-busy={ownership.holders.isFetching}>
                    {ownership.holders.isError && !ownership.holders.isFetching ? (
                      <LoadError retry={() => ownership.holders.refetch()}>
                        The class’s shareholders could not be confirmed.
                      </LoadError>
                    ) : !ownership.holders.data || ownership.holders.isFetching ? (
                      <Loading>Loading shareholders…</Loading>
                    ) : ownership.holders.data.count === 0 ? (
                      <p className="text-sm text-text-muted">No current shareholders yet.</p>
                    ) : (
                      <OwnershipHolders
                        holders={ownership.holders.data}
                        name={selectedClass.name}
                        symbol={selectedClass.symbol}
                        color={ownershipColor(view.classes, selectedClass.uuid)}
                      />
                    )}
                  </div>
                  {!!ownership.holders.data && !(ownership.holders.isError && !ownership.holders.isFetching) && (
                    <Pager
                      label="Class shareholders"
                      page={list.page}
                      onPage={list.setPage}
                      noun={['shareholder', 'shareholders']}
                      count={ownership.holders.data.count}
                    />
                  )}
                </>
              )}
              <LinkRow
                to={
                  context?.companyPath(generatePath(DESTINATIONS.companyClass.path, { uuid: selectedClass.uuid })) ??
                  generatePath(DESTINATIONS.companyClass.path, { uuid: selectedClass.uuid })
                }
                state={{ registerCompany: company.uuid }}
                label="Class details"
                context={selectedClass.name}
              />
            </>
          ) : (
            <>
              <p className="text-sm text-text-muted">{PERSONAL_OWNERSHIP.privacy}</p>
              {record?.classes.some(({ uuid }) => uuid === selectedClass.uuid) && (
                <LinkRow
                  to={
                    context?.companyPath(`${DESTINATIONS.certificates.path}?class=${selectedClass.uuid}`) ??
                    `${DESTINATIONS.certificates.path}?class=${selectedClass.uuid}`
                  }
                  state={{ fromHolding: selectedClass.uuid }}
                  label="Certificates"
                  context={selectedClass.name}
                />
              )}
            </>
          )}
        </>
      )}
    </Section>
  );
}
