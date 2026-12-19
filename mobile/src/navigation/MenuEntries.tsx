import { CaretDownIcon, CaretRightIcon } from 'phosphor-react-native';
import { Text, TouchableOpacity, View } from 'react-native';
import type { ThemeObject } from '../contexts';
import { sections, yours, type MenuItem, type MenuRoute, type Section } from './menuModel';

export function MenuEntries({
  theme,
  canReadRegister,
  access,
  current,
  activeRoute,
  toggled,
  onToggle,
  onSelect,
}: {
  theme: ThemeObject;
  canReadRegister: boolean;
  access: 'Team' | 'MemberAccess' | undefined;
  current: Section | undefined;
  activeRoute: string;
  toggled: Partial<Record<Section, boolean>>;
  onToggle: (section: Section, expanded: boolean) => void;
  onSelect: (route: MenuRoute) => void;
}) {
  const currentBackground = theme.mode === 'dark' ? theme.colors.brand.tint : `${theme.colors.brand.mid}1a`;
  const row = (here: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.smd,
    paddingHorizontal: theme.spacing.smd,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.md,
    backgroundColor: here ? currentBackground : theme.colors.utility.transparent,
  });
  const label = (active: boolean) => ({
    fontFamily: theme.fontFamily.medium,
    fontSize: theme.fontSize.sm,
    color: active ? theme.colors.brand.light : theme.colors.text.secondary,
  });
  const item = (section: MenuItem) => {
    const active = section.name === current;
    const Icon = section.icon;
    if (!section.items) {
      const here = active;
      return (
        <TouchableOpacity
          key={section.name}
          accessibilityRole="button"
          accessibilityState={{ selected: here }}
          onPress={() => onSelect(section.route)}
          style={row(here)}
        >
          <Icon
            size={theme.icon.sizes.md}
            color={here ? theme.colors.brand.light : theme.colors.text.secondary}
            weight={active ? 'fill' : 'regular'}
          />
          <Text style={label(here)}>{section.label}</Text>
        </TouchableOpacity>
      );
    }
    const children = section.items;
    const listed = children.some((child) => child.route === activeRoute);
    const expanded = toggled[section.name] ?? active;
    const Caret = expanded ? CaretDownIcon : CaretRightIcon;
    return (
      <View key={section.name}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => onToggle(section.name, expanded)}
          style={row(false)}
        >
          <Icon size={theme.icon.sizes.md} color={theme.colors.text.secondary} weight={active ? 'fill' : 'regular'} />
          <Text style={[label(false), { flex: 1 }]}>{section.label}</Text>
          <Caret size={theme.icon.sizes.sm} color={theme.colors.text.secondary} />
        </TouchableOpacity>
        {expanded && (
          <View
            style={{
              marginLeft: 20,
              marginTop: 4,
              gap: 4,
              paddingLeft: 12,
              borderLeftWidth: 1,
              borderLeftColor: theme.colors.border.subtle,
            }}
          >
            {children.map((child) => {
              const here = child.route === activeRoute || (!!child.overview && active && !listed);
              return (
                <TouchableOpacity
                  key={child.route}
                  accessibilityRole="button"
                  accessibilityHint={child.hint}
                  accessibilityState={{ selected: here }}
                  onPress={() => onSelect(child.route)}
                  style={row(here)}
                >
                  <Text style={label(here)}>{child.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    );
  };
  return (
    <>
      <View style={{ gap: 4 }}>{sections(canReadRegister).map(item)}</View>
      <View style={{ gap: 4 }}>{yours(access).map(item)}</View>
    </>
  );
}
