import { useEffect, useRef, type RefObject } from 'react';

export function useReturnFocus(editing: boolean, ready: boolean, target: RefObject<HTMLElement | null>) {
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing) wasEditing.current = true;
    else if (wasEditing.current && ready && target.current) {
      wasEditing.current = false;
      target.current.focus();
    }
  }, [editing, ready, target]);
}
