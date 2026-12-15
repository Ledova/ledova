import { useCallback, useRef } from 'react';
import type { ScrollViewInstance, ViewInstance } from 'react-native';

export function useRecordFocus() {
  const page = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const toTop = useCallback(() => page.current?.scrollTo({ y: 0, animated: false }), []);
  const focusRecord = useCallback((record: ViewInstance) => {
    if (!content.current) return;
    try {
      record.measureLayout(
        content.current,
        (_left, top) => page.current?.scrollTo({ y: top, animated: false }),
        () => undefined,
      );
    } catch {
      return;
    }
  }, []);
  return { page, content, toTop, focusRecord };
}
