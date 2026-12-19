import { workspaceGroup, workspaceViews } from '@ledova/shared';
import type { ComponentType } from 'react';
import { BookOpenIcon, FilesIcon, GearIcon, HouseIcon, UsersThreeIcon, type IconProps } from 'phosphor-react-native';

export type Section = 'Dashboard' | 'Ledger' | 'Shareholders' | 'Documents' | 'Settings';

export type MenuRoute =
  | 'Dashboard'
  | 'Ledger'
  | 'Activity'
  | 'Shareholders'
  | 'EmployeeScheme'
  | 'MemberAccess'
  | 'Certificates'
  | 'InspectionCopies'
  | 'CompanyPack'
  | 'Settings'
  | 'Account'
  | 'DataPrivacy'
  | 'Team';

type MenuChild = {
  route: MenuRoute;
  label: string;
  hint?: string;
  overview?: boolean;
};

export type MenuItem = { name: Section; label: string; icon: ComponentType<IconProps> } & (
  { route: MenuRoute; items?: never } | { route?: never; items: MenuChild[] }
);

export const sections = (canReadRegister: boolean): MenuItem[] => [
  { name: 'Dashboard', label: 'Dashboard', icon: HouseIcon, route: 'Dashboard' },
  ...(canReadRegister
    ? [
        {
          name: 'Ledger' as const,
          label: 'Ledger',
          icon: BookOpenIcon,
          items: [
            { route: 'Ledger' as const, label: 'Share classes', overview: true },
            { route: 'Activity' as const, label: 'Activity' },
          ],
        },
        {
          name: 'Shareholders' as const,
          label: 'Shareholders',
          icon: UsersThreeIcon,
          items: [
            { route: 'Shareholders' as const, label: 'All shareholders', overview: true },
            { route: 'EmployeeScheme' as const, label: 'Employee awards', hint: 'Employee share scheme' },
          ],
        },
      ]
    : []),
  canReadRegister
    ? {
        name: 'Documents',
        label: 'Documents',
        icon: FilesIcon,
        items: [
          { route: 'Certificates', label: 'Certificates' },
          { route: 'InspectionCopies', label: 'Reports' },
        ],
      }
    : { name: 'Documents', label: 'Documents', icon: FilesIcon, route: 'Certificates' },
];

export const yours = (access: 'Team' | 'MemberAccess' | undefined): MenuItem[] => [
  {
    name: 'Settings',
    label: 'Settings',
    icon: GearIcon,
    items: [
      { route: 'Settings', label: 'Profile' },
      ...(access ? [{ route: access, label: 'Access' }] : []),
      { route: 'DataPrivacy', label: 'Data and privacy' },
    ],
  },
];

export function menuAccess(company: Parameters<typeof workspaceViews>[0]) {
  return workspaceViews(company).Access[0]?.route;
}

export function activeMenuRoute(company: Parameters<typeof workspaceGroup>[0], route: string) {
  return workspaceGroup(company, route)?.[1][0]?.route ?? route;
}
