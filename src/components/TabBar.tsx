// The floating bar with the four tabs.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { C, floating } from '../theme';
import { Icon, IconName } from './Icon';

export const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Discover', icon: 'search' },
  { name: 'plan', label: 'Plan', icon: 'list' },
  { name: 'rewards', label: 'Rewards', icon: 'star' },
  { name: 'profile', label: 'Profile', icon: 'user' },
];

export const TAB_BAR_H = 64;
export const TAB_BAR_SIDE = 16;

/** Where the bar sits, and how much room pages leave for it. */
export function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets();
  const fromBottom = Math.max(bottom - 8, 12);
  return { fromBottom, space: fromBottom + TAB_BAR_H + 12 };
}

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { fromBottom } = useTabBarSpace();
  return (
    <View style={[styles.bar, { bottom: fromBottom }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const route = state.routes.find((r) => r.name === t.name)!;
        const on = state.routes[state.index].name === t.name;
        return (
          <Pressable
            key={t.name}
            style={[styles.tab, on && styles.tabOn]}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !e.defaultPrevented) navigateToTab(route.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
          >
            <Icon name={t.icon} size={23} color={on ? C.blue : C.ink} weight={on ? 2.5 : 2} />
            <Text style={[styles.label, on && { color: C.blue }]} maxFontSizeMultiplier={1.1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: TAB_BAR_SIDE,
    right: TAB_BAR_SIDE,
    height: TAB_BAR_H,
    flexDirection: 'row',
    padding: 5,
    backgroundColor: C.white,
    borderRadius: TAB_BAR_H / 2,
    ...floating,
    shadowOpacity: 0.2,
    shadowRadius: 14,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 27 },
  tabOn: { backgroundColor: C.blueSoft },
  label: { fontSize: 11, fontWeight: '600', color: C.ink },
});
