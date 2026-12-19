import { DESTINATIONS, type RegisterTransferMember } from '@ledova/shared';
import { Action, FormActions } from '../../components/Ledger';
import { useThemedStyles } from '../../contexts';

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

export function useLinkStyle() {
  return useThemedStyles((theme) => ({
    link: { color: theme.colors.brand.light, textDecorationLine: 'underline' as const },
  })).link;
}

export function Cancel({ onCancel }: { onCancel: () => void }) {
  return (
    <FormActions>
      <Action label="Cancel" accessibilityLabel="Cancel (ledger setup)" onPress={onCancel} />
    </FormActions>
  );
}
