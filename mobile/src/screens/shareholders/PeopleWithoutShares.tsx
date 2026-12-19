import { Text, View } from 'react-native';
import type { Person } from '@ledova/shared';
import { Action, Actions, Rows } from '../../components/Ledger';
import { useShareholderStyles } from './useShareholderStyles';

export function PeopleWithoutShares({
  people,
  canPrepare,
  held,
  busy,
  onAddShares,
  onDelete,
}: {
  people: Person[];
  canPrepare: boolean;
  held: boolean;
  busy: boolean;
  onAddShares: (member: string) => void;
  onDelete: (person: Person) => void;
}) {
  const look = useShareholderStyles();
  if (!people.length) return null;
  return (
    <View style={look.stack}>
      <Text accessibilityRole="header" style={look.heading}>
        People without shares
      </Text>
      <Rows>
        {people.map((row) => (
          <View key={row.member} style={look.row}>
            <Text style={look.text}>{row.name}</Text>
            <Text style={look.muted}>{row.residentialAddress}</Text>
            {canPrepare && (
              <Actions>
                {row.particularsRetained && (
                  <Action
                    label="Add shares"
                    accessibilityLabel={'Add shares (' + row.name + ')'}
                    disabled={held || busy}
                    onPress={() => onAddShares(row.member)}
                  />
                )}
                {row.deletable && (
                  <Action
                    destructive
                    label="Delete"
                    accessibilityLabel={`Delete (${row.name})`}
                    disabled={held || busy}
                    onPress={() => onDelete(row)}
                  />
                )}
              </Actions>
            )}
          </View>
        ))}
      </Rows>
    </View>
  );
}
