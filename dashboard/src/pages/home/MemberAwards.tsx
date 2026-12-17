import { useEffect, useRef } from 'react';
import { formatDate, memberAwards, type OwnershipClass, type OwnMemberRecord } from '@ledova/shared';
import { Section, ShowMore } from '@components/Ledger';
import { AwardStatus } from '@components/AwardStatus';

export function MemberAwards({
  record,
  classes,
  token,
  target,
}: {
  record: OwnMemberRecord;
  classes: OwnershipClass[] | undefined;
  token: string | null;
  target?: string;
}) {
  const awards = memberAwards(record, classes, token);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: 'center' });
  }, [target]);
  if (!awards.length) return null;
  return (
    <Section title="Your employee awards">
      <div className="min-w-0 divide-y divide-border-subtle [overflow-wrap:anywhere]">
        {awards.map(({ award, title, show, hide, history }) => (
          <div key={award.uuid} className="space-y-3 py-3">
            <h3 ref={award.uuid === target ? heading : undefined} tabIndex={-1} className="text-sm font-medium">
              {title}
            </h3>
            <AwardStatus award={award} holdingNote />
            <ShowMore defaultOpen={award.uuid === target} show={show} hide={hide}>
              <div className="space-y-2 text-sm text-text-muted">
                {history.map(({ key, date, text }) => (
                  <p key={key}>
                    <span className="font-medium text-text-primary">{formatDate(date)}</span> · {text}
                  </p>
                ))}
                <p>
                  <span className="block font-medium text-text-primary">Terms</span>
                  {award.terms}
                </p>
                <p>
                  <span className="block font-medium text-text-primary">Vesting schedule</span>
                  {award.schedule}
                </p>
                <p>Dates do not vest an award automatically.</p>
              </div>
            </ShowMore>
          </div>
        ))}
      </div>
    </Section>
  );
}
