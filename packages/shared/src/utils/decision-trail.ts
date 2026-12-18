import type { RegisterDecisionKind, RegisterProposal } from '../types';
import { formatDateTime } from './date';

export function decisionTrailRows(proposal: RegisterProposal, labels: Record<RegisterDecisionKind, string>) {
  return [
    ...[...proposal.decisions]
      .sort((left, right) => Date.parse(left.decidedAt) - Date.parse(right.decidedAt))
      .map((item) => ({
        key: item.uuid,
        label: labels[item.kind],
        text: `${item.decidedByName || 'Not provided'} · ${formatDateTime(item.decidedAt)}${item.reason ? ` · ${item.reason}` : ''}`,
      })),
    ...(proposal.decisions.length === 0 && proposal.reviewedAt
      ? [{ key: 'decided', label: 'Decided on', text: formatDateTime(proposal.reviewedAt) }]
      : []),
    ...(proposal.status === 'rejected' && proposal.rejectionReason
      ? [{ key: 'rejection', label: 'Rejection reason', text: proposal.rejectionReason }]
      : []),
  ];
}
