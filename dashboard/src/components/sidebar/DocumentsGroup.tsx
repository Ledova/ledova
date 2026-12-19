import { useLocation } from 'react-router-dom';
import { FilesIcon } from '@phosphor-icons/react';
import { DESTINATIONS, workspaceViews } from '@ledova/shared';
import { ICON_MD } from '@components/iconSizes';
import { certificatesLocation } from '@utils/paths';
import { documentView } from '@utils/destinations';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useLedgerNavigation } from '@components/LedgerNavigation';
import { GroupLink } from './GroupLink';
import { NavGroup } from './NavGroup';
import { ledgerContext, type GroupItem } from './navigation';

export function DocumentsGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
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
