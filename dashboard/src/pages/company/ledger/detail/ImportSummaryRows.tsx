import { formatShareCount, formatShortDate } from '@ledova/shared';
import { Row, Rows } from '@components/Ledger';

export function ImportSummaryRows({
  className,
  classCode,
  classType,
  asAt,
  total,
  shareholders,
}: {
  className: string;
  classCode: string;
  classType?: string;
  asAt: string;
  total: string;
  shareholders: number;
}) {
  return (
    <Rows>
      <Row label="Class name" inline>
        {className}
      </Row>
      <Row label="Class code" inline>
        {classCode}
      </Row>
      {classType && (
        <Row label="Class type" inline>
          {classType}
        </Row>
      )}
      <Row label="Record date" inline>
        <time dateTime={asAt}>{formatShortDate(asAt)}</time>
      </Row>
      <Row label="Shares held" inline>
        {formatShareCount(total)}
      </Row>
      <Row label="Shareholders" inline>
        {shareholders}
      </Row>
    </Rows>
  );
}
