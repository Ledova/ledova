import { useContext, useMemo, useRef, useLayoutEffect } from 'react';
import { generatePath } from 'react-router-dom';
import { BuildingsIcon } from '@phosphor-icons/react';
import {
  DESTINATIONS,
  formatShareCount,
  ownershipView,
  pageWith,
  rankOwnershipClasses,
  REGISTER_IMPORT_COPY,
  sharePercentage,
  useCompanyOwnership,
  useRegisterActivity,
  useSubmissionOwner,
  type OrderSubmissionOwner,
} from '@ledova/shared';
import { Actions, Page, PageAction } from '@components/Page';
import { PhoneBar } from '@components/PhoneBar';
import { LinkRow, LoadError, Loading, Row, Rows, Section } from '@components/Ledger';
import { Pager } from '@components/List';
import { CompanyPicker } from '@components/CompanyPicker';
import { FilterPopover } from '@components/FilterPopover';
import { ICON_MD } from '@components/iconSizes';
import { OwnershipMetrics } from './OwnershipMetrics';
import { ownershipColor } from './ownershipColors';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useListParams } from '@hooks/useListParams';
import { useOwnershipMember } from './useOwnershipMember';
import { OwnershipClasses } from './OwnershipClasses';
import { OwnershipHolders } from './OwnershipHolders';
import { OwnershipLoading } from './OwnershipLoading';
import { MemberAwards } from './MemberAwards';
import { GettingStarted } from './GettingStarted';
import { AccountCheck } from '@components/AccountCheck';

export function OwnershipBrowser() {
  const { owner, boundary } = useSubmissionOwner();
  return owner ? (
    <SignedInOwnership key={`${owner.userUuid}/${owner.ownerAccountUuid}`} owner={owner} currentOwner={boundary.get} />
  ) : (
    <Page>
      <AccountCheck />
    </Page>
  );
}

function SignedInOwnership({
  owner,
  currentOwner,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
}) {
  const { phone } = useContext(PhoneBar);
  const context = useCompanyContext();
  const directory = context?.directory;
  const company = context?.company;
  const companyUuid = context?.companyUuid ?? '';
  const current =
    !!directory &&
    directory.owner?.userUuid === owner.userUuid &&
    directory.owner?.ownerAccountUuid === owner.ownerAccountUuid &&
    !directory.hasError &&
    !directory.isLoading;
  const canSwitch = current && directory.companies.length > 1;
  const guard = useMemo(
    () => () => {
      if (currentOwner() !== owner) throw new Error('Your signed-in account changed. Reopen your dashboard.');
    },
    [owner, currentOwner],
  );
  const list = useListParams(['class']);
  const ownership = useCompanyOwnership(owner, guard, company?.uuid ?? '', current && !!company?.canReadRegister, {
    token: list.filters.class,
    page: list.page,
    toFirstPage: () => list.setPage(1, true),
  });
  const memberSummary = directory?.members.find(
    (row) => row.company.uuid === company?.uuid && company?.memberUuids.includes(row.uuid),
  );
  const member = useOwnershipMember(company?.uuid ?? '', memberSummary, current && !!company);
  const memberInvalid =
    member.isSuccess &&
    !member.isFetching &&
    !!memberSummary &&
    (member.data.uuid !== memberSummary.uuid ||
      member.data.member !== memberSummary.member ||
      member.data.company.uuid !== company?.uuid ||
      member.data.identitySource !== 'company_recorded');
  const memberReady = !memberSummary || (member.isSuccess && !member.isFetching);
  const registerReady =
    !company?.canReadRegister ||
    (ownership.classes.isSuccess &&
      !ownership.classes.isFetching &&
      ownership.overview.isSuccess &&
      !ownership.overview.isFetching);
  const ready = current && !!company && memberReady && registerReady;
  const record = ready && !memberInvalid && memberSummary ? member.data : undefined;
  const summary = ready && company?.canReadRegister ? ownership.overview.data : undefined;
  const attention = useRegisterActivity(
    owner,
    companyUuid,
    summary?.classes ?? [],
    guard,
    !!summary?.classes.length && !directory?.isRefreshing && !memberInvalid && !ownership.scopeError,
    true,
  );
  const view = useMemo(() => ownershipView(summary, record), [summary, record]);
  const registered = !!summary?.classes.some(({ initialized }) => initialized);
  const ledgerPending = ready && !!company?.canReadRegister && !registered;
  const awaitingLedger = ledgerPending && !record;
  const selected = list.filters.class;
  const select = (uuid: string | null) => {
    const page =
      !uuid && view ? pageWith(rankOwnershipClasses(view.classes).findIndex((row) => row.uuid === selected)) : 1;
    list.setFilter('class', uuid ?? '', { clearSearch: true, page });
  };
  const selectedClass = view?.classes.find(({ uuid }) => uuid === selected);
  const overview = !phone || !selected || awaitingLedger;
  const trail = useRef<HTMLElement>(null);
  const details = useRef<HTMLHeadingElement>(null);
  const previous = useRef({ companyUuid, selected });
  useLayoutEffect(() => {
    const returned = previous.current;
    previous.current = { companyUuid, selected };
    if (returned.companyUuid !== companyUuid) return;
    if (selected) {
      if (returned.selected !== selected) details.current?.focus({ preventScroll: true });
      (phone ? document.getElementById('main') : trail.current)?.scrollIntoView?.();
    } else if (returned.selected) {
      const rows = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-class-uuid]'));
      const target =
        rows.find((row) => row.dataset.classUuid === returned.selected) ??
        document.querySelector<HTMLInputElement>('input[type="search"][aria-label="Search share classes"]') ??
        document.querySelector<HTMLInputElement>('label + div input[type="search"]') ??
        rows[0];
      target?.focus();
    }
  }, [companyUuid, selected, phone]);
  const failed =
    directory?.hasError ||
    memberInvalid ||
    (company?.canReadRegister && (ownership.classes.isError || ownership.overview.isError || ownership.scopeError)) ||
    (!!memberSummary && member.isError);
  const back = selected && !awaitingLedger && (
    <nav
      ref={trail}
      aria-label="Ownership trail"
      className="scroll-mt-4 flex min-w-0 flex-wrap items-center gap-3 text-sm"
    >
      <button
        type="button"
        onClick={() => select(null)}
        className="max-w-full break-words py-3 text-text-muted hover:text-text-primary"
      >
        Back to overview
      </button>
      {selectedClass && (
        <span className="flex min-w-0 max-w-full items-center gap-3 font-medium">
          <span aria-hidden className="shrink-0 text-text-muted">
            /
          </span>
          <span className="min-w-0 break-words">{selectedClass.symbol}</span>
        </span>
      )}
    </nav>
  );
  const retry = () =>
    Promise.all([
      directory?.retry(),
      ...(company?.canReadRegister ? [ownership.recover()] : []),
      ...(memberSummary ? [member.refetch()] : []),
    ]);
  return (
    <Page
      lede={phone && canSwitch && company ? company.name : 'Explore your companies and their share ownership.'}
      actions={
        canSwitch && (
          <FilterPopover label="Switch company" icon={<BuildingsIcon size={ICON_MD} aria-hidden="true" />}>
            {(close) => (
              <CompanyPicker
                label="Your companies"
                labelHidden
                companies={directory.companies.map((item) => ({
                  uuid: item.uuid,
                  name: item.name,
                  detail: [
                    item.canManage ? 'Company administrator' : item.canReadRegister ? 'Company access' : null,
                    item.memberUuids.length ? 'Member' : null,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                }))}
                value={company?.uuid ?? ''}
                onChange={(uuid) => {
                  if (context?.selectCompany(uuid)) close();
                }}
              />
            )}
          </FilterPopover>
        )
      }
    >
      {!directory || directory.hasError ? (
        <LoadError retry={retry} busy={directory?.isRefreshing}>
          Your ownership records could not be loaded.
        </LoadError>
      ) : !current ? (
        <OwnershipLoading />
      ) : directory.companies.length === 0 ? (
        <Section title="Your companies">
          <p className="text-sm text-text-muted">
            No company relationships yet. Open an invitation email from your company to access your shares or employee
            awards.
          </p>
        </Section>
      ) : (
        <>
          {(!ready || failed || !view) && back}
          <div className="flex min-w-0 flex-col gap-5">
            {!company ? (
              <Section title="Company unavailable">
                <p role="alert" className="text-sm text-text-muted">
                  This company is no longer available to your account.
                </p>
                {directory.companies.length === 1 && (
                  <Actions>
                    <PageAction
                      label="Open your company"
                      onClick={() => context?.selectCompany(directory.companies[0]!.uuid)}
                    />
                  </Actions>
                )}
              </Section>
            ) : failed ? (
              <LoadError retry={retry} busy={directory.isRefreshing}>
                Your ownership records could not be loaded.
              </LoadError>
            ) : !ready ? (
              <OwnershipLoading />
            ) : (
              <>
                {overview && company.canManage && ledgerPending && (
                  <GettingStarted hasClasses={!!summary?.classes.length} />
                )}
                {overview && attention.rows.length > 0 && (
                  <Section title="Needs attention">
                    <LinkRow
                      label={
                        attention.rows.length === 1
                          ? '1 decision to review'
                          : `${attention.rows.length} decisions to review`
                      }
                      to={`${DESTINATIONS.companyRegister.path}?company=${company.uuid}&attention=mine#activity`}
                    />
                  </Section>
                )}
                {awaitingLedger ? (
                  !company.canManage && (
                    <Section title="Ownership overview">
                      <p className="text-sm text-text-muted">{REGISTER_IMPORT_COPY.LEDGER_PENDING}</p>
                    </Section>
                  )
                ) : view ? (
                  <>
                    {overview && (
                      <Section title="Ownership overview">
                        <p className="text-sm text-text-muted">
                          {[
                            company.canManage
                              ? 'Company administrator'
                              : company.canReadRegister
                                ? 'Company access'
                                : null,
                            record ? 'Member' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {view.summary ? (
                          <OwnershipMetrics
                            summary={view.summary}
                            own={
                              record
                                ? String(view.classes.reduce((sum, row) => sum + BigInt(row.ownShares ?? '0'), 0n))
                                : undefined
                            }
                          />
                        ) : (
                          <dl className="grid grid-cols-2 gap-4 border-b border-border-subtle pb-4">
                            <div>
                              <dt className="text-sm text-text-muted">Your issued shares</dt>
                              <dd className="mt-1 text-2xl font-medium tabular-nums">
                                {formatShareCount(view.total ?? '0')}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-sm text-text-muted">Classes held</dt>
                              <dd className="mt-1 text-2xl font-medium tabular-nums">
                                {
                                  view.classes.filter(({ ownShares }) => ownShares !== null && BigInt(ownShares) > 0n)
                                    .length
                                }
                              </dd>
                            </div>
                          </dl>
                        )}
                        <OwnershipClasses
                          classes={view.classes}
                          total={view.total}
                          complete={view.complete}
                          personalOnly={view.personalOnly}
                          hasMember={!!record}
                          selected={selected || null}
                          onSelect={select}
                          list={list}
                        />
                      </Section>
                    )}
                    {back}
                    {selected && (
                      <Section title={selectedClass?.name ?? 'Class unavailable'} headingRef={details}>
                        {!selectedClass ? (
                          <p role="status" className="text-sm text-text-muted">
                            This share class is no longer available in the company overview.
                          </p>
                        ) : (
                          <>
                            <Rows>
                              <Row label="Share class">{selectedClass.symbol}</Row>
                              {!view.personalOnly && (
                                <Row label="Issued shares">
                                  {selectedClass.issuedSupply === null
                                    ? 'Not recorded'
                                    : formatShareCount(selectedClass.issuedSupply)}
                                </Row>
                              )}
                              {record && (
                                <Row label="Your shares">
                                  {selectedClass.ownShares === null
                                    ? 'Not recorded'
                                    : formatShareCount(selectedClass.ownShares)}
                                </Row>
                              )}
                              {record &&
                                !view.personalOnly &&
                                selectedClass.issuedSupply !== null &&
                                selectedClass.issuedSupply !== '0' &&
                                selectedClass.ownShares !== null && (
                                  <Row label="Your share of this class">
                                    {sharePercentage(selectedClass.ownShares, selectedClass.issuedSupply)}
                                  </Row>
                                )}
                            </Rows>
                            {company.canReadRegister ? (
                              <>
                                {!selectedClass.initialized ? (
                                  <p role="status" className="text-sm text-text-muted">
                                    Current ownership is not available for this class. Its ledger must be opened and its
                                    figures confirmed.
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
                                    {!!ownership.holders.data &&
                                      !(ownership.holders.isError && !ownership.holders.isFetching) && (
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
                                    context?.companyPath(
                                      generatePath(DESTINATIONS.companyClass.path, { uuid: selectedClass.uuid }),
                                    ) ?? generatePath(DESTINATIONS.companyClass.path, { uuid: selectedClass.uuid })
                                  }
                                  state={{ registerCompany: company.uuid }}
                                  label="Class details"
                                  context={selectedClass.name}
                                />
                              </>
                            ) : (
                              <>
                                <p className="text-sm text-text-muted">
                                  Only your own holdings and awards are shown. Other shareholders’ records are private.
                                </p>
                                {record?.classes.some(({ uuid }) => uuid === selectedClass.uuid) && (
                                  <LinkRow
                                    to={
                                      context?.companyPath(
                                        `${DESTINATIONS.certificates.path}?class=${selectedClass.uuid}`,
                                      ) ?? `${DESTINATIONS.certificates.path}?class=${selectedClass.uuid}`
                                    }
                                    label="Certificates"
                                    context={selectedClass.name}
                                  />
                                )}
                              </>
                            )}
                          </>
                        )}
                      </Section>
                    )}
                  </>
                ) : (
                  <Section title="Ownership overview">
                    <p role="status" className="text-sm text-text-muted">
                      The current ownership figures could not be confirmed.
                    </p>
                  </Section>
                )}
                {record && <MemberAwards record={record} token={selected || null} />}
              </>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
