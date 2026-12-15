import { WorkspaceLinks } from '@components/WorkspaceLinks';
import { SelectField } from '@components/SelectField';
import { FilterPopover } from '@components/FilterPopover';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  DESTINATIONS,
  appointmentForRegisterStep,
  hasCurrentRegisterReadAuthority,
  ownershipSummary,
  useSubmissionOwner,
  useUserPreferences,
  USER_PREFERENCES_QUERY_KEY,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
  useOwnAppointments,
  useRegisterClasses,
} from '@ledova/shared';
import { LoadError, Loading, Section } from '@components/Ledger';
import { PhoneBar } from '@components/PhoneBar';
import { PageTitle } from '@components/PageTitle';
import { documentView, ledgerTask, pageTitle, type LedgerTask } from '@utils/destinations';
import type { Landed } from '@pages/company/ledger/shared/registerPlace';
import { Actions, Page, PageActions, PageLink } from '@components/Page';
import { CompanyContextNotice } from '@components/CompanyContextNotice';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { certificatesLocation } from '@utils/paths';

import { Activity } from './Activity';
import { ClassChanges } from './ClassChanges';
import { ClassImports } from './ClassImports';
import { ClassIssues } from './ClassIssues';
import { ClassAwards } from './ClassAwards';
import { ClassTransfers } from './ClassTransfers';
import { classOption } from './shared/shareholders';
import { CompanyPeople } from './CompanyPeople';
import { ClassInspectionCopy } from './ClassInspectionCopy';
import { CompanyMemberAccess } from './CompanyMemberAccess';
import { CompanyPack } from './CompanyPack';
import { RegisterParticulars } from './RegisterParticulars';
import { RegisterSetup } from './RegisterSetup';
import { ShareClasses } from './ShareClasses';
import { useCompanyRegister } from '@pages/company/shared/useCompanyRegister';
import { ownerGuard } from '@pages/company/shared/ownerGuard';
import { useLedgerNavigation } from '@components/LedgerNavigation';
import { AccountCheck } from '@components/AccountCheck';

function RegisterPage({
  sections,
  task,
  hideLinks,
  children,
}: {
  sections?: ReactNode;
  hideLinks?: boolean;
  task?: LedgerTask;
  children: ReactNode;
}) {
  const { hash } = useLocation();
  const { phone } = useContext(PhoneBar);
  const context = useCompanyContext();
  const hashTask = hash.slice(1);
  const documents = documentView(hashTask);
  const shownTask = task ?? ledgerTask(hashTask);
  const title = pageTitle('companyRegister', shownTask ?? hashTask);
  const activity = `${DESTINATIONS.companyRegister.path}#activity`;
  return (
    <PageTitle.Provider value={title}>
      <Page
        back={
          phone && shownTask === 'issue'
            ? {
                to: context?.companyPath(activity) ?? activity,
                label: 'Back to Activity',
                state: { workspaceSwitch: true },
              }
            : undefined
        }
        links={
          hideLinks ? undefined : documents === 'inspection-copies' ? (
            <WorkspaceLinks current="InspectionCopies" />
          ) : documents === 'company-pack' ? (
            <WorkspaceLinks current="CompanyPack" />
          ) : hash === '#member-access' ? (
            <WorkspaceLinks current="MemberAccess" />
          ) : undefined
        }
        lede={
          hash === '#activity'
            ? 'Review issues, transfers, opening records and corrections.'
            : shownTask === 'issue'
              ? 'Record a company-approved share issue.'
              : shownTask === 'transfer'
                ? 'Record a transfer between shareholders.'
                : shownTask === 'corrections'
                  ? 'Review the register’s changes and delete a mistaken entry.'
                  : hash === '#awards'
                    ? 'Record employee entitlements and vesting. Shares are issued through a separate company decision.'
                    : documents === 'inspection-copies'
                      ? 'Prepare a copy of the register for someone who requests one.'
                      : documents === 'company-pack'
                        ? 'Prepare a package of the company’s records.'
                        : hash === '#shareholders'
                          ? 'Who holds shares and what they hold in each class.'
                          : hash === '#member-access'
                            ? 'Invite people to their records and manage their access.'
                            : 'Share classes and current ownership.'
        }
      >
        {children}
        {sections}
      </Page>
    </PageTitle.Provider>
  );
}

export default function CompanyRegisterPage() {
  const location = useLocation();
  const { owner, boundary } = useSubmissionOwner();
  if (location.hash === '#certificates' || location.hash === '#documents')
    return <Navigate to={certificatesLocation(location)} state={location.state} replace />;
  if (owner)
    return (
      <OwnRegister key={`${owner.userUuid}/${owner.ownerAccountUuid}`} owner={owner} currentOwner={boundary.get} />
    );
  return (
    <RegisterPage>
      <AccountCheck />
    </RegisterPage>
  );
}

function OwnRegister({
  owner,
  currentOwner,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
}) {
  const { setState: setLedgerNavigation } = useLedgerNavigation();
  const companyContext = useCompanyContext();
  const [memberHeld, setMemberHeld] = useState(false);
  const [personHeld, setPersonHeld] = useState(false);
  const [documentTask, setDocumentTask] = useState<string | null>(null);
  const documentEditing = useCallback((task: string, open: boolean) => {
    setDocumentTask((current) => (open ? task : current === task ? null : current));
  }, []);
  const location = useLocation();
  const navigate = useNavigate();
  const { hash } = location;
  const documents = documentView(hash.slice(1));
  useEffect(() => {
    if (location.hash !== '#history') return;
    navigate(
      { pathname: location.pathname, search: location.search, hash: '#corrections' },
      { replace: true, state: location.state },
    );
  }, [location, navigate]);
  const includeEmptyCompanies = ['#shareholders', '#member-access'].includes(hash) || documents === 'company-pack';
  const [heldClasses, setHeldClasses] = useState<ReadonlySet<string>>(() => new Set());
  const [editingAwards, setEditingAwards] = useState<ReadonlySet<string>>(() => new Set());
  const awardEditing = useCallback((token: string, editing: boolean) => {
    setEditingAwards((current) => {
      if (current.has(token) === editing) return current;
      const next = new Set(current);
      if (editing) next.add(token);
      else next.delete(token);
      return next;
    });
  }, []);
  const [retainedScope, setRetainedScope] = useState<{
    company: { uuid: string; name: string };
    registers: TokenHoldersResponse[];
  } | null>(null);
  const held = memberHeld || personHeld || heldClasses.size > 0;
  const activity = hash === '#activity' && !held;
  const retained =
    held && retainedScope
      ? { company: retainedScope.company, tokens: retainedScope.registers.map(({ token }) => token.uuid) }
      : undefined;
  const guard = useMemo(() => ownerGuard(owner, currentOwner), [owner, currentOwner]);
  const listedClasses = useRegisterClasses(owner, guard);
  const classView = hash === '#awards' || documents === 'inspection-copies';
  const statedToken =
    (classView && new URLSearchParams(location.search).get('class')) ||
    (!activity && typeof location.state?.registerToken === 'string' ? location.state.registerToken : '');
  const registerToken =
    listedClasses.isSuccess && !listedClasses.data.some(({ uuid }) => uuid === statedToken) ? '' : statedToken;
  const statedCompany =
    typeof location.state?.registerCompany === 'string' ? location.state.registerCompany : undefined;
  const requestedCompany =
    new URLSearchParams(location.search).get('company') ??
    statedCompany ??
    (registerToken ? undefined : companyContext ? (companyContext.companyUuid ?? '') : undefined);
  const includeCompanyAppointments = activity || includeEmptyCompanies || !!companyContext?.companyUuid;
  const { classes, companies, company, registers, companyAppointments } = useCompanyRegister(
    owner,
    guard,
    retained,
    includeCompanyAppointments,
    requestedCompany,
    registerToken,
    !activity,
  );
  const companiesReady =
    !includeCompanyAppointments ||
    classes.data?.some((item) => item.companyUuid === company?.uuid) ||
    (companyAppointments.isSuccess && (!!company || companyAppointments.fetchStatus === 'idle'));
  const preferenceRead = useUserPreferences();
  const client = useQueryClient();
  const preferences = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
  const scope =
    held && retainedScope
      ? { company: retainedScope.company, registers: registers.data ?? retainedScope.registers }
      : company && registers.data && (!activity || retainedScope?.company.uuid === company.uuid)
        ? { company, registers: registers.data }
        : null;
  const appointments = useOwnAppointments(owner, guard, { enabled: !!scope });
  const classScope = scope ?? retainedScope;
  const emptyAuthorityRead = useRef('');
  useEffect(() => {
    const read = `${scope?.company.uuid}/${classes.dataUpdatedAt}`;
    if (
      scope &&
      classes.isSuccess &&
      !classes.isFetching &&
      !classes.data.some((row) => row.companyUuid === scope?.company.uuid) &&
      appointments.dataUpdatedAt < classes.dataUpdatedAt &&
      !appointments.isFetching &&
      emptyAuthorityRead.current !== read
    ) {
      emptyAuthorityRead.current = read;
      void appointments.refetch();
    }
  }, [
    classes.data,
    classes.isSuccess,
    classes.isFetching,
    classes.dataUpdatedAt,
    scope?.company.uuid,
    appointments.dataUpdatedAt,
    appointments.isFetching,
  ]);
  const readable =
    preferences?.status === 'success' &&
    companiesReady &&
    classes.isSuccess &&
    registers.isSuccess &&
    !!scope &&
    scope.registers.every(({ token }) =>
      classes.data.some((item) => item.uuid === token.uuid && item.companyUuid === scope.company.uuid),
    );
  const sourceReady =
    readable &&
    preferences?.fetchStatus === 'idle' &&
    classes.fetchStatus === 'idle' &&
    registers.fetchStatus === 'idle';
  let ownershipReady = false;
  let ownershipInvalid = false;
  if (sourceReady && scope) {
    try {
      const expected = classes.data.filter((item) => item.companyUuid === scope.company.uuid);
      if (scope.registers.length !== expected.length)
        throw new Error('The company register did not include every share class.');
      ownershipSummary(scope.registers);
      ownershipReady = true;
    } catch {
      ownershipInvalid = true;
    }
  }
  if (
    !held &&
    sourceReady &&
    scope &&
    (retainedScope?.company.uuid !== scope.company.uuid || retainedScope.registers !== scope.registers)
  )
    setRetainedScope(scope);
  const classHeld = useCallback((token: string, held: boolean) => {
    setHeldClasses((current) => {
      if (current.has(token) === held) return current;
      const next = new Set(current);
      if (held) next.add(token);
      else next.delete(token);
      return next;
    });
  }, []);
  const allotmentHeld = useCallback(
    (token: string, held: boolean) => classHeld(`allotments/${token}`, held),
    [classHeld],
  );
  const deletionHeld = useCallback((held: boolean) => classHeld('class-deletion', held), [classHeld]);
  const awardHeld = useCallback((token: string, held: boolean) => classHeld(`awards/${token}`, held), [classHeld]);
  const grantHeld = useCallback((token: string, held: boolean) => classHeld(`grants/${token}`, held), [classHeld]);
  const transferHeld = useCallback(
    (token: string, uuid: string, held: boolean) => classHeld(`transfer/${token}/${uuid}`, held),
    [classHeld],
  );
  const correctionHeld = useCallback(
    (token: string, uuid: string, held: boolean) => classHeld(`corrections/${token}/${uuid}`, held),
    [classHeld],
  );
  const registerCompany =
    new URLSearchParams(location.search).get('company') ??
    statedCompany ??
    classes.data?.find((item) => item.uuid === registerToken)?.companyUuid ??
    companyContext?.companyUuid ??
    '';
  const hashTask = hash.slice(1);
  const registerTask = ledgerTask(hashTask) ?? ledgerTask(location.state?.registerTask);
  const registerOutcome =
    typeof location.state?.registerOutcome === 'string' ? location.state.registerOutcome : undefined;
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);
  const classNotice =
    typeof location.state?.classNotice === 'string' && clearedNotice !== location.key
      ? location.state.classNotice
      : undefined;
  const inviteMember = typeof location.state?.inviteMember === 'string' ? location.state.inviteMember : undefined;
  const issueMember = typeof location.state?.issueMember === 'string' ? location.state.issueMember : undefined;
  const issueAward = typeof location.state?.issueAward === 'string' ? location.state.issueAward : undefined;
  const registerRecord = typeof location.state?.registerRecord === 'string' ? location.state.registerRecord : undefined;
  const landed: Landed | undefined = registerRecord
    ? { record: registerRecord, key: location.key, outcome: registerOutcome }
    : undefined;
  const view = activity
    ? 'activity'
    : hash === '#awards'
      ? 'awards'
      : documents
        ? 'documents'
        : hash === '#shareholders'
          ? 'shareholders'
          : hash === '#member-access'
            ? 'member-access'
            : 'register';
  const heldShareholderView = personHeld
    ? 'shareholders'
    : memberHeld
      ? 'member-access'
      : [...heldClasses].some((key) => key.startsWith('awards/'))
        ? 'awards'
        : undefined;
  const requestedToken =
    scope && scope.company.uuid === registerCompany && scope.registers.some(({ token }) => token.uuid === registerToken)
      ? registerToken
      : undefined;
  const taskToken =
    requestedToken ??
    (scope && !classView && (ledgerTask(hashTask) || (registerTask && scope.company.uuid === registerCompany))
      ? scope.registers[0]?.token.uuid
      : undefined);
  const pinned = [...heldClasses].find((key) =>
    ['allotments/', 'grants/', 'transfer/', 'corrections/', 'awards/'].some((prefix) => key.startsWith(prefix)),
  );
  const pinnedParts = pinned?.split('/');
  const selectedTask =
    pinnedParts?.[0] === 'allotments' || pinnedParts?.[0] === 'grants'
      ? 'issue'
      : pinnedParts?.[0] === 'transfer'
        ? 'transfer'
        : pinnedParts?.[0] === 'corrections'
          ? 'corrections'
          : taskToken || registerTask === 'corrections'
            ? registerTask
            : undefined;
  const candidateToken =
    pinnedParts && pinnedParts[1] !== 'company'
      ? pinnedParts[1]
      : view === 'awards' && editingAwards.size > 0
        ? [...editingAwards][0]
        : documents === 'inspection-copies' && documentTask?.startsWith('inspection/')
          ? documentTask.slice('inspection/'.length)
          : taskToken;
  const missingClass = classView && !!statedToken && !requestedToken && !candidateToken;
  const selectedToken = scope?.registers.some(({ token }) => token.uuid === candidateToken)
    ? candidateToken
    : (view === 'register' && selectedTask) || (scope?.registers.length === 1 && !missingClass)
      ? scope?.registers[0]?.token.uuid
      : undefined;
  const selectedClass = scope?.registers.find(({ token }) => token.uuid === selectedToken)?.token;
  const canAddClass =
    !held &&
    sourceReady &&
    !!scope &&
    appointments.isSuccess &&
    !appointments.isFetching &&
    !!appointmentForRegisterStep(appointments.data, scope.company.uuid, 'prepare');
  useEffect(() => {
    setLedgerNavigation({
      company: activity ? company?.uuid : scope?.company.uuid,
      token: activity ? undefined : selectedToken,
      task: selectedTask,
      shareholderView: heldShareholderView,
      blocked: held || (!activity && !sourceReady),
      held,
    });
    return () => setLedgerNavigation(null);
  }, [
    setLedgerNavigation,
    activity,
    company?.uuid,
    scope?.company.uuid,
    selectedToken,
    selectedTask,
    heldShareholderView,
    held,
    sourceReady,
  ]);
  const classSections = useRef(new Map<string, HTMLLIElement>());
  const focusedContext = useRef('');
  useEffect(() => {
    if (
      location.state?.classFilter ||
      focusedContext.current === location.key ||
      held ||
      !sourceReady ||
      includeEmptyCompanies ||
      (view === 'register' && !selectedTask) ||
      !registerToken ||
      scope?.company.uuid !== registerCompany ||
      !scope.registers.some(({ token }) => token.uuid === registerToken)
    )
      return;
    const section = classSections.current.get(registerToken);
    if (!section) return;
    if (!registerRecord) {
      section.focus({ preventScroll: true });
      section.scrollIntoView?.({ block: 'start' });
    }
    focusedContext.current = location.key;
  }, [
    location.key,
    location.state?.classFilter,
    held,
    sourceReady,
    view,
    includeEmptyCompanies,
    selectedTask,
    registerToken,
    registerRecord,
    registerCompany,
    scope,
  ]);

  const classLocked =
    held || (view === 'awards' && editingAwards.size > 0) || (documents === 'inspection-copies' && !!documentTask);
  const chooseClass = (token: string) => {
    if (!scope || classLocked || !sourceReady) return;
    const search = new URLSearchParams(location.search);
    search.set('company', scope.company.uuid);
    if (classView && token) search.set('class', token);
    else search.delete('class');
    navigate(
      { pathname: location.pathname, search: search.toString(), hash },
      {
        replace: true,
        state: { classFilter: true, registerToken: token, registerTask: classView ? undefined : selectedTask },
      },
    );
  };
  const membersVisible = view === 'member-access' && (!memberHeld || view === heldShareholderView);
  return (
    <RegisterPage
      hideLinks={!!documentTask || memberHeld}
      task={view === 'register' ? selectedTask : undefined}
      sections={
        scope && (
          <>
            <div hidden={!membersVisible}>
              <CompanyMemberAccess
                key={`members/${scope.company.uuid}`}
                owner={owner}
                guard={guard}
                company={scope.company.uuid}
                registers={scope.registers}
                sourceReady={sourceReady}
                inviteMember={inviteMember}
                onHeldChange={setMemberHeld}
              />
            </div>
            <div
              hidden={view !== 'register' || selectedTask !== 'corrections'}
              className="flex flex-col gap-4 sm:gap-5 md:gap-6"
            >
              <RegisterParticulars
                key={`particulars/${scope.company.uuid}`}
                landed={landed}
                owner={owner}
                guard={guard}
                company={scope.company.uuid}
                registers={scope.registers}
                visible={view === 'register' && selectedTask === 'corrections' && sourceReady}
              />
            </div>
            <div hidden={documents !== 'company-pack'}>
              {readable && (
                <CompanyPack
                  owner={owner}
                  guard={guard}
                  company={scope.company.uuid}
                  sourceReady={sourceReady && documents === 'company-pack'}
                  onEditingChange={documentEditing}
                />
              )}
            </div>
          </>
        )
      }
    >
      {scope && classView && sourceReady && scope.registers.length === 0 && (
        <p className="text-sm text-text-muted">No share classes yet.</p>
      )}
      {scope && sourceReady && missingClass && (
        <p className="text-sm text-text-muted">This share class is unavailable for the selected company.</p>
      )}
      {scope &&
        sourceReady &&
        scope.registers.length > 0 &&
        (scope.registers.length > 1 || missingClass) &&
        (documents === 'inspection-copies' ? (
          <SelectField
            label="Share class"
            options={[
              { value: '', label: 'Choose a share class', disabled: true },
              ...scope.registers.map(classOption),
            ]}
            value={selectedToken ?? ''}
            disabled={classLocked}
            onChange={chooseClass}
          />
        ) : (view === 'register' && selectedTask) || view === 'awards' ? (
          <PageActions>
            <FilterPopover
              resetKey={`${scope.company.uuid}/${view === 'awards' ? 'awards' : selectedTask}`}
              active={view === 'awards' && !!selectedToken}
            >
              {(close) => (
                <SelectField
                  label="Share class"
                  options={[
                    ...(missingClass
                      ? [{ value: '', label: 'Choose a share class', disabled: true }]
                      : view === 'awards'
                        ? [{ value: '', label: 'All share classes' }]
                        : []),
                    ...scope.registers.map(classOption),
                  ]}
                  value={selectedToken ?? ''}
                  disabled={classLocked}
                  onChange={(token) => {
                    close();
                    chooseClass(token);
                  }}
                />
              )}
            </FilterPopover>
          </PageActions>
        ) : null)}
      {scope && view === 'awards' && !selectedToken && !missingClass && scope.registers.length > 1 && (
        <ClassAwards
          key={`awards/${scope.company.uuid}`}
          owner={owner}
          guard={guard}
          registers={scope.registers}
          company={scope.company.uuid}
          sourceReady={sourceReady}
        />
      )}
      {activity && company && classes.isSuccess && !preferenceRead.isError ? (
        <Activity
          key={`activity/${company.uuid}`}
          owner={owner}
          company={company.uuid}
          guard={guard}
          classes={classes.data.filter((row) => row.companyUuid === company.uuid)}
          available={
            preferences?.status === 'success' && preferences.fetchStatus === 'idle' && classes.fetchStatus === 'idle'
          }
        />
      ) : preferenceRead.isError ? (
        <LoadError retry={() => preferenceRead.refetch()} busy={preferenceRead.isFetching}>
          Your account could not be loaded.
        </LoadError>
      ) : includeCompanyAppointments && companyAppointments.isError && !companiesReady ? (
        <LoadError retry={() => companyAppointments.refetch()} busy={companyAppointments.isFetching}>
          The companies could not be loaded.
        </LoadError>
      ) : preferenceRead.isFetching || classes.isPending || !companiesReady ? (
        <Loading>Loading the register…</Loading>
      ) : classes.isError || registers.isError || (held && !sourceReady) ? (
        <LoadError
          retry={() => {
            void classes.refetch();
            void registers.refetch();
            if (heldClasses.has('class-deletion')) void appointments.refetch();
          }}
          busy={
            classes.isFetching || registers.isFetching || (heldClasses.has('class-deletion') && appointments.isFetching)
          }
        >
          The register could not be loaded.
        </LoadError>
      ) : !company && companyContext ? (
        <CompanyContextNotice />
      ) : companies.length === 0 ? (
        <RegisterSetup owner={owner} guard={guard} />
      ) : !company ? (
        <CompanyContextNotice />
      ) : registers.isPending ? (
        <Loading>Loading the register…</Loading>
      ) : null}
      {scope && (view === 'register' || view === 'shareholders') && ownershipInvalid && (
        <LoadError
          retry={() => {
            void classes.refetch();
            void registers.refetch();
          }}
          busy={classes.isFetching || registers.isFetching}
        >
          The register could not be loaded.
        </LoadError>
      )}
      {scope && personHeld && view !== 'shareholders' && (
        <div className="space-y-3">
          <p role="status" className="text-sm text-text-muted">
            A person save is unfinished. Return to its original form to finish it.
          </p>
          <Actions>
            <PageLink
              to={`${DESTINATIONS.companyRegister.path}?company=${scope.company.uuid}#shareholders`}
              state={{ registerCompany: scope.company.uuid }}
              label="Return to person form"
            />
          </Actions>
        </div>
      )}
      {scope && memberHeld && view !== heldShareholderView && (
        <div className="space-y-3">
          <p role="status" className="text-sm text-text-muted">
            A member action is unfinished. Return to its original form to finish it.
          </p>
          <Actions>
            <PageLink
              to={`${DESTINATIONS.companyRegister.path}?company=${scope.company.uuid}#${heldShareholderView}`}
              state={{ registerCompany: scope.company.uuid }}
              label="Return to member action"
            />
          </Actions>
        </div>
      )}
      {scope && (includeEmptyCompanies || personHeld) && (
        <div hidden={view !== 'shareholders' || !ownershipReady} className="flex flex-col gap-4 sm:gap-5 md:gap-6">
          <CompanyPeople
            key={scope.company.uuid}
            owner={owner}
            guard={guard}
            registers={scope.registers}
            classes={classes.data ?? []}
            company={scope.company.uuid}
            blocked={held}
            sourceReady={ownershipReady}
            visible={view === 'shareholders' && ownershipReady}
            onHeldChange={setPersonHeld}
          />
        </div>
      )}
      {classScope && (
        <ShareClasses
          key={classScope.company.uuid}
          notice={classNotice}
          onNoticeClear={() => setClearedNotice(location.key)}
          owner={owner}
          company={classScope.company.uuid}
          classes={classes.data ?? []}
          registers={classScope.registers}
          guard={guard}
          available={
            preferences?.status === 'success' &&
            preferences.fetchStatus === 'idle' &&
            companiesReady &&
            classes.isSuccess &&
            classes.fetchStatus === 'idle' &&
            (classes.data.some((row) => row.companyUuid === classScope.company.uuid) ||
              (appointments.isSuccess &&
                !appointments.isFetching &&
                appointments.dataUpdatedAt >= classes.dataUpdatedAt &&
                hasCurrentRegisterReadAuthority(appointments.data, classScope.company.uuid))) &&
            (requestedCompany === undefined || requestedCompany === classScope.company.uuid) &&
            (!registerToken ||
              classes.data?.some((row) => row.uuid === registerToken && row.companyUuid === classScope.company.uuid)) &&
            (!held || heldClasses.has('class-deletion'))
          }
          ready={ownershipReady}
          visible={view === 'register' && !selectedTask}
          blocked={held}
          canAdd={canAddClass}
          onHeldChange={deletionHeld}
        />
      )}
      {scope &&
        ((view === 'register' && selectedTask) ||
          (documents === 'inspection-copies' && scope.registers.length === 1)) &&
        sourceReady &&
        selectedClass && (
          <p className="text-sm text-text-muted">
            {selectedClass.name} · {selectedClass.symbol}
          </p>
        )}
      {scope && (
        <ul hidden={activity || includeEmptyCompanies} className="flex flex-col gap-6">
          {scope.registers.map((register) => (
            <li
              key={register.token.uuid}
              hidden={
                ((view === 'awards' || view === 'documents') && selectedToken !== register.token.uuid) ||
                documents === 'company-pack' ||
                (view === 'documents' && !!documentTask && documentTask !== `inspection/${register.token.uuid}`) ||
                (view === 'register' && (!selectedTask || selectedToken !== register.token.uuid))
              }
              tabIndex={-1}
              className="scroll-mt-6"
              ref={(section) => {
                if (section) classSections.current.set(register.token.uuid, section);
                else classSections.current.delete(register.token.uuid);
              }}
            >
              <section className="flex flex-col gap-5">
                <h2
                  hidden={
                    view === 'awards' ||
                    view === 'documents' ||
                    (sourceReady && view === 'register' && (selectedTask === 'issue' || selectedTask === 'transfer'))
                  }
                  className={
                    sourceReady && view === 'register' && selectedTask === 'corrections'
                      ? 'sr-only'
                      : 'break-words font-display text-xl tracking-[-0.01em] text-text-primary'
                  }
                >
                  {sourceReady ? `${register.token.name} · ${register.token.symbol}` : 'Ledger task recovery'}
                </h2>
                <div className="flex flex-col gap-5">
                  <div hidden={view !== 'register' || selectedTask !== 'issue'}>
                    <ClassIssues
                      key={`issues/${scope.company.uuid}/${register.token.uuid}`}
                      owner={owner}
                      guard={guard}
                      register={register}
                      company={scope.company.uuid}
                      sourceReady={sourceReady}
                      visible={view === 'register' && selectedTask === 'issue' && selectedToken === register.token.uuid}
                      onAllotmentHeld={allotmentHeld}
                      onGrantHeld={grantHeld}
                      request={
                        registerTask === 'issue' && register.token.uuid === requestedToken
                          ? { key: location.key, member: issueMember, award: issueAward, record: registerRecord }
                          : undefined
                      }
                    />
                  </div>
                  <div hidden={view !== 'register' || selectedTask !== 'transfer'}>
                    <ClassTransfers
                      landed={landed}
                      owner={owner}
                      guard={guard}
                      register={register}
                      company={scope.company.uuid}
                      visible={
                        view === 'register' &&
                        selectedTask === 'transfer' &&
                        selectedToken === register.token.uuid &&
                        sourceReady
                      }
                      onHeldChange={transferHeld}
                    />
                  </div>
                  <div hidden={view !== 'register' || selectedTask !== 'corrections'} className="flex flex-col gap-5">
                    <Section title="Changes">
                      <ClassChanges
                        owner={owner}
                        guard={guard}
                        token={register.token.uuid}
                        company={scope.company.uuid}
                        register={register}
                        sourceReady={sourceReady}
                        visible={
                          view === 'register' &&
                          selectedTask === 'corrections' &&
                          selectedToken === register.token.uuid &&
                          sourceReady
                        }
                      />
                    </Section>
                    <Section title="Opening records">
                      <ClassImports
                        landed={landed}
                        owner={owner}
                        guard={guard}
                        register={register}
                        company={scope.company.uuid}
                        visible={
                          view === 'register' &&
                          selectedTask === 'corrections' &&
                          selectedToken === register.token.uuid &&
                          sourceReady
                        }
                        onHeldChange={correctionHeld}
                      />
                    </Section>
                  </div>
                  <div hidden={view !== 'awards'} className="space-y-5">
                    {((view === 'awards' && selectedToken === register.token.uuid) ||
                      editingAwards.has(register.token.uuid)) && (
                      <ClassAwards
                        key={`${scope.company.uuid}/${register.token.uuid}`}
                        owner={owner}
                        guard={guard}
                        registers={[register]}
                        company={scope.company.uuid}
                        sourceReady={sourceReady}
                        onHeldChange={awardHeld}
                        onEditingChange={awardEditing}
                        active={view === 'awards' && selectedToken === register.token.uuid}
                      />
                    )}
                  </div>
                  <div
                    hidden={
                      documents !== 'inspection-copies' ||
                      (!!documentTask && documentTask !== `inspection/${register.token.uuid}`)
                    }
                  >
                    {readable && (
                      <ClassInspectionCopy
                        owner={owner}
                        company={scope.company.uuid}
                        register={register}
                        guard={guard}
                        sourceReady={
                          sourceReady &&
                          documents === 'inspection-copies' &&
                          selectedToken === register.token.uuid &&
                          (!documentTask || documentTask === `inspection/${register.token.uuid}`)
                        }
                        onEditingChange={documentEditing}
                      />
                    )}
                  </div>
                </div>
              </section>
            </li>
          ))}
        </ul>
      )}
    </RegisterPage>
  );
}
