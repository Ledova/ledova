import { Text, View } from 'react-native';
import type { TokenHoldersResponse } from '@ledova/shared';
import { FilterPopover } from '../../components/FilterPopover';
import { Input } from '../../components/Input';
import { Action } from '../../components/Ledger';
import { SelectField } from '../../components/SelectField';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useShareholderStyles } from './useShareholderStyles';

export function ShareholderFilters({
  active,
  typed,
  search,
  status,
  registers,
  classFilter,
  onTypedChange,
  onClear,
  onClassChange,
}: {
  active: boolean;
  typed: string;
  search: string;
  status: string;
  registers: TokenHoldersResponse[];
  classFilter: string;
  onTypedChange: (value: string) => void;
  onClear: () => void;
  onClassChange: (value: string) => void;
}) {
  const form = useCompanyStyles();
  const look = useShareholderStyles();
  return (
    <FilterPopover active={active}>
      {(close) => (
        <>
          <View style={form.group}>
            <Text style={form.text}>Search people</Text>
            <View style={look.line}>
              <Input
                accessibilityLabel="Search people"
                value={typed}
                maxLength={100}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={onTypedChange}
                style={look.fill}
              />
              {(!!typed || !!search) && (
                <Action label="Clear" accessibilityLabel="Clear (Search people)" onPress={onClear} />
              )}
            </View>
            {!!status && (
              <Text accessibilityLiveRegion="polite" style={look.muted}>
                {status}
              </Text>
            )}
          </View>
          <SelectField
            label="Share class"
            options={[
              { value: '', label: 'All classes' },
              ...registers.map(({ token }) => ({ value: token.uuid, label: `${token.name} · ${token.symbol}` })),
            ]}
            value={classFilter}
            onChange={(value) => {
              close();
              if (value === classFilter) return;
              onClassChange(value);
            }}
          />
        </>
      )}
    </FilterPopover>
  );
}
