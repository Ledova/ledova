import { useLayoutEffect, useRef, type DependencyList } from 'react';

export function useLatestRef<T>(value: T, deps: DependencyList = [value]) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  }, deps);
  return ref;
}
