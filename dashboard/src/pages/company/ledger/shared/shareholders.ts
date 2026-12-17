import { generatePath, useNavigate } from 'react-router-dom';
import { DESTINATIONS, type TokenHoldersResponse } from '@ledova/shared';
import { returnsInApp } from '@utils/destinations';

export function shareholderPath(member: string, company: string) {
  return `${generatePath(DESTINATIONS.companyShareholder.path, { member })}?company=${encodeURIComponent(company)}`;
}

export function useShareholderReturn(company: string | undefined, member: unknown) {
  const navigate = useNavigate();
  if (!company || typeof member !== 'string' || !member || member === 'new') return;
  return () => {
    if (returnsInApp()) return void navigate(-1);
    void navigate(shareholderPath(member, company), { replace: true });
  };
}

export function classOption({ token }: TokenHoldersResponse) {
  return { value: token.uuid, label: `${token.name} · ${token.symbol}` };
}
