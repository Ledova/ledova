import type { RegisterAward } from '../types';
import { formatShortDate } from './date';
import { REGISTER_AWARD_COPY as COPY } from '../constants/business/register-awards';
import { formatShareCount, shareCount } from './formatting';
import { hasValidRegisterAwardTotals, type RegisterAwardTotals } from './register-award-validation';

export {
  hasValidOwnMemberAward,
  hasValidRegisterAwardEnd,
  hasValidRegisterAwardTotals,
  hasValidRegisterAwardVestingReversal,
  isRecordedRegisterAward,
  isRecordedRegisterAwardEnd,
  isRecordedRegisterAwardVesting,
  isRecordedRegisterAwardVestingReversal,
  remainingRegisterAwardVesting,
  type RegisterAwardTotals,
} from './register-award-validation';

export function awardSummary(award: Pick<RegisterAward, 'shares' | 'vestedShares' | 'issuedShares' | 'termsOn'>) {
  return {
    figure: `${formatShareCount(award.shares)} promised`,
    facts: `${formatShortDate(award.termsOn)} · ${formatShareCount(award.vestedShares)} vested · ${formatShareCount(award.issuedShares)} issued`,
  };
}

export function awardStatus(award: RegisterAwardTotals) {
  if (!hasValidRegisterAwardTotals(award)) return null;
  const total = BigInt(award.shares);
  const parts = [
    ['unvested', 'Unvested', award.unvestedRemainingShares],
    ['available', 'Vested, awaiting issue', award.availableShares],
    ['issued', 'Issued from award', award.issuedShares],
    ['ended', COPY.ENDED_UNVESTED, award.endedUnvestedShares],
    ['ended', COPY.ENDED_VESTED, award.endedVestedShares],
  ] as const;
  const promise = `${shareCount(award.shares)} promised`;
  return {
    promise,
    description: `Award status: ${parts.map(([, label, quantity]) => `${formatShareCount(quantity)} ${label.toLowerCase()}`).join(', ')}. ${promise}.`,
    parts: parts
      .filter(([, , quantity]) => quantity !== '0')
      .map(([tone, label, quantity]) => ({
        tone,
        label,
        count: shareCount(quantity),
        percent: Number((BigInt(quantity) * 10000n) / total) / 100,
      })),
  };
}
