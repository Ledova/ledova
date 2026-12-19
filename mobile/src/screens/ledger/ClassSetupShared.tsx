import { DESTINATIONS, type RegisterTransferMember } from '@ledova/shared';
import { Action, FormActions } from '../../components/Ledger';

export const TITLE = DESTINATIONS.companyRegisterSetup.title;
export const NO_MEMBERS: RegisterTransferMember[] = [];

type Opener = 'Ledger' | 'IssueShares' | 'TransferShares' | 'Corrections';

export type Flow = {
  openingMember?: string;
  onCancelInitial?: () => boolean;
  onCancel: () => void;
  onOpen: (place: Opener) => void;
  onFinished: () => void;
};

export function Cancel({ onCancel }: { onCancel: () => void }) {
  return (
    <FormActions>
      <Action label="Cancel" accessibilityLabel="Cancel (ledger setup)" onPress={onCancel} />
    </FormActions>
  );
}
