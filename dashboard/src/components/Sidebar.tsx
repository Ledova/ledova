import { useLocation } from 'react-router-dom';
import { DESTINATIONS } from '@ledova/shared';
import { useUserProfile } from '@hooks/useUserProfile';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { SignOutButton } from './SignOutButton';
import { ThemeToggle } from './ThemeToggle';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { COMPANY_DASHBOARD_PATH } from '@utils/paths';
import { documentView, placesAt } from '@utils/destinations';
import { COMPANY, PERSONAL, YOURS, itemPath, type NavSection } from './sidebar/navigation';
import { NavLink } from './sidebar/NavLink';
import { LedgerGroup } from './sidebar/LedgerGroup';
import { ShareholdersGroup } from './sidebar/ShareholdersGroup';
import { DocumentsGroup } from './sidebar/DocumentsGroup';
import { SettingsGroup } from './sidebar/SettingsGroup';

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
