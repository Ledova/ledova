import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { CURRENT_CLASS, IDLE_CLASS, ITEM_CLASS, type GroupItem } from './navigation';

export function GroupLink({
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
