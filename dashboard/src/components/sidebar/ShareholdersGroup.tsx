import { useLocation } from 'react-router-dom';
import { UsersThreeIcon } from '@phosphor-icons/react';
import { DESTINATIONS } from '@ledova/shared';
import { destinationAt, pageTitle } from '@utils/destinations';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useLedgerNavigation } from '@components/LedgerNavigation';
import { NavGroup } from './NavGroup';
import { ledgerContext } from './navigation';

export function ShareholdersGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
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
