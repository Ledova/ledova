import { useLocation, useNavigate } from 'react-router-dom';
import { DESTINATIONS } from '@ledova/shared';
import { returnsInApp } from '@utils/destinations';
import { useCompanyContext } from './useCompanyContext';

export function useAccountReturn() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const context = useCompanyContext();
  if (state?.fromAccount !== true) return;
  return () => {
    if (returnsInApp()) return void navigate(-1);
    const account = `${DESTINATIONS.settings.path}#account`;
    void navigate(context?.companyPath(account) ?? account, { replace: true });
  };
}
