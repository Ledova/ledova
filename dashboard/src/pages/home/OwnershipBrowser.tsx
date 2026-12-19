import { useContext, useMemo, useRef, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BuildingsIcon } from '@phosphor-icons/react';
import {
  DESTINATIONS,
  failureStatus,
  ownershipLabel,
  ownershipView,
  pageWith,
  rankOwnershipClasses,
  REGISTER_IMPORT_COPY,
  useCompanyOwnership,
  useRegisterActivity,
  useSubmissionOwner,
} from '@ledova/shared';
import { Actions, Page, PageAction, PageLink } from '@components/Page';
import { MEMBER_INVITATION_PATH } from '@utils/paths';
import { PhoneBar } from '@components/PhoneBar';
import { Failure, LinkRow, LoadError, Section } from '@components/Ledger';
import { CompanyPicker } from '@components/CompanyPicker';
import { FilterPopover } from '@components/FilterPopover';
import { ICON_MD } from '@components/iconSizes';
import { OwnershipMetrics } from './OwnershipMetrics';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useListParams } from '@hooks/useListParams';
import { useOwnershipMember } from './useOwnershipMember';
import { OwnershipClasses } from './OwnershipClasses';
import { OwnershipTrail } from './OwnershipTrail';
import { OwnershipClassDetail } from './OwnershipClassDetail';
import { OwnershipLoading } from './OwnershipLoading';
import { MemberAwards } from './MemberAwards';
import { GettingStarted } from './GettingStarted';
import { AccountCheck } from '@components/AccountCheck';
import type { OwnerProps } from '@components/OwnerProps';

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

function SignedInOwnership({ owner, currentOwner }: OwnerProps) {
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
  const { state, key } = useLocation();
  const notice = state?.noticeRecord;
  const list = useListParams(['class'], { preserveState: !notice });
  const ownership = useCompanyOwnership(owner, guard, company?.uuid ?? '', current && !!company?.canReadRegister, {
    token: list.filters.class,
    page: list.page,
    toFirstPage: () => list.setPage(1, true),
  });
  const memberSummary = directory?.members.find(
    (row) =>
      row.company.uuid === company?.uuid && company?.memberUuids.includes(row.uuid) && (!notice || notice === row.uuid),
  );
  const member = useOwnershipMember(company?.uuid ?? '', memberSummary, current && !!company, !!notice);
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
  const missingAward =
    notice &&
    (!memberSummary ||
      [403, 404].includes(failureStatus(member.error) ?? 0) ||
      (ready && !record?.awards.some(({ uuid }) => uuid === state.noticeAward)));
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
  const previous = useRef({ companyUuid, selected: '', phone });
  const showDetails = !!view && !awaitingLedger;
  useLayoutEffect(() => {
    if (selected && !showDetails) return;
    const returned = previous.current;
    previous.current = { companyUuid, selected, phone };
    if (selected) {
      if (returned.companyUuid === companyUuid && returned.selected === selected && returned.phone === phone) return;
      details.current?.focus({ preventScroll: true });
      (phone ? document.getElementById('main') : trail.current)?.scrollIntoView?.();
    } else if (returned.companyUuid === companyUuid && returned.selected) {
      const rows = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-class-uuid]'));
      const target =
        rows.find((row) => row.dataset.classUuid === returned.selected) ??
        document.querySelector<HTMLInputElement>('input[type="search"][aria-label="Search share classes"]') ??
        document.querySelector<HTMLInputElement>('label + div input[type="search"]') ??
        rows[0];
      target?.focus();
    }
  }, [companyUuid, selected, phone, showDetails]);
  const failed =
    directory?.hasError ||
    memberInvalid ||
    (company?.canReadRegister && (ownership.classes.isError || ownership.overview.isError || ownership.scopeError)) ||
    (!!memberSummary && member.isError);
  const back = selected && !awaitingLedger && (
    <OwnershipTrail trail={trail} selectedClass={selectedClass} select={select} />
  );
  const retry = () =>
    Promise.all([
      directory?.retry(),
      ...(company?.canReadRegister ? [ownership.recover()] : []),
      ...(memberSummary ? [member.refetch()] : []),
    ]);
  return (
    <Page
      lede={phone && canSwitch && company ? company.name : undefined}
      actions={
        canSwitch && (
          <FilterPopover label="Switch company" icon={<BuildingsIcon size={ICON_MD} aria-hidden="true" />}>
            {(close) => (
              <CompanyPicker
                companies={directory.companies}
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
      ) : missingAward ? (
        <Failure>This award is no longer available.</Failure>
      ) : directory.companies.length === 0 ? (
        <Section title="Your companies">
          <p className="text-sm text-text-muted">
            No company relationships yet. Open an invitation email from your company to access your shares or employee
            awards.
          </p>
          <Actions>
            <PageLink to={MEMBER_INVITATION_PATH} label="Accept invitation" primary />
          </Actions>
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
                        <p className="text-sm text-text-muted">{ownershipLabel(company, record)}</p>
                        <OwnershipMetrics view={view} member={!!record} phone={phone} />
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
                      <OwnershipClassDetail
                        details={details}
                        view={view}
                        selectedClass={selectedClass}
                        record={record}
                        company={company}
                        context={context}
                        ownership={ownership}
                        list={list}
                      />
                    )}
                  </>
                ) : (
                  <Section title="Ownership overview">
                    <p role="status" className="text-sm text-text-muted">
                      The current ownership figures could not be confirmed.
                    </p>
                  </Section>
                )}
                {record && (
                  <MemberAwards
                    key={state?.noticeAward ? key : undefined}
                    target={state?.noticeAward}
                    record={record}
                    classes={view?.classes}
                    token={selected || null}
                  />
                )}
              </>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
