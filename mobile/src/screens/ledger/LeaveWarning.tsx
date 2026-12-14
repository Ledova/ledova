import { useState } from 'react';
import { Keyboard, Text } from 'react-native';
import { useNavigation, usePreventRemove, type NavigationAction } from '@react-navigation/native';
import { Action } from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { useLedgerStyles } from './useLedgerStyles';

export function LeaveWarning({ held }: { held: boolean }) {
  const navigation = useNavigation();
  const look = useLedgerStyles();
  const [leaving, setLeaving] = useState<NavigationAction | null>(null);
  usePreventRemove(true, ({ data }) => {
    if (held) return;
    Keyboard.dismiss();
    setLeaving(data.action);
  });
  if (!leaving || held) return null;
  return (
    <CustomModal
      visible
      title="Leave this page?"
      onClose={() => setLeaving(null)}
      actions={
        <Action
          destructive
          label="Leave"
          onPress={() => {
            setLeaving(null);
            navigation.dispatch(leaving);
          }}
        />
      }
    >
      <Text style={look.text}>You have unsaved changes on this page.</Text>
    </CustomModal>
  );
}
