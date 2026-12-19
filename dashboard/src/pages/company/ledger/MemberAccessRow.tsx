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
