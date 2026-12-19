import { formatShareCount } from '@ledova/shared';
import { Row, Rows, ShowMore } from '@components/Ledger';

export function ImportSupportingRecords({
  source,
  asicIssuedTotal,
  asicMemberCount,
  registerEvidence,
  asicEvidence,
}: {
  source: string | null;
  asicIssuedTotal: string | null;
  asicMemberCount: number | null;
  registerEvidence: string | null;
  asicEvidence: string | null;
}) {
  return (
    <ShowMore show="Show supporting records" hide="Hide supporting records">
      <Rows>
        {source && (
          <Row label="Source record" inline>
            {source}
          </Row>
        )}
        {asicIssuedTotal !== null && (
          <Row label="ASIC issued shares cross-check" inline>
            {formatShareCount(asicIssuedTotal)}
          </Row>
        )}
        {asicMemberCount !== null && (
          <Row label="Shareholders listed by ASIC" inline>
            {asicMemberCount}
          </Row>
        )}
        {registerEvidence && (
          <Row label="Source copy" inline>
            Retained company-provided register copy
          </Row>
        )}
        {asicEvidence && (
          <Row label="ASIC copy" inline>
            Retained company-provided extract
          </Row>
        )}
      </Rows>
    </ShowMore>
  );
}
