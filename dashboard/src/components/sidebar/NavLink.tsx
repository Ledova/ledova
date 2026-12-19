import { Link } from 'react-router-dom';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { ICON_MD } from '@components/iconSizes';
import { pageTitle } from '@utils/destinations';
import { CURRENT_CLASS, IDLE_CLASS, ITEM_CLASS, itemPath, type NavItem } from './navigation';

export function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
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
