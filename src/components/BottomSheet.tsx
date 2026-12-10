// A simple pull-up sheet with two stops (peek and open), like the one at the
// bottom of Google Maps. Drag the handle area, or tap it to toggle.

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, PanResponder, Pressable, StyleSheet, View } from 'react-native';

type Props = {
  header: ReactNode;
  children: ReactNode;
  /** Height visible when collapsed. */
  peekHeight: number;
  /** Open = this share of the screen height. */
  openRatio?: number;
  /** Change this to force the sheet open (e.g. when a spot is picked). */
  openSignal?: unknown;
  bottomInset: number;
};

export function BottomSheet({ header, children, peekHeight, openRatio = 0.62, openSignal, bottomInset }: Props) {
  const screenH = Dimensions.get('window').height;
  const fullH = Math.round(screenH * openRatio);
  const closedY = fullH - peekHeight - bottomInset;
  const y = useRef(new Animated.Value(closedY)).current;
  const [open, setOpen] = useState(false);
  const current = useRef(closedY);

  const snap = (toOpen: boolean) => {
    const to = toOpen ? 0 : closedY;
    current.current = to;
    setOpen(toOpen);
    Animated.spring(y, { toValue: to, useNativeDriver: true, bounciness: 2, speed: 16 }).start();
  };

  useEffect(() => {
    if (openSignal !== undefined && openSignal !== null) snap(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal]);

  useEffect(() => {
    // Peek height changed (e.g. a spot was closed): settle to the new stop.
    if (!open) snap(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closedY]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
        onPanResponderMove: (_, g) => {
          const next = Math.min(Math.max(current.current + g.dy, 0), closedY);
          y.setValue(next);
        },
        onPanResponderRelease: (_, g) => {
          const pos = current.current + g.dy;
          const goOpen = g.vy < -0.3 || (g.vy <= 0.3 && pos < closedY / 2);
          snap(goOpen);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [closedY],
  );

  return (
    <Animated.View style={[styles.sheet, { height: fullH, transform: [{ translateY: y }] }]}>
      <View {...pan.panHandlers}>
        <Pressable onPress={() => snap(!open)} style={styles.handleArea}>
          <View style={styles.handle} />
        </Pressable>
        {header}
      </View>
      <View style={[styles.body, { paddingBottom: bottomInset }]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'white',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handleArea: { alignItems: 'center', paddingTop: 8, paddingBottom: 6 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DADCE0' },
  body: { flex: 1 },
});
