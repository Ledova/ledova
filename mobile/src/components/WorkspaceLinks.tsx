import { Pressable, Text, View } from 'react-native';
import { StackActions, useNavigation } from '@react-navigation/native';
import { workspaceGroup, type WorkspaceView } from '@ledova/shared';
import { useAppTheme, useMemberRecordsState } from '../contexts';

export function WorkspaceLinks({ current }: { current: WorkspaceView }) {
  const { company } = useMemberRecordsState();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const group = workspaceGroup(company, current);
  if (!group || group[1].length < 2) return null;
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={group[0]}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}
    >
      {group[1].map(({ route, label }) => {
        const selected = current === route;
        return (
          <Pressable
            key={route}
            accessibilityRole="link"
            accessibilityState={{ selected }}
            disabled={selected}
            onPress={() => navigation.dispatch(StackActions.replace(route))}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              borderBottomColor: theme.colors.interactive.active,
              borderBottomWidth: selected ? 2 : 0,
            }}
          >
            <Text
              style={{
                fontFamily: theme.fontFamily.medium,
                fontSize: 14,
                color: selected ? theme.colors.text.primary : theme.colors.interactive.active,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
