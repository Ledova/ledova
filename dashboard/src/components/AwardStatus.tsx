import { awardStatus, REGISTER_AWARD_COPY as COPY, type RegisterAwardTotals } from '@ledova/shared';

const colors = {
  unvested: 'bg-text-muted/35',
  available: 'bg-brand-mid/45',
  issued: 'bg-brand-mid',
  ended: 'bg-text-muted/70',
};

export function AwardStatus({ award, holdingNote = false }: { award: RegisterAwardTotals; holdingNote?: boolean }) {
  const status = awardStatus(award);
  if (!status) return <p role="status">Award quantities are unavailable. Refresh the current record.</p>;
  return (
    <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
      <p className="text-sm text-text-muted">{status.promise}</p>
      <div
        role="img"
        aria-label={status.description}
        className="flex h-3 overflow-hidden rounded-full bg-surface-tertiary"
      >
        {status.parts.map(({ label, tone, percent }) => (
          <span key={label} aria-hidden="true" className={colors[tone]} style={{ width: `${percent}%` }} />
        ))}
      </div>
      <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:gap-3">
        {status.parts.map(({ label, tone, count }) => (
          <div key={label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 sm:block">
            <dt className="flex items-center gap-2 text-text-muted">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-sm ${colors[tone]}`} />
              {label}
            </dt>
            <dd className="min-w-0 font-medium tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
      {holdingNote && award.issuedShares !== '0' && <p className="text-xs text-text-muted">{COPY.ISSUED_NOTE}</p>}
    </div>
  );
}
