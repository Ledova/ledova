import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  matchPath,
  useBeforeUnload,
  useBlocker,
  useLocation,
  useNavigate,
  type BlockerFunction,
  type Location,
} from 'react-router-dom';
import { DESTINATIONS, useSubmissionOwner, useOwnershipCompanies } from '@ledova/shared';
import { CompanyContext } from '@hooks/useCompanyContext';
import { documentView } from '@utils/destinations';
import { lastCompany, rememberCompany } from '@utils/lastCompany';
import { useLedgerNavigation, type LedgerNavigationState } from './LedgerNavigation';
import { Confirmation } from './Modal';

function ledgerParams(pathname: string) {
  return Object.values(DESTINATIONS)
    .filter(({ path }) => path.startsWith(DESTINATIONS.companyRegister.path))
    .sort((left, right) => Number(left.path.includes(':')) - Number(right.path.includes(':')))
    .map(({ path }) => matchPath(path, pathname)?.params)
    .find(Boolean);
}

function companyScopeAt(
  location: Pick<Location, 'pathname' | 'search' | 'state'>,
  ledger: LedgerNavigationState | null,
  companies: readonly { uuid: string }[],
  remembered: string | null,
) {
  const params = ledgerParams(location.pathname);
  const token = params?.uuid;
  const query = new URLSearchParams(location.search);
  const stated = typeof location.state?.registerCompany === 'string' ? location.state.registerCompany : null;
  const entered = params?.company ?? (query.get('company') || null) ?? stated;
  const ledgerCompany =
    location.pathname === DESTINATIONS.companyRegister.path || (token && ledger?.token === token)
      ? ledger?.company
      : undefined;
  const fallback = companies.find(({ uuid }) => uuid === remembered) ?? companies[0];
  const companyUuid = entered ?? ledgerCompany ?? (!token && fallback ? fallback.uuid : null);
  return { companyUuid, token, entered };
}

export function CompanyContextProvider({ children }: { children: ReactNode }) {
  const { owner, boundary } = useSubmissionOwner();
  const directory = useOwnershipCompanies();
  const location = useLocation();
  const navigate = useNavigate();
  const ledger = useLedgerNavigation();
  const dirtyForms = useRef(new WeakSet<HTMLFormElement>());
  const requested = useRef(false);
  const [blockedAt, setBlockedAt] = useState<{
    owner: typeof owner;
    location: string;
  } | null>(null);
  const { companyUuid, token, entered } = companyScopeAt(
    location,
    ledger.state,
    directory.companies,
    lastCompany(owner),
  );
  const company = directory.companies.find(({ uuid }) => uuid === companyUuid);
  const held =
    (location.pathname === DESTINATIONS.companyRegister.path ||
      !!matchPath(DESTINATIONS.companyRegisterAward.path, location.pathname) ||
      (!!token && ledger.state?.token === token && ledger.state.company === companyUuid)) &&
    !!ledger.state?.held;
  const allowed = (uuid: string | null) =>
    !!owner && boundary.get() === owner && !held && (!uuid || directory.companies.some((row) => row.uuid === uuid));
  const isDirty = useCallback(
    () =>
      !!document.querySelector('main [data-unsaved="true"]') ||
      [...document.querySelectorAll<HTMLFormElement>('main form')].some((form) => dirtyForms.current.has(form)),
    [],
  );
  const blocker = useBlocker(
    useCallback<BlockerFunction>(
      ({ currentLocation, nextLocation, historyAction }) => {
        const internal = requested.current;
        requested.current = false;
        if (!owner || boundary.get() !== owner) return false;
        const nextQuery = new URLSearchParams(nextLocation.search);
        const currentQuery = new URLSearchParams(currentLocation.search);
        nextQuery.delete('company');
        currentQuery.delete('company');
        nextQuery.sort();
        currentQuery.sort();
        const target = companyScopeAt(nextLocation, ledger.state, directory.companies, lastCompany(owner)).companyUuid;
        const changingCompany = target !== companyUuid;
        const hash = nextLocation.hash.slice(1);
        if (
          held &&
          !changingCompany &&
          currentLocation.pathname === DESTINATIONS.companyRegister.path &&
          nextLocation.pathname === currentLocation.pathname &&
          nextQuery.toString() === currentQuery.toString() &&
          (nextLocation.state?.registerToken ?? ledger.state?.token) ===
            (currentLocation.state?.registerToken ?? ledger.state?.token) &&
          (nextLocation.state?.registerCompany ?? companyUuid) ===
            (currentLocation.state?.registerCompany ?? companyUuid) &&
          (ledger.state?.shareholderView
            ? hash === ledger.state.shareholderView
            : documentView(hash) || hash === ledger.state?.task)
        )
          return false;
        const changingPage =
          currentLocation.pathname !== nextLocation.pathname || currentLocation.hash !== nextLocation.hash;
        if (document.querySelector('main form[data-held]')) return true;
        const blocked =
          held ||
          (changingPage && !!document.querySelector('main form[data-unsaved="true"]')) ||
          ((changingCompany ||
            internal ||
            nextLocation.state?.noticeRecord ||
            ((historyAction === 'POP' || nextLocation.state?.workspaceSwitch) && changingPage)) &&
            isDirty());
        if (blocked) setBlockedAt({ owner, location: currentLocation.key });
        return blocked;
      },
      [owner, boundary, companyUuid, directory.companies, held, ledger.state, isDirty],
    ),
  );
  useBeforeUnload(
    useCallback(
      (event) => {
        if (!owner || boundary.get() !== owner || (!held && !isDirty())) return;
        event.preventDefault();
        event.returnValue = '';
      },
      [owner, boundary, held, isDirty],
    ),
  );
  useEffect(() => {
    dirtyForms.current = new WeakSet();
    requested.current = false;
  }, [owner]);
  if (blockedAt && (blockedAt.owner !== owner || blockedAt.location !== location.key)) setBlockedAt(null);
  useEffect(() => {
    if (blocker.state === 'blocked' && (held || !blockedAt)) blocker.reset();
  }, [blocker, blockedAt, held]);
  useEffect(() => {
    const companyPage =
      location.pathname === DESTINATIONS.company.path || location.pathname.startsWith(`${DESTINATIONS.company.path}/`);
    if (
      (!companyPage &&
        ![
          DESTINATIONS.home.path,
          DESTINATIONS.memberRecords.path,
          DESTINATIONS.settings.path,
          DESTINATIONS.certificates.path,
        ].some((path) => path === location.pathname)) ||
      token ||
      entered !== null ||
      directory.isLoading ||
      directory.isRefreshing ||
      directory.hasError ||
      !companyUuid
    )
      return;
    const next = new URLSearchParams(location.search);
    next.set('company', companyUuid);
    navigate({ search: next.toString(), hash: location.hash }, { replace: true, state: location.state });
  }, [directory, entered, location, navigate, token, companyUuid]);
  const companyId = company?.uuid;
  useEffect(() => {
    if (owner && companyId) rememberCompany(owner, companyId);
  }, [owner, companyId]);
  useEffect(() => {
    const changed = (event: Event) => {
      const control = event.target;
      if (!(control instanceof HTMLElement)) return;
      const form = control.closest('main form:not([data-unsaved])');
      if (form instanceof HTMLFormElement) dirtyForms.current.add(form);
    };
    document.addEventListener('input', changed, true);
    document.addEventListener('change', changed, true);
    return () => {
      document.removeEventListener('input', changed, true);
      document.removeEventListener('change', changed, true);
    };
  }, []);
  const companyPath = (path: string) => {
    const [beforeHash, hash] = path.split('#');
    const [pathname, search] = beforeHash!.split('?');
    const next = new URLSearchParams(search);
    if (companyUuid && !next.has('company')) next.set('company', companyUuid);
    const value = next.toString();
    return `${pathname}${value ? `?${value}` : ''}${hash ? `#${hash}` : ''}`;
  };
  const request = (uuid: string | null, path: string) => {
    if (!allowed(uuid)) return false;
    requested.current = true;
    void navigate(path);
    return true;
  };
  const selectCompany = (uuid: string) =>
    request(uuid, `${DESTINATIONS.home.path}?${new URLSearchParams({ company: uuid })}`);
  return (
    <CompanyContext.Provider
      value={{
        directory,
        companyUuid,
        company,
        selectCompany,
        companyPath,
        openDashboard: () =>
          request(company?.uuid ?? null, company ? companyPath(DESTINATIONS.home.path) : DESTINATIONS.home.path),
      }}
    >
      {children}
      <Confirmation
        isOpen={
          blocker.state === 'blocked' && !held && blockedAt?.owner === owner && blockedAt.location === location.key
        }
        title="Leave this page?"
        confirmLabel="Leave"
        confirmDisabled={held || blockedAt?.owner !== owner || blockedAt?.location !== location.key}
        onClose={() => {
          if (blocker.state === 'blocked') blocker.reset();
          setBlockedAt(null);
        }}
        onConfirm={() => {
          if (
            blocker.state === 'blocked' &&
            !held &&
            blockedAt &&
            boundary.get() === blockedAt.owner &&
            location.key === blockedAt.location
          ) {
            dirtyForms.current = new WeakSet();
            blocker.proceed();
          }
        }}
      >
        You have unsaved changes on this page.
      </Confirmation>
    </CompanyContext.Provider>
  );
}
