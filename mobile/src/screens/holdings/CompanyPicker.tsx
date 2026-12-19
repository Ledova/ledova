import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ownershipLabel, searchRows, type OwnershipCompany } from '@ledova/shared';
import { useThemedStyles } from '../../contexts';
import { ChoiceOptionContent, choiceOptionStyles } from '../../components/SearchSelect';
import { Input } from '../../components/Input';

function usePickerStyles() {
  return useThemedStyles((theme) => ({
    ...choiceOptionStyles(theme),
    list: { marginTop: theme.spacing.sm },
    current: { backgroundColor: theme.colors.surface.tertiary },
    none: {
      paddingHorizontal: 12,
      paddingVertical: theme.spacing.sm,
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.text.muted,
    },
  }));
}

export function CompanyPicker({
  companies,
  current,
  onChoose,
}: {
  companies: OwnershipCompany[];
  current: string;
  onChoose: (companyUuid: string) => void;
}) {
  const styles = usePickerStyles();
  const [query, setQuery] = useState('');
  const found = searchRows(companies, (row) => `${row.name} ${ownershipLabel(row)}`, query);
  return (
    <View>
      <Input
        accessibilityLabel="Your companies"
        placeholder="Type a company name"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      <View style={styles.list}>
        {found.length === 0 ? (
          <Text accessibilityLiveRegion="polite" style={styles.none}>
            No companies match “{query.trim()}”.
          </Text>
        ) : (
          found.map((row) => {
            const selected = row.uuid === current;
            const detail = ownershipLabel(row);
            return (
              <Pressable
                key={row.uuid}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={detail ? `${row.name}, ${detail}` : row.name}
                onPress={() => onChoose(row.uuid)}
                style={[styles.option, selected && styles.current]}
              >
                <ChoiceOptionContent label={row.name} detail={detail} selected={selected} styles={styles} />
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}
