import { generatePath } from 'react-router-dom';
import { DESTINATIONS, type TokenHoldersResponse } from '@ledova/shared';

export function shareholderPath(member: string, company: string) {
  return `${generatePath(DESTINATIONS.companyShareholder.path, { member })}?company=${encodeURIComponent(company)}`;
}

export function classOption({ token }: TokenHoldersResponse) {
  return { value: token.uuid, label: `${token.name} · ${token.symbol}` };
}
