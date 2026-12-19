import type { ReactNode } from 'react';
import { AccountPage } from '@components/AccountCheck';

export function PreparationShell({ lede }: { lede: string }) {
  return <AccountPage narrow lede={lede} />;
}

export function PreparationNotice({
  children = 'This share class is not in a register you can read.',
  className = 'text-sm text-text-muted',
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <p className={className}>{children}</p>;
}
