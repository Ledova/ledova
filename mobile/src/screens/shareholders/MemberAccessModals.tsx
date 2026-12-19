import { Text } from 'react-native';
import { type useMemberAccessForm, type useMemberAccessView } from '@ledova/shared';
import { Action } from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';

type Access = ReturnType<typeof useMemberAccessForm>['access'];
type View = ReturnType<typeof useMemberAccessView>;

export function MemberAccessModals({
  available,
  access,
  view,
  held,
  reason,
}: {
  available: boolean;
  access: Access;
  view: View;
  held: boolean;
  reason: string;
}) {
  const styles = useCompanyStyles();
  const { revoking, withdrawing } = view;
  return (
    <>
      <CustomModal
        visible={available && !!revoking}
        title={revoking ? `Revoke access for ${revoking.name}?` : 'Revoke access'}
        busy={access.busy}
        onClose={() => view.setRevoking(null)}
        actions={
          <Action
            label={access.busy ? 'Revoking…' : 'Revoke'}
            destructive
            disabled={held || !reason.trim() || !access.admin}
            onPress={() => {
              if (!revoking || held || !reason.trim() || !access.admin) return;
              void Promise.resolve(access.revoke(revoking.uuid, reason.trim())).finally(() => {
                view.setRevoking(null);
                view.setRevokeMember('');
              });
            }}
          />
        }
      >
        <Text style={styles.text}>They lose access to their own records. Relinking needs a new invitation.</Text>
      </CustomModal>
      <CustomModal
        visible={available && !!withdrawing}
        title={withdrawing ? `Delete the invitation for ${withdrawing.name}?` : 'Delete the invitation'}
        busy={access.busy}
        onClose={() => view.setWithdrawing(null)}
        actions={
          <Action
            label={access.busy ? 'Deleting…' : 'Delete'}
            destructive
            disabled={held || !access.admin}
            onPress={() => {
              if (!withdrawing || held || !access.admin) return;
              void Promise.resolve(access.remove(withdrawing.uuid)).finally(() => view.setWithdrawing(null));
            }}
          />
        }
      >
        <Text style={styles.text}>The invitation is deleted for everyone. This can’t be undone.</Text>
      </CustomModal>
    </>
  );
}
