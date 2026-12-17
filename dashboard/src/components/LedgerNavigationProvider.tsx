import { useLocation } from 'react-router-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LedgerNavigation, type LedgerNavigationState } from './LedgerNavigation';

export function LedgerNavigationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LedgerNavigationState | null>(null);
  const location = useLocation();
  const shareholderReturn = useRef<{ key: string; href: string } | null>(null);
  useEffect(() => {
    if (location.key === shareholderReturn.current?.key) return;
    const key = location.state?.shareholderListKey;
    shareholderReturn.current = key ? { key, href: location.pathname + location.search } : null;
  }, [location]);
  return (
    <LedgerNavigation.Provider value={{ state, setState, shareholderReturn }}>{children}</LedgerNavigation.Provider>
  );
}
