import { useLocation } from 'react-router-dom';
import { GearIcon } from '@phosphor-icons/react';
import { DESTINATIONS, workspaceViews } from '@ledova/shared';
import { SETTINGS_VIEWS, settingsView } from '@utils/destinations';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useLedgerNavigation } from '@components/LedgerNavigation';
import { NavGroup } from './NavGroup';
import type { GroupItem } from './navigation';

export function SettingsGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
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
