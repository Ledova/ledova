import { useState } from 'react';
import { Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { shareChanges, type ShareChangeOptions } from '@ledova/shared';
import { Action, FormActions, LinkRow, Rows, Section } from '../../components/Ledger';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { useShareholderStyles } from './useShareholderStyles';

export function AddShareholder(
  props: ShareChangeOptions & { hasRecipient: boolean; onPerson?: () => void; onClose: () => void },
) {
  const { company, member, registers, hasRecipient, onPerson, onClose } = props;
  const look = useShareholderStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [choice, setChoice] = useState('');
  const changes = shareChanges(props);
  const active = changes.find(({ id }) => id === choice);
  const open = (change: (typeof changes)[number], token: string) => {
    if (change.id === 'issue') navigation.navigate('IssueShares', { company, token, member: member ?? 'new' });
    else if (change.id === 'opening')
      navigation.navigate('RegisterSetup', { company, token, from: 'Shareholders', openingMember: member });
    else if (!hasRecipient && onPerson) onPerson();
    else navigation.navigate('TransferPreparation', { company, token, toMember: member });
  };
  return (
    <Section title={active?.label ?? 'Where do the shares come from?'}>
      {active ? (
        <>
          <Text style={look.muted}>Choose a share class.</Text>
          <Rows>
            {active.registers.map(({ token }) => (
              <LinkRow
                key={token.uuid}
                label={`${token.name} · ${token.symbol}`}
                onPress={() => open(active, token.uuid)}
              />
            ))}
          </Rows>
        </>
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
            const only = change.registers.length === 1 ? change.registers[0] : undefined;
            return (
              <LinkRow
                key={change.id}
                label={change.label}
                onPress={() => (only ? open(change, only.token.uuid) : setChoice(change.id))}
              >
                <Text style={look.muted}>
                  {change.id === 'transfer' && !hasRecipient
                    ? 'Save the recipient first, then choose the shares to transfer.'
                    : change.detail}
                </Text>
                {only && <Text style={look.muted}>{`${only.token.name} · ${only.token.symbol}`}</Text>}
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
          label={active ? 'Back' : member ? 'Cancel' : 'Back to shareholders'}
          onPress={active ? () => setChoice('') : onClose}
        />
      </FormActions>
    </Section>
  );
}
