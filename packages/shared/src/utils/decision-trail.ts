import type { RegisterDecisionKind, RegisterProposal } from '../types';
import { formatDateTime } from './date';

export function decisionTrailRows(proposal: RegisterProposal, labels: Record<RegisterDecisionKind, string>) {
  const decisions = 'decisions' in proposal ? proposal.decisions : [];
  return [
    ...[...decisions]
      .sort((left, right) => Date.parse(left.decidedAt) - Date.parse(right.decidedAt))
      .map((item) => ({
        key: item.uuid,
        label: labels[item.kind],
        text: `${item.decidedByName || 'Not provided'} · ${formatDateTime(item.decidedAt)}${item.reason ? ` · ${item.reason}` : ''}`,
      })),
    ...(decisions.length === 0 && proposal.reviewedAt
      ? [{ key: 'decided', label: 'Decided on', text: formatDateTime(proposal.reviewedAt) }]
      : []),
    ...(proposal.status === 'rejected' && proposal.rejectionReason
      ? [{ key: 'rejection', label: 'Rejection reason', text: proposal.rejectionReason }]
      : []),
  ];
}
