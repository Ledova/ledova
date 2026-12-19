import { matchPath, type Location } from 'react-router-dom';
import { HouseIcon, GearIcon, BookOpenIcon, FilesIcon, UsersThreeIcon } from '@phosphor-icons/react';
import { DESTINATIONS, type DestinationKey } from '@ledova/shared';
import { destinationAt, type LedgerTask } from '@utils/destinations';
import type { LedgerNavigationState } from '@components/LedgerNavigation';

export type Icon = React.ComponentType<{ size?: number; weight?: 'regular' | 'fill' }>;

export interface NavItem {
  destination: DestinationKey;
  icon: Icon;
  view?: string;
}

export interface NavSection {
  id: string;
  items: NavItem[];
}

export interface GroupItem {
  key: string;
  label: string;
  to: string;
  title?: string;
  current: boolean;
  blocked?: boolean;
}

export const COMPANY: NavItem[] = [
  { destination: 'home', icon: HouseIcon },
  { destination: 'companyRegister', icon: BookOpenIcon },
  { destination: 'companyRegister', view: 'shareholders', icon: UsersThreeIcon },
  { destination: 'certificates', icon: FilesIcon },
];

export const PERSONAL: NavItem[] = [
  { destination: 'home', icon: HouseIcon },
  { destination: 'certificates', icon: FilesIcon },
];

export const YOURS: NavItem[] = [{ destination: 'settings', icon: GearIcon }];

export const ITEM_CLASS = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors';
export const IDLE_CLASS = 'text-text-secondary hover:bg-surface-tertiary hover:text-text-primary';
export const CURRENT_CLASS = 'bg-brand-mid/10 text-brand-light dark:bg-brand-tint';
export const LEDGER_TASK_PARENTS: Partial<Record<DestinationKey, LedgerTask>> = {
  companyRegisterTransfer: 'transfer',
  companyRegisterParticulars: 'corrections',
};

export function itemPath(item: NavItem) {
  const path = DESTINATIONS[item.destination].path;
  return `${path}${item.view ? `#${item.view}` : ''}`;
}

export function classParamsAt(pathname: string, destination: DestinationKey | undefined) {
  if (
    destination &&
    (destination === 'companyClass' ||
      destination === 'companyRegisterImport' ||
      destination === 'companyRegisterAward' ||
      LEDGER_TASK_PARENTS[destination])
  )
    return matchPath(DESTINATIONS[destination].path, pathname)?.params;
}

export function ledgerContext(
  location: Location,
  state: LedgerNavigationState | null,
  companyUuid: string | null | undefined,
) {
  const path = DESTINATIONS.companyRegister.path;
  const destination = destinationAt(location.pathname);
  const classParams = classParamsAt(location.pathname, destination);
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
