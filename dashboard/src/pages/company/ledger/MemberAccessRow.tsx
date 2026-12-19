import { MEMBER_INVITATION_STATUS_LABELS as INVITATION_LABELS, formatDateTime, formatShortDate } from '@ledova/shared';
import type { MemberAssociation, MemberInvitation } from '@ledova/shared';
import type { ReactNode } from 'react';

export function MemberAccessHeader({ dateLabel }: { dateLabel: string }) {
  return (
    <div
      aria-hidden="true"
      className="hidden grid-cols-[minmax(0,1fr)_10rem_12rem] gap-6 text-xs font-medium text-text-muted md:grid xl:grid-cols-[minmax(0,1fr)_10rem_12rem_10rem]"
    >
      <span>Person</span>
      <span>{dateLabel}</span>
      <span>Status</span>
      <span className="sr-only">Action</span>
    </div>
  );
}

export function MemberAccessRow({ children }: { children: ReactNode }) {
  return (
    <li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3 text-sm md:grid-cols-[minmax(0,1fr)_10rem_12rem] md:gap-6 md:py-4 xl:grid-cols-[minmax(0,1fr)_10rem_12rem_10rem]">
      {children}
    </li>
  );
}

export function MemberAccessCells({ name, record }: { name: string; record: MemberAssociation | MemberInvitation }) {
  const invitation = 'status' in record;
  const email = invitation ? record.intendedEmail : record.acceptedEmail;
  const deadline =
    invitation && (record.status === 'pending' || record.status === 'expired') ? (
      <>
        {record.status === 'pending' ? 'Accept before' : 'Deadline'}{' '}
        <span className="whitespace-nowrap">{formatDateTime(record.acceptanceDeadline)}</span>
      </>
    ) : null;
  return (
    <>
      <span className="min-w-0 break-words font-medium">
        {name}
        <span className="hidden font-normal text-text-muted md:block">{email}</span>
      </span>
      <span className="hidden tabular-nums text-text-muted md:block">
        <span className="sr-only">{invitation ? 'Invited: ' : 'Linked: '}</span>
        {formatShortDate(record.createdAt)}
      </span>
      <span className="col-start-2 row-start-1 min-w-0 break-words text-text-muted md:col-auto md:row-auto">
        {invitation ? INVITATION_LABELS[record.status] : record.current ? 'Current access' : 'Revoked access'}
        {deadline && <span className="hidden md:block">{deadline}</span>}
      </span>
      <span className="col-span-2 break-words text-xs text-text-muted md:hidden">
        {email} · {invitation ? 'invited' : 'linked'} {formatShortDate(record.createdAt)}
        {deadline && <span className="block">{deadline}</span>}
      </span>
    </>
  );
}
