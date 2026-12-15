import { ownershipMetrics, type OwnershipView } from '@ledova/shared';

export function OwnershipMetrics({ view, member, phone }: { view: OwnershipView; member: boolean; phone: boolean }) {
  const { figures, notice, longValue } = ownershipMetrics(view, member);
  const inline = phone && longValue;
  const thirds = figures.length === 3;
  const columns = inline
    ? ''
    : thirds
      ? 'min-[370px]:grid-cols-3'
      : figures.length === 4
        ? 'min-[320px]:grid-cols-2 md:grid-cols-4'
        : 'min-[320px]:grid-cols-2';
  const metric = inline
    ? ''
    : thirds
      ? 'min-[370px]:flex-col min-[370px]:not-first:border-l min-[370px]:not-first:pl-3 min-[370px]:not-last:pr-2'
      : 'min-[320px]:flex-col min-[320px]:even:border-l min-[320px]:even:pl-3 min-[320px]:not-last:pr-2 md:not-first:border-l md:not-first:pl-4';
  return (
    <section
      aria-label={view.summary ? 'Company ownership summary' : 'Your ownership summary'}
      className="border-b border-border-subtle pb-4"
    >
      <dl className={`grid gap-y-4 ${columns}`}>
        {figures.map(([label, value, shortLabel]) => (
          <div
            key={label}
            className={`flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 border-border-subtle ${metric}`}
          >
            <dt className="text-[13px] text-text-muted lg:text-sm">
              {phone && shortLabel ? (
                <>
                  <span aria-hidden="true">{shortLabel}</span>
                  <span className="sr-only">{label}</span>
                </>
              ) : (
                label
              )}
            </dt>
            <dd
              className={`max-w-full break-words text-[17px] font-medium tabular-nums text-text-primary ${inline ? '' : thirds ? 'min-[370px]:mt-1 min-[370px]:text-2xl' : 'min-[320px]:mt-1 min-[320px]:text-2xl'}`}
            >
              {value}
            </dd>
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
