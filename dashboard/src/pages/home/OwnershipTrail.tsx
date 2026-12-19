import type { RefObject } from 'react';
import type { OwnershipClass } from '@ledova/shared';

export function OwnershipTrail({
  trail,
  selectedClass,
  select,
}: {
  trail: RefObject<HTMLElement | null>;
  selectedClass: OwnershipClass | undefined;
  select: (uuid: string | null) => void;
}) {
  return (
    <nav
      ref={trail}
      aria-label="Ownership trail"
      className="scroll-mt-4 flex min-w-0 flex-wrap items-center gap-3 text-sm"
    >
      <button
        type="button"
        onClick={() => select(null)}
        className="max-w-full break-words py-3 text-text-muted hover:text-text-primary"
      >
        Back to overview
      </button>
      {selectedClass && (
        <span className="flex min-w-0 max-w-full items-center gap-3 font-medium">
          <span aria-hidden className="shrink-0 text-text-muted">
            /
          </span>
          <span className="min-w-0 break-words">{selectedClass.symbol}</span>
        </span>
      )}
    </nav>
  );
}
