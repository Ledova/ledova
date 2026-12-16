import { useState } from 'react';
import { Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { shareChanges, type ShareChangeOptions } from '@ledova/shared';
import { Action, FormActions, LinkRow, Rows, Section } from '../../components/Ledger';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { useShareholderStyles } from './useShareholderStyles';

export function AddShareholder(
  props: ShareChangeOptions & { title?: string; onPerson?: () => void; onClose: () => void },
) {
  const { company, member, registers, hasRecipient, onPerson, onClose } = props;
  const look = useShareholderStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [choice, setChoice] = useState('');
  const { changes, commonClass } = shareChanges(props);
  const active = changes.find(({ id }) => id === choice);
  const open = (change: (typeof changes)[number], token: string) => {
    if (change.id === 'issue') navigation.navigate('IssueShares', { company, token, member: member ?? 'new' });
    else if (change.id === 'opening')
      navigation.navigate('RegisterSetup', { company, token, from: 'Shareholders', openingMember: member });
    else
      navigation.navigate('TransferPreparation', {
        company,
        token,
        ...(change.id === 'outgoing' ? { fromMember: member } : { toMember: member }),
      });
  };
  return (
    <Section
      title={active?.label ?? props.title ?? (member ? 'Add shares' : 'Source of shares')}
      subtitle={
        active ? 'Choose a share class.' : commonClass && `${commonClass.token.name} · ${commonClass.token.symbol}`
      }
    >
      {active ? (
        <Rows>
          {active.registers.map(({ token }) => (
            <LinkRow
              key={token.uuid}
              label={`${token.name} · ${token.symbol}`}
              onPress={() => open(active, token.uuid)}
            />
          ))}
        </Rows>
      ) : (
        <Rows>
          {!registers.length && (
            <LinkRow
              label="Add share class"
              onPress={() =>
                navigation.navigate('RegisterSetup', { company, from: 'Shareholders', openingMember: member })
              }
            >
              <Text style={look.muted}>Set up a class and record its first shareholders.</Text>
            </LinkRow>
          )}
          {changes.map((change) => {
            const { only } = change;
            return (
              <LinkRow
                key={change.id}
                label={change.label}
                onPress={
                  change.id === 'transfer' && !hasRecipient && onPerson
                    ? onPerson
                    : () => (only ? open(change, only.token.uuid) : setChoice(change.id))
                }
              >
                <Text style={look.muted}>{change.detail}</Text>
                {only && !commonClass && <Text style={look.muted}>{`${only.token.name} · ${only.token.symbol}`}</Text>}
              </LinkRow>
            );
          })}
          {onPerson && (
            <LinkRow label="Add person without shares" onPress={onPerson}>
              <Text style={look.muted}>Save a name and address for later.</Text>
            </LinkRow>
          )}
        </Rows>
      )}
      <FormActions>
        <Action
          label={active || !member ? 'Back' : 'Cancel'}
          accessibilityLabel={active || member ? undefined : 'Back to shareholders'}
          onPress={active ? () => setChoice('') : onClose}
        />
      </FormActions>
    </Section>
  );
}
