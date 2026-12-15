import { useId, useState, type ReactNode } from 'react';
import { Link, matchPath, useLocation, type Location } from 'react-router-dom';
import {
  HouseIcon,
  GearIcon,
  BookOpenIcon,
  FilesIcon,
  UsersThreeIcon,
  CaretDownIcon,
  CaretRightIcon,
} from '@phosphor-icons/react';
import { DESTINATIONS, workspaceViews, type DestinationKey } from '@ledova/shared';
import { ICON_MD } from './iconSizes';
import { useUserProfile } from '@hooks/useUserProfile';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { SignOutButton } from './SignOutButton';
import { ThemeToggle } from './ThemeToggle';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { certificatesLocation, COMPANY_DASHBOARD_PATH } from '@utils/paths';
import {
  destinationAt,
  pageTitle,
  placesAt,
  SETTINGS_VIEWS,
  LEDGER_TASKS,
  documentView,
  ledgerTask,
  settingsView,
  type LedgerTask,
} from '@utils/destinations';
import { useLedgerNavigation, type LedgerNavigationState } from './LedgerNavigation';

type Icon = React.ComponentType<{ size?: number; weight?: 'regular' | 'fill' }>;

interface NavItem {
  destination: DestinationKey;
  icon: Icon;
  view?: string;
}

interface NavSection {
  id: string;
  items: NavItem[];
}

const COMPANY: NavItem[] = [
  { destination: 'home', icon: HouseIcon },
  { destination: 'companyRegister', icon: BookOpenIcon },
  { destination: 'companyRegister', view: 'shareholders', icon: UsersThreeIcon },
  { destination: 'certificates', icon: FilesIcon },
];

const PERSONAL: NavItem[] = [
  { destination: 'home', icon: HouseIcon },
  { destination: 'certificates', icon: FilesIcon },
];

const YOURS: NavItem[] = [{ destination: 'settings', icon: GearIcon }];

const ITEM_CLASS = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors';
const IDLE_CLASS = 'text-text-secondary hover:bg-surface-tertiary hover:text-text-primary';
const CURRENT_CLASS = 'bg-brand-mid/10 text-brand-light dark:bg-brand-tint';
const LEDGER_TASK_PARENTS: Partial<Record<DestinationKey, LedgerTask>> = {
  companyRegisterTransfer: 'transfer',
  companyRegisterParticulars: 'corrections',
};

function itemPath(item: NavItem) {
  const path = DESTINATIONS[item.destination].path;
  return `${path}${item.view ? `#${item.view}` : ''}`;
}

function ledgerContext(
  location: Location,
  state: LedgerNavigationState | null,
  companyUuid: string | null | undefined,
) {
  const path = DESTINATIONS.companyRegister.path;
  const destination = destinationAt(location.pathname);
  const classPath =
    destination &&
    (destination === 'companyClass' ||
      destination === 'companyRegisterImport' ||
      destination === 'companyRegisterAward' ||
      LEDGER_TASK_PARENTS[destination])
      ? DESTINATIONS[destination].path
      : undefined;
  const classParams = classPath ? matchPath(classPath, location.pathname)?.params : undefined;
  const company =
    (location.pathname === path ? state?.company : classParams?.company) ??
    (typeof location.state?.registerCompany === 'string'
      ? location.state.registerCompany
      : (new URLSearchParams(location.search).get('company') ?? companyUuid ?? undefined));
  const token =
    location.pathname === path
      ? state?.token
      : location.pathname === DESTINATIONS.certificates.path
        ? (new URLSearchParams(location.search).get('class') ?? location.state?.registerToken)
        : classParams?.uuid;
  return company || token ? { registerCompany: company, registerToken: token } : undefined;
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  const context = useCompanyContext();
  const title = pageTitle(item.destination, item.view);
  return (
    <Link
      to={context?.companyPath(itemPath(item)) ?? itemPath(item)}
      onClick={(event) => {
        if (item.destination === 'home' && !item.view && context) {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (context.openDashboard()) onNavigate?.();
        } else onNavigate?.();
      }}
      aria-current={active ? 'page' : undefined}
      className={`${ITEM_CLASS} ${active ? CURRENT_CLASS : IDLE_CLASS}`}
    >
      <Icon size={ICON_MD} weight={active ? 'fill' : 'regular'} />
      <span>{title}</span>
    </Link>
  );
}

interface GroupItem {
  key: string;
  label: string;
  to: string;
  title?: string;
  current: boolean;
  blocked?: boolean;
}

function GroupLink({
  to,
  state,
  title,
  current,
  blocked = false,
  onNavigate,
  children,
}: Omit<GroupItem, 'key' | 'label'> & {
  state?: unknown;
  onNavigate?: () => void;
  children: ReactNode;
}) {
  const context = useCompanyContext();
  return (
    <Link
      to={context?.companyPath(to) ?? to}
      state={state}
      title={title}
      onClick={(event) => {
        if (blocked) event.preventDefault();
        else onNavigate?.();
      }}
      onAuxClick={(event) => {
        if (blocked) event.preventDefault();
      }}
      aria-current={current ? 'page' : undefined}
      aria-disabled={blocked || undefined}
      className={`${ITEM_CLASS} ${current ? CURRENT_CLASS : IDLE_CLASS} ${blocked ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      {children}
    </Link>
  );
}

function NavGroup({
  icon: Icon,
  label,
  state,
  active,
  items,
  onNavigate,
}: {
  icon: Icon;
  label: string;
  state?: unknown;
  active: boolean;
  items: GroupItem[];
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const place = `${location.pathname}${location.hash}`;
  const [shownPlace, setShownPlace] = useState(place);
  const [expanded, setExpanded] = useState(active);
  const id = useId();
  const Caret = expanded ? CaretDownIcon : CaretRightIcon;

  if (shownPlace !== place) {
    setShownPlace(place);
    if (active) setExpanded(true);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls={id}
        className={`${ITEM_CLASS} ${IDLE_CLASS}`}
      >
        <Icon size={ICON_MD} weight={active ? 'fill' : 'regular'} />
        <span className="min-w-0 flex-1 text-left">{label}</span>
        <Caret size={16} aria-hidden="true" />
      </button>
      <div id={id} hidden={!expanded} className="ml-5 mt-1 space-y-1 border-l border-border-subtle pl-3">
        {items.map(({ key, label, ...item }) => (
          <GroupLink key={key} {...item} state={state} onNavigate={onNavigate}>
            {label}
          </GroupLink>
        ))}
      </div>
    </div>
  );
}

function LedgerGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const companyContext = useCompanyContext();
  const location = useLocation();
  const { state } = useLedgerNavigation();
  const path = DESTINATIONS.companyRegister.path;
  const hashTask = location.pathname === path ? location.hash.slice(1) : '';
  const routedTask = ledgerTask(hashTask);
  const destination = destinationAt(location.pathname);
  const task =
    active && location.pathname === path
      ? state?.blocked && state.task
        ? state.task
        : (routedTask ?? state?.task)
      : destination && LEDGER_TASK_PARENTS[destination];
  const selectedTask = hashTask === 'activity' || !!task;
  const blocked = location.pathname === path && (!state || state.blocked);
  const blocks = (task?: string) => blocked && !(task && state?.task === task && !routedTask);
  const classPath =
    destination &&
    (destination === 'companyClass' ||
      destination === 'companyRegisterImport' ||
      destination === 'companyRegisterAward' ||
      LEDGER_TASK_PARENTS[destination])
      ? DESTINATIONS[destination].path
      : undefined;
  const classParams = classPath ? matchPath(classPath, location.pathname)?.params : undefined;
  const context =
    location.pathname === path
      ? { registerCompany: state?.company ?? companyContext?.companyUuid, registerToken: state?.token }
      : classParams
        ? { registerCompany: classParams.company, registerToken: classParams.uuid }
        : companyContext?.companyUuid
          ? { registerCompany: companyContext.companyUuid }
          : undefined;

  return (
    <NavGroup
      icon={BookOpenIcon}
      label={pageTitle('companyRegister')}
      state={context}
      active={active}
      onNavigate={onNavigate}
      items={[
        {
          key: 'classes',
          label: 'Share classes',
          to: path,
          current: active && !selectedTask,
          blocked: blocks(),
        },
        {
          key: 'activity',
          label: pageTitle('companyRegister', 'activity'),
          to: `${path}#activity`,
          current: selectedTask && !state?.held,
          blocked: !!state?.held,
        },
        ...(state?.held && state.task
          ? [
              {
                key: state.task,
                label: LEDGER_TASKS[state.task],
                to: `${path}#${state.task}`,
                current: task === state.task,
                blocked: blocks(state.task),
              },
            ]
          : []),
      ]}
    />
  );
}

function ShareholdersGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const companyContext = useCompanyContext();
  const location = useLocation();
  const { state } = useLedgerNavigation();
  const path = DESTINATIONS.companyRegister.path;
  const routedView =
    location.pathname === path
      ? location.hash.slice(1)
      : destinationAt(location.pathname) === 'companyRegisterAward'
        ? 'awards'
        : '';
  const selected = state?.blocked && state.shareholderView ? state.shareholderView : routedView;
  const selectedChild = selected === 'awards';
  const blocked = location.pathname === path && (!state || state.blocked);
  const blocks = (view: string) => blocked && view !== (state?.shareholderView ?? selected);
  const context = ledgerContext(location, state, companyContext?.companyUuid);

  return (
    <NavGroup
      icon={UsersThreeIcon}
      label={pageTitle('companyRegister', 'shareholders')}
      state={state?.held ? context : { registerCompany: context?.registerCompany }}
      active={active}
      onNavigate={onNavigate}
      items={[
        {
          key: 'shareholders',
          label: 'All shareholders',
          to: `${path}#shareholders`,
          current: active && !selectedChild,
          blocked: blocks('shareholders'),
        },
        {
          key: 'awards',
          label: 'Employee awards',
          title: pageTitle('companyRegister', 'awards'),
          to: `${path}#awards`,
          current: selectedChild,
          blocked: blocks('awards'),
        },
      ]}
    />
  );
}

function DocumentsGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const companyContext = useCompanyContext();
  const location = useLocation();
  const { state } = useLedgerNavigation();
  const path = DESTINATIONS.companyRegister.path;
  const selected =
    location.pathname === DESTINATIONS.certificates.path
      ? 'certificates'
      : location.pathname === path
        ? documentView(location.hash.slice(1))
        : undefined;
  const context = ledgerContext(location, state, companyContext?.companyUuid);
  const certificateTarget = certificatesLocation({ search: '', state: context });
  const certificatePath = `${certificateTarget.pathname}${certificateTarget.search}`;
  const certificatesBlocked = location.pathname === path && !!state?.held;
  const items: GroupItem[] = [
    {
      key: 'certificates',
      label: 'Certificates',
      to: certificatePath,
      current: selected === 'certificates',
      blocked: certificatesBlocked,
    },
  ];
  const [first, pack] = workspaceViews(companyContext?.company).Reports;
  if (first)
    items.push({
      key: 'reports',
      label: 'Reports',
      to: selected === 'company-pack' && pack ? pack.to : first.to,
      current: !!selected && selected !== 'certificates',
      blocked: certificatesBlocked && !!state?.shareholderView,
    });
  if (items.length === 1)
    return (
      <GroupLink
        to={certificatePath}
        state={context}
        current={active}
        blocked={certificatesBlocked}
        onNavigate={onNavigate}
      >
        <FilesIcon size={ICON_MD} weight={active ? 'fill' : 'regular'} />
        <span>Documents</span>
      </GroupLink>
    );

  return (
    <NavGroup
      icon={FilesIcon}
      label="Documents"
      state={context}
      active={active}
      onNavigate={onNavigate}
      items={items}
    />
  );
}

function SettingsGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const context = useCompanyContext();
  const location = useLocation();
  const { state } = useLedgerNavigation();
  const selected = settingsView(location.pathname, location.hash);
  const ledger = location.pathname === DESTINATIONS.companyRegister.path;
  const access = workspaceViews(context?.company).Access[0];
  const [profile, , data] = SETTINGS_VIEWS;
  const items: GroupItem[] = [{ ...profile, current: selected === 'profile' || selected === 'account' }];
  if (access)
    items.push({
      key: 'access',
      label: 'Access',
      to: access.to,
      current: selected === 'access',
      blocked: ledger && !!state?.held && selected !== 'access',
    });
  items.push({ ...data, current: selected === 'data' });
  return <NavGroup icon={GearIcon} label="Settings" active={active} onNavigate={onNavigate} items={items} />;
}

interface SidebarProps {
  onNavigate?: () => void;
  withNotifications?: boolean;
}

export function Sidebar({ onNavigate, withNotifications = false }: SidebarProps = {}) {
  const location = useLocation();
  const context = useCompanyContext();
  const companyTasks = !!(context?.company?.canReadRegister || context?.company?.canManage);
  const companyItems = context?.company?.canReadRegister
    ? COMPANY
    : [
        ...COMPANY.filter((item) => item.destination === 'home'),
        ...(context?.company?.memberUuids.length ? [PERSONAL[1]!] : []),
      ];
  const { userProfile } = useUserProfile();
  const person = userProfile?.fullName?.trim() || userProfile?.email;

  const groups: NavSection[] = [
    ...(companyTasks ? [{ id: 'company', items: companyItems }] : []),
    ...(!companyTasks ? [{ id: 'shares', items: PERSONAL }] : []),
    { id: 'yours', items: YOURS },
  ];
  const allItems = groups.flatMap((group) => group.items);
  const placePath = location.pathname === COMPANY_DASHBOARD_PATH ? DESTINATIONS.home.path : location.pathname;
  const activeItem = placesAt(placePath, location.hash)
    .map(
      (place) =>
        allItems.find((item) => item.destination === place.destination && item.view === place.view) ??
        (place.destination === 'companyRegister' && place.view === 'member-access'
          ? allItems.find((item) => item.destination === 'settings')
          : undefined) ??
        (place.destination === 'companyRegister' && place.view === 'awards'
          ? allItems.find((item) => item.destination === 'companyRegister' && item.view === 'shareholders')
          : undefined) ??
        ((place.destination === 'companyRegister' && documentView(place.view)) ||
        (place.destination === 'home' && place.view === 'documents')
          ? allItems.find((item) => item.destination === 'certificates')
          : undefined) ??
        allItems.find((item) => item.destination === place.destination && !item.view),
    )
    .find(Boolean);
  const activePath = activeItem && itemPath(activeItem);

  return (
    <aside className="flex h-full w-52 flex-col border-r border-border-subtle bg-surface-base">
      <div className="flex h-16 flex-shrink-0 items-center justify-between pl-5 pr-3">
        <Logo />
        {withNotifications && <NotificationBell align="start" />}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <nav aria-label="Main" className="space-y-6">
          {groups.map((group) => (
            <div key={group.id} className="space-y-1">
              {group.items.map((item) =>
                item.destination === 'companyRegister' && !item.view ? (
                  <LedgerGroup key={itemPath(item)} active={itemPath(item) === activePath} onNavigate={onNavigate} />
                ) : item.destination === 'companyRegister' && item.view === 'shareholders' ? (
                  <ShareholdersGroup
                    key={itemPath(item)}
                    active={itemPath(item) === activePath}
                    onNavigate={onNavigate}
                  />
                ) : item.destination === 'certificates' ? (
                  <DocumentsGroup key={itemPath(item)} active={itemPath(item) === activePath} onNavigate={onNavigate} />
                ) : item.destination === 'settings' ? (
                  <SettingsGroup key={itemPath(item)} active={itemPath(item) === activePath} onNavigate={onNavigate} />
                ) : (
                  <NavLink
                    key={itemPath(item)}
                    item={item}
                    active={itemPath(item) === activePath}
                    onNavigate={onNavigate}
                  />
                ),
              )}
            </div>
          ))}
        </nav>
      </div>

      <div className="shrink-0 border-t border-border-subtle p-3">
        <div className="min-w-0 space-y-1 px-3 py-1">
          {person && (
            <p className="truncate text-xs font-medium text-text-primary" title={person}>
              {person}
            </p>
          )}
          {context?.company && (
            <p className="truncate text-xs text-text-muted" title={context.company.name}>
              {context.company.name}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <SignOutButton variant="sidebar" />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}
