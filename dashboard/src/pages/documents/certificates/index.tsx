import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CERTIFICATE_STATUSES,
  DESTINATIONS,
  SUPPORTING_DOCUMENTS,
  PERSONAL_OWNERSHIP,
  memberCertificateHistory,
  useCompanyCertificates,
  useSubmissionOwner,
  useAuth,
  useUserPreferences,
  type CertificateFilterValues,
  type CertificateStatus,
  type OrderSubmissionOwner,
} from '@ledova/shared';
import { CompanyContextNotice } from '@components/CompanyContextNotice';
import { LinkRow, LoadError, Loading, Section, Failure } from '@components/Ledger';
import { Page, PageActions } from '@components/Page';
import { SelectField } from '@components/SelectField';
import { PageTitle } from '@components/PageTitle';
import { useMemberWorkspace } from '@components/member-records/useMemberWorkspace';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { CertificateRecords, type CertificateClass } from './CertificateRecords';
import { CertificateFilters } from './CertificateFilters';

export default function CertificatesPage() {
  const context = useCompanyContext();
  const { read } = useMemberWorkspace();
  const { owner, boundary } = useSubmissionOwner();
  const authentication = useAuth();
  const preferences = useUserPreferences();
  const { search, state } = useLocation();
  const query = new URLSearchParams(search);
  const back =
    typeof state?.fromHolding === 'string'
      ? {
          label: 'Back to Dashboard',
          to:
            context?.companyPath(`${DESTINATIONS.home.path}?class=${encodeURIComponent(state.fromHolding)}`) ??
            DESTINATIONS.home.path,
        }
      : undefined;
  const filters: CertificateFilterValues = {
    search: (query.get('q') ?? '').slice(0, 100),
    status: (query.get('certificate_status') ?? 'all') as CertificateStatus,
  };
  const company = context?.company;
  const notice = state?.noticeRecord;
  const personal = notice ? company?.memberUuids.includes(notice) : !!company?.memberUuids.length;
  const companyUuid = context?.companyUuid ?? company?.uuid ?? '';
  const scope =
    owner && companyUuid ? `${owner.userUuid}/${owner.ownerAccountUuid}/${companyUuid}/${notice ?? ''}` : '';
  const confirmed =
    !!owner &&
    !authentication.isFetching &&
    !preferences.isError &&
    preferences.fetchStatus === 'idle' &&
    !!context &&
    context.directory.owner?.userUuid === owner.userUuid &&
    context.directory.owner.ownerAccountUuid === owner.ownerAccountUuid &&
    !context.directory.hasError &&
    !context.directory.isLoading &&
    !context.directory.isRefreshing;
  const access = !notice && company?.canReadRegister ? 'company' : personal ? 'personal' : null;
  const [retained, setRetained] = useState({ scope, access: confirmed ? access : null });
  if (retained.scope !== scope || (confirmed && retained.access !== access))
    setRetained({ scope, access: confirmed ? access : null });
  const currentAccess = confirmed ? access : retained.scope === scope ? retained.access : null;
  const waitingForMember =
    currentAccess === 'personal' &&
    (read.record?.company.uuid !== companyUuid || read.selectedUuid !== read.record.uuid);
  const available =
    confirmed && (currentAccess !== 'personal' || (!read.readFailed && !read.loading && !waitingForMember));
  return (
    <PageTitle.Provider value="Certificates">
      <Page back={back}>
        {currentAccess === 'personal' && read.readFailed ? (
          <LoadError retry={read.refresh} busy={read.refreshing}>
            Your member records could not be loaded.
          </LoadError>
        ) : context?.directory.hasError ? (
          <LoadError retry={context.directory.retry} busy={context.directory.isRefreshing}>
            Your company access could not be confirmed.
          </LoadError>
        ) : !available ? (
          <Loading>Loading certificate records…</Loading>
        ) : notice && !access ? (
          <Failure>This holding is no longer available.</Failure>
        ) : !company ? (
          <CompanyContextNotice />
        ) : !access ? (
          <p className="text-sm text-text-muted">Your account has no certificate access for this company.</p>
        ) : null}
        {owner && companyUuid && currentAccess === 'company' ? (
          <CompanyCertificates
            key={scope}
            owner={owner}
            currentOwner={boundary.get}
            company={companyUuid}
            filters={filters}
            available={available}
          />
        ) : owner && companyUuid && currentAccess === 'personal' ? (
          <PersonalCertificates key={scope} company={companyUuid} available={available} />
        ) : null}
      </Page>
    </PageTitle.Provider>
  );
}

function CompanyCertificates({
  owner,
  currentOwner,
  company,
  filters,
  available,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  company: string;
  filters: CertificateFilterValues;
  available: boolean;
}) {
  const location = useLocation();
  const [editing, setEditing] = useState(false);
  const requested = new URLSearchParams(location.search).get('class');
  const source = useCompanyCertificates(owner, currentOwner, company, requested, filters, undefined, available);
  const selected = source.options.find((item) => item.uuid === source.token);
  const readable = available && source.sourceReady;
  const notice = source.hasError ? (
    <LoadError retry={source.retry} busy={source.isRefreshing}>
      Certificate records could not be loaded.
    </LoadError>
  ) : source.unauthorised ? (
    <p className="text-sm text-text-muted">
      A current company register appointment is required to read certificate records.
    </p>
  ) : (
    <Loading>Loading certificate records…</Loading>
  );
  return (
    <>
      {available && !readable && notice}
      <CertificateWorkspace
        classes={source.options}
        selected={selected}
        disabled={editing || !available}
        filters={filters}
        available={readable}
      >
        {!readable ? null : source.hasError ? (
          notice
        ) : requested && !selected ? (
          <p className="text-sm text-text-muted">This share class is unavailable for the selected company.</p>
        ) : selected && !source.ready ? (
          <Loading>Loading certificate records…</Loading>
        ) : (
          <CertificateRecords
            key={JSON.stringify([company, selected?.uuid, filters])}
            onEditingChange={setEditing}
            selectedClass={selected}
            filters={filters}
            company={
              source.register && selected
                ? {
                    owner,
                    register: source.register,
                    entries: source.entries,
                    guard: source.guard,
                    sourceReady: source.ready && !source.more.failed && !source.more.loading,
                    readReady: source.ready,
                    more: source.more,
                  }
                : undefined
            }
          />
        )}
      </CertificateWorkspace>
      {readable && !source.hasError && !editing && (
        <Section title="Supporting documents">
          <ul className="divide-y divide-border-subtle">
            {SUPPORTING_DOCUMENTS.map(({ view, label, detail }) => (
              <li key={label}>
                <LinkRow to={`${DESTINATIONS.companyRegister.path}?company=${company}${view}`} label={label}>
                  <span className="block text-xs text-text-muted">{detail}</span>
                </LinkRow>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function PersonalCertificates({ company, available }: { company: string; available: boolean }) {
  const { read, held } = useMemberWorkspace();
  const location = useLocation();
  const requested = new URLSearchParams(location.search).get('class');
  const record = read.record?.company.uuid === company && read.selectedUuid === read.record.uuid ? read.record : null;
  const classes = record?.classes ?? [];
  const selected = requested
    ? classes.find((item) => item.uuid === requested)
    : classes.length === 1
      ? classes[0]
      : undefined;
  const history =
    selected && read.selectedToken === selected.uuid && read.entriesReady
      ? memberCertificateHistory(read.entries, selected.symbol)
      : null;
  return (
    <CertificateWorkspace
      classes={classes}
      selected={selected}
      disabled={held || !available}
      failure={read.error}
      available={available}
    >
      {!available ? null : !record ? (
        <Loading>Loading your certificate records…</Loading>
      ) : requested && !selected ? (
        <p className="text-sm text-text-muted">Your account has no member record for this share class.</p>
      ) : !classes.length && record.awards.length ? (
        <p className="text-sm text-text-muted">{PERSONAL_OWNERSHIP.awardOnly}</p>
      ) : selected && read.selectedToken === selected.uuid && read.retryEntries ? (
        <LoadError retry={read.retryEntries}>{PERSONAL_OWNERSHIP.historyUnavailable}</LoadError>
      ) : selected && !history ? (
        <Loading>Loading your certificate records…</Loading>
      ) : !history?.rows.length ? (
        <p className="text-sm text-text-muted">
          {selected ? 'No register entries for this class yet.' : 'No register entries yet.'}
        </p>
      ) : (
        <>
          <ul aria-label="Certificate records" className="divide-y divide-border-subtle">
            {history.rows.map((row) => (
              <li key={row.uuid} className="flex items-start justify-between gap-4 py-3 text-sm">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{row.label}</p>
                  <p className="text-xs text-text-muted">{row.date}</p>
                </div>
                <span className="max-w-[55%] shrink-0 break-words text-right tabular-nums">{row.change}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-text-muted">{history.note}</p>
        </>
      )}
    </CertificateWorkspace>
  );
}

function CertificateWorkspace({
  classes,
  selected,
  children,
  disabled,
  filters,
  failure,
  available,
}: {
  classes: CertificateClass[];
  selected?: CertificateClass;
  children: ReactNode;
  disabled: boolean;
  filters?: CertificateFilterValues;
  failure?: string | null;
  available: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const requested = new URLSearchParams(location.search).get('class');
  const choose = (uuid: string) => {
    if (disabled || !classes.some((item) => item.uuid === uuid)) return;
    const query = new URLSearchParams(location.search);
    query.set('class', uuid);
    query.delete('page');
    navigate(
      { search: query.toString(), hash: location.hash },
      {
        state: location.state,
        replace: !!location.state?.fromHolding,
      },
    );
  };
  useEffect(() => {
    if (!available || requested || !selected) return;
    const query = new URLSearchParams(location.search);
    query.set('class', selected.uuid);
    navigate({ search: query.toString(), hash: location.hash }, { replace: true, state: location.state });
  }, [available, requested, selected, location, navigate]);
  return (
    <div hidden={!available}>
      <Section title="Certificate records">
        {filters && (
          <PageActions>
            <div hidden={!available || !selected}>
              <CertificateFilters applied={filters} disabled={disabled} available={available} />
            </div>
          </PageActions>
        )}
        {(classes.length > 1 || (classes.length === 1 && !selected)) && (
          <SelectField
            label="Share class"
            options={[
              { value: '', label: 'Choose a share class', disabled: true },
              ...classes.map((item) => ({ value: item.uuid, label: `${item.name} · ${item.symbol}` })),
            ]}
            value={selected?.uuid ?? ''}
            disabled={disabled}
            onChange={choose}
          />
        )}
        <Failure>{failure}</Failure>
        {selected && filters && !CERTIFICATE_STATUSES.some(([value]) => value === filters.status) ? (
          <Failure>This certificate status is unavailable. Choose a status or Clear in Filters.</Failure>
        ) : !selected && !requested && classes.length > 1 ? null : (
          children
        )}
      </Section>
    </div>
  );
}
