import { ownershipMetrics, type OwnershipView } from '@ledova/shared';

export function OwnershipMetrics({ view, member, phone }: { view: OwnershipView; member: boolean; phone: boolean }) {
  const { figures, notice } = ownershipMetrics(view, member);
  const columns =
    figures.length === 3
      ? 'min-[370px]:grid-cols-3'
      : figures.length === 4
        ? 'grid-cols-2 md:grid-cols-4'
        : 'grid-cols-2';
  return (
    <section
      aria-label={view.summary ? 'Company ownership summary' : 'Your ownership summary'}
      className="border-b border-border-subtle pb-4"
    >
      <dl className={`grid gap-y-4 ${columns}`}>
        {figures.map(([label, value, shortLabel]) => (
          <div
            key={label}
            className={`flex min-w-0 flex-col pr-2 last:pr-0 ${figures.length === 3 ? 'min-[370px]:not-first:border-l min-[370px]:not-first:pl-3' : 'even:border-l even:pl-3 md:not-first:border-l md:not-first:pl-4'} border-border-subtle`}
          >
            <dt className="flex-1 text-[13px] text-text-muted lg:text-sm">
              {phone && shortLabel ? (
                <>
                  <span aria-hidden="true">{shortLabel}</span>
                  <span className="sr-only">{label}</span>
                </>
              ) : (
                label
              )}
            </dt>
            <dd className="mt-1 break-words text-2xl font-medium tabular-nums text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
      {notice && (
        <p role="status" className="mt-4 text-sm text-text-muted">
          {notice}
        </p>
      )}
    </section>
  );
}
