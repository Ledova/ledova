import { useRef } from 'react';

export function useNewDocument() {
  const pending = useRef<string | null>(null);
  const create = () => {
    const id = crypto.randomUUID();
    pending.current = id;
    return { id, file: null };
  };
  const focus = (row: HTMLFieldSetElement | null, id: string) => {
    if (row && pending.current === id) {
      pending.current = null;
      row.querySelector<HTMLElement>('select, input')?.focus();
    }
  };
  return { create, focus };
}
