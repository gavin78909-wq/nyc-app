// A pull-up sheet with three stops (peek, half, full), like Google Maps.
// Below full, dragging anywhere moves the sheet. At full, the content scrolls.

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';

export type Stop = 'peek' | 'half' | 'full';

export type SheetScroll = {
  /** Pass to the ScrollView/FlatList inside. */
  scrollEnabled: boolean;
  /** Call with the scroll offset when a drag ends: pulling past the top lowers the sheet. */
  onDragEnd: (offsetY: number) => void;
};

type Props = {
  header: ReactNode;
  children: (scroll: SheetScroll) => ReactNode;
  /** Lies over the content while the sheet is down, and fades out as it's pulled up. */
  peekContent?: ReactNode;
  /** Rides on top of the sheet (map buttons). */
  floating?: ReactNode;
  floatingHeight?: number;
  /** Heights from the bottom of the screen, safe area included. */
  peek: number;
  half: number;
  /** Space kept clear at the top when full. */
  topGap: number;
  /** Change `key` to send the sheet to `stop`. */
  goTo: { key: string; stop: Stop };
  /** Called with each stop the sheet moves to. */
  onStop?: (stop: Stop) => void;
};

export function BottomSheet({ header, children, peekContent, floating, floatingHeight = 48, peek, half, topGap, goTo, onStop }: Props) {
  const { height: screenH } = useWindowDimensions();
  const fullH = screenH - topGap;
  const heights = useMemo(
    () => ({ peek, half: Math.min(half, fullH), full: fullH }),
    [peek, half, fullH],
  );

  const [stop, setStop] = useState<Stop>(goTo.stop);
  // How much of the sheet is on screen; the content is padded to match so its
  // last row can always be reached.
  const [visible, setVisibleState] = useState(heights[goTo.stop]);
  const visibleRef = useRef(visible);
  const setVisible = (h: number) => {
    visibleRef.current = h;
    setVisibleState(h);
  };
  const y = useRef(new Animated.Value(fullH - heights[goTo.stop])).current;
  const restY = useRef(fullH - heights[goTo.stop]);

  const snap = (to: Stop) => {
    const target = fullH - heights[to];
    restY.current = target;
    setStop(to);
    onStop?.(to);
    if (heights[to] > visibleRef.current) setVisible(heights[to]);
    Animated.spring(y, { toValue: target, useNativeDriver: true, bounciness: 0, speed: 18 }).start(({ finished }) => {
      if (finished) setVisible(heights[to]);
    });
  };

  // Sent somewhere new, or a stop's height changed: settle on the right one.
  const lastKey = useRef(goTo.key);
  useEffect(() => {
    snap(lastKey.current === goTo.key ? stop : goTo.stop);
    lastKey.current = goTo.key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo.key, heights]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Capture: a drag that starts on a list row moves the sheet too.
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          // Lay the content out at full height, so dragging up shows rows, not white.
          setVisible(fullH);
          // Caught mid-slide: carry on from where the sheet is now.
          y.stopAnimation((v) => (restY.current = v));
        },
        onPanResponderMove: (_, g) => {
          y.setValue(Math.min(Math.max(restY.current + g.dy, 0), fullH - heights.peek));
        },
        onPanResponderRelease: (_, g) => {
          // Where the flick would carry it, then the closest stop.
          const end = fullH - (restY.current + g.dy + g.vy * 160);
          const stops: Stop[] = ['peek', 'half', 'full'];
          snap(stops.reduce((a, b) => (Math.abs(heights[b] - end) < Math.abs(heights[a] - end) ? b : a)));
        },
        onPanResponderTerminate: () => snap(stop),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [heights, fullH, stop, goTo.key],
  );

  const isFull = stop === 'full';
  const move = { transform: [{ translateY: y }] };

  return (
    <>
      {floating && (
        <Animated.View
          pointerEvents={isFull ? 'none' : 'box-none'}
          style={[
            styles.floating,
            { top: topGap - floatingHeight - 12, height: floatingHeight },
            move,
            { opacity: y.interpolate({ inputRange: [0, 80], outputRange: [0, 1], extrapolate: 'clamp' }) },
          ]}
        >
          {floating}
        </Animated.View>
      )}
      <Animated.View style={[styles.sheet, { height: fullH }, move]}>
        <View {...pan.panHandlers}>
          <Pressable
            onPress={() => snap(stop === 'peek' ? 'half' : stop === 'half' ? 'full' : 'half')}
            style={styles.handleArea}
            accessibilityRole="button"
            accessibilityLabel={isFull ? 'Lower the panel' : 'Raise the panel'}
          >
            <View style={styles.handle} />
          </Pressable>
          {header}
        </View>
        <View
          style={[styles.body, { paddingBottom: fullH - visible }]}
          {...(isFull ? undefined : pan.panHandlers)}
        >
          {children({
            scrollEnabled: isFull,
            onDragEnd: (offsetY) => offsetY < -50 && snap('half'),
          })}
          {peekContent && (
            <Animated.View
              pointerEvents={stop === 'peek' ? 'auto' : 'none'}
              accessibilityElementsHidden={stop !== 'peek'}
              importantForAccessibility={stop === 'peek' ? 'auto' : 'no-hide-descendants'}
              style={[
                styles.peek,
                { opacity: y.interpolate({ inputRange: [fullH - heights.peek - 60, fullH - heights.peek], outputRange: [0, 1], extrapolate: 'clamp' }) },
              ]}
            >
              {peekContent}
            </Animated.View>
          )}
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.page,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handleArea: { alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
  handle: { width: 36, height: 5, borderRadius: 3, backgroundColor: C.raised },
  body: { flex: 1 },
  peek: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.page },
});
