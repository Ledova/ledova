import type { OrderSubmissionOwner } from '@ledova/shared';

export type OwnerProps = { owner: OrderSubmissionOwner; currentOwner: () => OrderSubmissionOwner | null };
