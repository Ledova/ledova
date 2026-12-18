import { decisionTrailRows, type RegisterDecisionKind, type RegisterProposal } from '@ledova/shared';
import { Row } from '@components/Ledger';

export function DecisionTrail({
  proposal,
  labels,
}: {
  proposal: RegisterProposal;
  labels: Record<RegisterDecisionKind, string>;
}) {
  return (
    <>
      {decisionTrailRows(proposal, labels).map((row) => (
        <Row key={row.key} label={row.label}>
          {row.text}
        </Row>
      ))}
    </>
  );
}
