import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListIcon, SignOutIcon, XIcon } from 'phosphor-react-native';
import { useAppTheme, useMemberRecordsState } from '../contexts';
import { SignOutModal } from '../components/auth/SignOutModal';
import { AppearanceButton, Wordmark } from '../components/header';
import { useSignOut } from '../hooks/useSignOut';
import { useUserProfile } from '../hooks/useUserProfile';
import { MenuEntries } from './MenuEntries';
import { activeMenuRoute, menuAccess, type MenuRoute, type Section } from './menuModel';

export type { MenuRoute, Section } from './menuModel';

const MENU_WIDTH = 208;

export function MenuButton({ expanded, onPress }: { expanded: boolean; onPress: () => void }) {
  const theme = useAppTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Open navigation"
      accessibilityState={{ expanded }}
      onPress={onPress}
      hitSlop={2}
      style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
    >
      <ListIcon size={theme.icon.sizes.md} color={theme.colors.text.muted} />
    </TouchableOpacity>
  );
}

export function AppMenu({
  visible,
  current,
  route,
  onSelect,
  onClose,
}: {
  visible: boolean;
  current: Section | undefined;
  route: string;
  onSelect: (route: MenuRoute) => void;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { userProfile } = useUserProfile();
  const { company } = useMemberRecordsState();
  const { signOut, signingOut } = useSignOut();
  const [progress] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(visible);
  const [confirming, setConfirming] = useState(false);
  const [toggled, setToggled] = useState<Partial<Record<Section, boolean>>>({});
  if (visible && !shown) setShown(true);
  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setShown(false);
    });
  }, [progress, visible]);
  const access = menuAccess(company);
  const activeRoute = activeMenuRoute(company, route);
  const person = userProfile?.fullName?.trim() || userProfile?.email;
  const toggle = (name: Section, expanded: boolean) => setToggled((shown) => ({ ...shown, [name]: !expanded }));
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View
        style={{ flex: 1 }}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: theme.colors.utility.black,
              opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.4] }),
            },
          ]}
        >
          <Pressable accessible={false} importantForAccessibility="no" style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: MENU_WIDTH,
            backgroundColor: theme.colors.surface.base,
            borderRightWidth: 1,
            borderRightColor: theme.colors.border.subtle,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-MENU_WIDTH, 0] }) }],
          }}
        >
          <View
            style={{
              height: 64,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingLeft: 20,
              paddingRight: 12,
            }}
          >
            <Wordmark />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close navigation"
              onPress={onClose}
              style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <XIcon size={theme.icon.sizes.md} color={theme.colors.text.muted} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: theme.spacing.md, gap: theme.spacing.lg }}
          >
            <MenuEntries
              theme={theme}
              canReadRegister={!!company?.canReadRegister}
              access={access}
              current={current}
              activeRoute={activeRoute}
              toggled={toggled}
              onToggle={toggle}
              onSelect={onSelect}
            />
          </ScrollView>
          <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.subtle, padding: 12, gap: 4 }}>
            {person && (
              <Text
                numberOfLines={1}
                style={{
                  paddingHorizontal: 12,
                  fontFamily: theme.fontFamily.medium,
                  fontSize: theme.fontSize.xs,
                  color: theme.colors.text.primary,
                }}
              >
                {person}
              </Text>
            )}
            {company && (
              <Text
                numberOfLines={1}
                style={{
                  paddingHorizontal: 12,
                  fontFamily: theme.fontFamily.regular,
                  fontSize: theme.fontSize.xs,
                  color: theme.colors.text.muted,
                }}
              >
                {company.name}
              </Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={signingOut}
                onPress={() => setConfirming(true)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: theme.spacing.smd,
                  paddingHorizontal: theme.spacing.smd,
                  paddingVertical: 10,
                  opacity: signingOut ? 0.5 : 1,
                }}
              >
                <SignOutIcon size={theme.icon.sizes.md} color={theme.colors.text.secondary} />
                <Text
                  style={{
                    fontFamily: theme.fontFamily.medium,
                    fontSize: theme.fontSize.sm,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </Text>
              </TouchableOpacity>
              <AppearanceButton />
            </View>
          </View>
        </Animated.View>
        <SignOutModal
          visible={confirming}
          isLoading={signingOut}
          onClose={() => setConfirming(false)}
          onConfirm={() => void signOut()}
        />
      </View>
    </Modal>
  );
}
