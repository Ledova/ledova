import { useLayoutEffect, useRef } from 'react';

export function useOwnershipFocus(companyUuid: string, selected: string, phone: boolean, showDetails: boolean) {
  const trail = useRef<HTMLElement>(null);
  const details = useRef<HTMLHeadingElement>(null);
  const previous = useRef({ companyUuid, selected: '', phone });
  useLayoutEffect(() => {
    if (selected && !showDetails) return;
    const returned = previous.current;
    previous.current = { companyUuid, selected, phone };
    if (selected) {
      if (returned.companyUuid === companyUuid && returned.selected === selected && returned.phone === phone) return;
      details.current?.focus({ preventScroll: true });
      (phone ? document.getElementById('main') : trail.current)?.scrollIntoView?.();
    } else if (returned.companyUuid === companyUuid && returned.selected) {
      const rows = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-class-uuid]'));
      const target =
        rows.find((row) => row.dataset.classUuid === returned.selected) ??
        document.querySelector<HTMLInputElement>('input[type="search"][aria-label="Search share classes"]') ??
        document.querySelector<HTMLInputElement>('label + div input[type="search"]') ??
        rows[0];
      target?.focus();
    }
  }, [companyUuid, selected, phone, showDetails]);
  return { trail, details };
}
