import { Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { TokenHoldersResponse } from '@ledova/shared';
import { Action, FormActions, LinkRow, Rows, Section } from '../../components/Ledger';
import { SelectField } from '../../components/SelectField';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { useShareholderStyles } from './useShareholderStyles';

export function AddShareholder({
  company,
  registers,
  selected,
  onSelect,
  transferable,
  hasRecipient,
  onPerson,
  onClose,
}: {
  company: string;
  registers: TokenHoldersResponse[];
  selected: string;
  onSelect: (token: string) => void;
  transferable: boolean;
  hasRecipient: boolean;
  onPerson: () => void;
  onClose: () => void;
}) {
  const look = useShareholderStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const options = registers.map(({ token }) => ({ value: token.uuid, label: `${token.name} · ${token.symbol}` }));
  const register = registers.find(({ token }) => token.uuid === selected);
  const target = { company, token: selected };
  const transfer = transferable && !!register?.holders.length;
  return (
    <Section title="Add shareholder" subtitle={options.length === 1 && register ? options[0].label : undefined}>
      {options.length > 0 && (options.length > 1 || !register) && (
        <SelectField
          label="Share class"
          options={options}
          placeholder="Choose a class"
          value={selected}
          onChange={onSelect}
        />
      )}
      <Rows>
        {!options.length && (
          <LinkRow
            label="Add share class"
            onPress={() => navigation.navigate('RegisterSetup', { company, from: 'Shareholders' })}
          >
            <Text style={look.muted}>Set up a class and record its first shareholders.</Text>
          </LinkRow>
        )}
        {register && !register.initialized && (
          <LinkRow
            label="Record existing holdings"
            onPress={() => navigation.navigate('RegisterSetup', { ...target, from: 'Shareholders' })}
          >
            <Text style={look.muted}>Copy the shareholders and their shares into the opening ledger.</Text>
          </LinkRow>
        )}
        {register?.initialized && (
          <>
            <LinkRow label="Issue new shares" onPress={() => navigation.navigate('IssueShares', target)}>
              <Text style={look.muted}>Add to the class total for a new or existing person.</Text>
            </LinkRow>
            {transfer && (
              <LinkRow
                label="Transfer existing shares"
                onPress={hasRecipient ? () => navigation.navigate('TransferPreparation', target) : onPerson}
              >
                <Text style={look.muted}>
                  {hasRecipient
                    ? 'Move shares between recorded people without changing the total.'
                    : 'Save the recipient first, then choose the shares to transfer.'}
                </Text>
              </LinkRow>
            )}
            <LinkRow label="Review opening records" onPress={() => navigation.navigate('Corrections', target)}>
              <Text style={look.muted}>Check whether you can correct a missed holding.</Text>
            </LinkRow>
          </>
        )}
        <LinkRow label="Add person without shares" onPress={onPerson}>
          <Text style={look.muted}>Save their details for later or before a transfer.</Text>
        </LinkRow>
      </Rows>
      <FormActions>
        <Action label="Back to shareholders" onPress={onClose} />
      </FormActions>
    </Section>
  );
}
