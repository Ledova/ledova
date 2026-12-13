import { useLedgerNavigation } from './LedgerNavigation';
import { Link } from 'react-router-dom';
import { workspaceGroup, type WorkspaceView } from '@ledova/shared';
import { useCompanyContext } from '@hooks/useCompanyContext';

export function WorkspaceLinks({ current }: { current: WorkspaceView }) {
  const context = useCompanyContext();
  const { state } = useLedgerNavigation();
  const group = workspaceGroup(context?.company, current);
  if (!group || group[1].length < 2) return null;
  return (
    <nav aria-label={group[0]} className="flex flex-wrap gap-4 text-sm">
      {group[1].map(({ route, label, to }) =>
        route === current ? (
          <span key={route} aria-current="page" className="border-b-2 border-brand py-3 font-medium text-text-primary">
            {label}
          </span>
        ) : (
          <Link
            state={{
              workspaceSwitch: true,
              ...(group[0] === 'Reports' && { registerCompany: state?.company, registerToken: state?.token }),
            }}
            key={route}
            to={context?.companyPath(to) ?? to}
            className="py-3 text-brand-light hover:underline"
          >
            {label}
          </Link>
        ),
      )}
    </nav>
  );
}
