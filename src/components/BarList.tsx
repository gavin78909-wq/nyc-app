// The bars in the Discover sheet. On its own, so a photo arriving redraws one
// card and not the map and everything else on the page.

import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { Place } from '../data/deals';
import { useApp } from '../lib/AppState';
import { formatUpdatedAgo, needsCheck } from '../lib/feedCore';
import type { BarRow } from '../lib/rows';
import { C, F } from '../theme';
import { AbeCircle } from './Abe';
import { BarCard } from './BarCard';

export type ListItem = { kind: 'bar'; row: BarRow } | { kind: 'title'; text: string };

/** Most of the card in view for a moment. */
const SEEN = { itemVisiblePercentThreshold: 60, minimumViewTime: 350 };

type Props = {
  items: ListItem[];
  at: Date;
  onPress: (p: Place) => void;
  /** Room for the tab bar at the end. */
  space: number;
  query: string;
  scrollEnabled: boolean;
  /** Called with the scroll offset when a drag ends. */
  onDragEnd: (offsetY: number) => void;
};

const keyOf = (i: ListItem) => (i.kind === 'title' ? i.text : i.row.place.id);

export function BarList({ items, at, onPress, space, query, scrollEnabled, onDragEnd }: Props) {
  const app = useApp();

  // Photo loads are limited, so a card gets its photo once you've stopped on it.
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const onSeen = useCallback(({ viewableItems }: { viewableItems: { item: ListItem }[] }) => {
    const ids = viewableItems.flatMap(({ item }) => (item.kind === 'bar' ? [item.row.place.id] : []));
    setSeen((s) => (ids.every((id) => s.has(id)) ? s : new Set([...s, ...ids])));
  }, []);

  return (
    <FlatList
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item }) =>
        item.kind === 'title' ? (
          <Text style={styles.section}>{item.text}</Text>
        ) : (
          <BarCard
            row={item.row}
            at={at}
            onPress={onPress}
            planned={app.plan.ids.includes(item.row.place.id)}
            onPlan={app.togglePlan}
            wantPhoto={seen.has(item.row.place.id)}
            priceMayBeOld={needsCheck(item.row.place, app.now)}
          />
        )
      }
      contentContainerStyle={[styles.list, { paddingBottom: space + 8 }]}
      onViewableItemsChanged={onSeen}
      viewabilityConfig={SEEN}
      extraData={seen}
      initialNumToRender={4}
      // Enough drawn ahead that a fast flick doesn't run into empty space.
      maxToRenderPerBatch={8}
      updateCellsBatchingPeriod={30}
      windowSize={9}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEnabled={scrollEnabled}
      onScrollEndDrag={(e) => !app.feed.canRefresh && onDragEnd(e.nativeEvent.contentOffset.y)}
      refreshControl={
        app.feed.canRefresh ? (
          <RefreshControl refreshing={app.feed.refreshing} onRefresh={app.feed.refresh} tintColor={C.muted} />
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.none}>
          <AbeCircle size={72} mood="unsure" />
          <Text style={styles.empty}>
            {query ? `Nothing here matches "${query}". Try a bar, an area or a drink.` : 'Abe looked. No bars match these filters.'}
          </Text>
        </View>
      }
      ListFooterComponent={<Text style={styles.updated}>Prices updated {formatUpdatedAgo(app.feed.updatedAt, app.now)}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 14, paddingTop: 4, gap: 14 },
  section: { fontFamily: F.bold, fontSize: 24, lineHeight: 28, color: C.ink, marginTop: 10, marginLeft: 4 },
  none: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  empty: { flex: 1, color: C.text, fontSize: 16, lineHeight: 22 },
  updated: { fontSize: 13, color: C.muted, marginLeft: 4 },
});
