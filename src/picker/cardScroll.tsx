import React, { useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

/** How far the foot of a list that goes on fades into the card. */
const fadeHeight = 18;
/** In a list shorter than this the fade takes a share of it instead. */
const shortList = 60;
const shortShare = 0.3;
/** The card's colour over the list, from the first strip of the fade to its foot. */
const fadeSteps = [0.08, 0.2, 0.36, 0.54, 0.74, 0.92] as const;
/** Laid-out sizes come back rounded: less than this is not more to scroll. */
const slack = 1;

export interface SeatLayerPickerCardMeasures { readonly content: number; readonly offset: number; readonly viewport: number }

/** How tall the fade is, or 0 where the list has nothing more under it. */
export function seatLayerPickerCardFade({ content, offset, viewport }: SeatLayerPickerCardMeasures): number {
  if (!(viewport > 0) || content - viewport - offset <= slack) return 0;
  return viewport < shortList ? viewport * shortShare : fadeHeight;
}

/**
 * The part of a seat card that scrolls where the card is short of room: its
 * notes and its ticket types. The parts over and under it stay where they are.
 *
 * A list cut exactly between two rows looks complete, so its foot fades into
 * the card for as long as more follows.
 */
export function SeatLayerPickerCardScroll({
  children, ground, maxHeight, nodeID, onLayout, onMeasures, onOverflow, scroller, typing = false,
}: Readonly<{
  children: React.ReactNode;
  /** The card's own colour. */
  ground: string;
  maxHeight?: number;
  nodeID: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Told of every scroll and every change of size. */
  onMeasures?: (measures: SeatLayerPickerCardMeasures) => void;
  /** Whether some of the list is out of view, wherever it is scrolled to. */
  onOverflow?: (overflow: boolean) => void;
  scroller?: React.Ref<ScrollView>;
  /** The list holds fields: a press on a button in it counts while the keyboard is up. */
  typing?: boolean;
}>): React.ReactElement {
  const [measures, setMeasures] = useState<SeatLayerPickerCardMeasures>({ content: 0, offset: 0, viewport: 0 });
  const live = React.useRef(measures);
  const told = React.useRef(false);
  const measure = (change: Partial<SeatLayerPickerCardMeasures>) => {
    const next = { ...live.current, ...change };
    live.current = next;
    onMeasures?.(next);
    // A scroll redraws only where the fade comes, goes or changes.
    setMeasures((current) => seatLayerPickerCardFade(current) === seatLayerPickerCardFade(next) ? current : next);
    const overflow = next.viewport > 0 && next.content - next.viewport > slack;
    if (overflow !== told.current) { told.current = overflow; onOverflow?.(overflow); }
  };
  const fade = seatLayerPickerCardFade(measures);
  return <View onLayout={onLayout} style={[styles.box, maxHeight === undefined ? null : { maxHeight }]} testID={`${nodeID}Box`}>
    <ScrollView
      alwaysBounceVertical={false}
      {...(typing ? { keyboardShouldPersistTaps: 'handled' as const } : {})}
      onContentSizeChange={(_width: number, content: number) => measure({ content })}
      onLayout={(event) => measure({ viewport: event.nativeEvent.layout.height })}
      onScroll={(event) => measure({ offset: Math.max(0, event.nativeEvent.contentOffset.y) })}
      ref={scroller}
      scrollEventThrottle={16}
      style={styles.scroller}
      testID={nodeID}
    >{children}</ScrollView>
    {fade === 0 ? null : <View pointerEvents="none" style={[styles.fade, { height: fade }]} testID={`${nodeID}Fade`}>
      {fadeSteps.map((opacity) => <View key={opacity} style={{ backgroundColor: ground, flex: 1, opacity }} />)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  box: { flexGrow: 0, flexShrink: 1 },
  scroller: { flexGrow: 0, flexShrink: 1 },
  fade: { bottom: 0, left: 0, position: 'absolute', right: 0 },
});
