import { Text, View } from 'react-native';
import { shareholderList } from '@ledova/shared';
import { LinkRow, Rows } from '../../components/Ledger';
import { useShareholderStyles } from './useShareholderStyles';

type ShownShareholder = ReturnType<typeof shareholderList>['shownShareholders'][number];

export function ShownShareholders({
  shareholders,
  held,
  onOpen,
}: {
  shareholders: ShownShareholder[];
  held: boolean;
  onOpen: (member: string) => void;
}) {
  const look = useShareholderStyles();
  if (!shareholders.length) return null;
  return (
    <View accessibilityLabel="Company shareholders">
      <Rows>
        {shareholders.map((member) => {
          const details = (
            <>
              {member.lines.map(({ key, text }) => (
                <Text key={key} style={look.muted}>
                  {text}
                </Text>
              ))}
              {!!member.warning && <Text style={look.small}>{member.warning}</Text>}
            </>
          );
          return held ? (
            <View key={member.member} style={look.row}>
              <Text style={look.title}>{member.name}</Text>
              {details}
            </View>
          ) : (
            <LinkRow
              key={member.member}
              label={member.name}
              accessibilityLabel={[member.name, member.summary].filter(Boolean).join(', ')}
              onPress={() => onOpen(member.member)}
            >
              {details}
            </LinkRow>
          );
        })}
      </Rows>
    </View>
  );
}
