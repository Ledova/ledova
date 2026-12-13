import { Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { TokenHoldersResponse } from '@ledova/shared';
import { Action, FormActions, LinkRow, Rows, Section, ShowMore } from '../../components/Ledger';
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
          value={register?.token.uuid ?? ''}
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
        {register && (
          <LinkRow
            label="Record existing holdings"
            onPress={() => navigation.navigate('RegisterSetup', { ...target, from: 'Shareholders' })}
          >
            <Text style={look.muted}>
              {register.initialized
                ? 'Check whether you can add someone missed when this ledger opened.'
                : 'Enter who already holds shares in this class and how many.'}
            </Text>
          </LinkRow>
        )}
        <LinkRow label="Add person without shares" onPress={onPerson}>
          <Text style={look.muted}>Save a name and address for later.</Text>
        </LinkRow>
      </Rows>
      {register?.initialized && (
        <ShowMore key={selected} show="Other actions" hide="Hide other actions">
          <Rows>
            <LinkRow label="Issue new shares" onPress={() => navigation.navigate('IssueShares', target)}>
              <Text style={look.muted}>Record a new company-approved issue that increases the class total.</Text>
            </LinkRow>
            {transfer && (
              <LinkRow
                label="Transfer existing shares"
                onPress={hasRecipient ? () => navigation.navigate('TransferPreparation', target) : onPerson}
              >
                <Text style={look.muted}>
                  {hasRecipient
                    ? 'Move shares between people without changing the total.'
                    : 'Save the recipient first, then choose the shares to transfer.'}
                </Text>
              </LinkRow>
            )}
          </Rows>
        </ShowMore>
      )}
      <FormActions>
        <Action label="Back to shareholders" onPress={onClose} />
      </FormActions>
    </Section>
  );
}
