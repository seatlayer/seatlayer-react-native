import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useSeatLayerPickerBlockedRegion } from './blockedRegionsContext';
import { SeatLayerPickerCardPresenceContext, useSeatLayerPickerCardMotion } from './cardPresence';
import { SeatLayerPickerCardPlaceContext, type SeatLayerPickerCardPlace } from './confirmCardRoom';
import { SeatLayerPickerPressedThroughCardContext } from './pressedThroughCard';
import { SeatLayerPickerOutsideAnswerContext, SeatLayerPickerPromptOutside } from './promptOutside';

export interface SeatLayerPickerCardTransitionProps {
  readonly card: React.ReactNode | null;
  /** Names the question: a card with the same key is the same card, drawn again. */
  readonly cardKey: string | null;
  /** A card of another session is gone at once. */
  readonly sessionId: string;
  /** The room the cards have, and whether they stand on the foot of the screen itself. */
  readonly place: SeatLayerPickerCardPlace;
  /** At the foot of the area, or in the middle of it. */
  readonly foot: boolean;
  /** How much of the area's foot the layer leaves alone. */
  readonly free?: number;
  /** How far over the area's foot a card rests that does not stand on it. */
  readonly rest?: number;
  readonly scrimColor?: string;
  /**
   * A press beside the card. The card that is up answers it when it can, and
   * this is what happens when it cannot. Without it such a press does nothing.
   */
  readonly onOutsidePress?: () => void;
  /** The map beside the card keeps its touches. The card reports the place it takes itself. */
  readonly mapStaysLive?: boolean;
}

interface Entry { readonly id: number; readonly key: string; node: React.ReactNode; style: object }

/**
 * Where the cards about a seat stand, over the map and on a phone over the cart
 * too. A card that is answered stays here until it is out of sight, and the next
 * one comes in over it.
 */
export function SeatLayerPickerCardTransition({
  card, cardKey, foot, free = 0, mapStaysLive = false, onOutsidePress, place, rest = 0, scrimColor = 'transparent', sessionId,
}: SeatLayerPickerCardTransitionProps): React.ReactElement {
  const asks = card !== null && cardKey !== null;
  // The layer is native chrome over the map: the page is told where it is, and
  // stops taking the touches under it (§2.4).
  const blocked = useSeatLayerPickerBlockedRegion(asks && !mapStaysLive);
  // What was asked last is kept as it was, with its place and the wash under it,
  // for as long as its card is seen.
  const stack = React.useRef<{ session: string; count: number; up?: Entry; entries: readonly Entry[]; free: number; scrim: string }>({
    count: 0, entries: [], free, scrim: scrimColor, session: sessionId,
  }).current;
  const [, draw] = React.useReducer((count: number) => count + 1, 0);
  if (stack.session !== sessionId) Object.assign(stack, { entries: [], session: sessionId, up: undefined });
  if (asks) {
    const style = foot ? [styles.slot, styles.foot, { paddingBottom: rest }] : styles.slot;
    Object.assign(stack, { free, scrim: scrimColor });
    if (stack.up?.key === cardKey) Object.assign(stack.up, { node: card, style });
    else {
      stack.up = { id: ++stack.count, key: cardKey, node: card, style };
      stack.entries = [...stack.entries, stack.up];
    }
  } else stack.up = undefined;
  const outsideAnswer = React.useRef<(() => void) | undefined>(undefined);
  const outside = asks && !mapStaysLive ? onOutsidePress : undefined;
  const under = React.useContext(SeatLayerPickerPressedThroughCardContext);
  return <SeatLayerPickerOutsideAnswerContext.Provider value={outsideAnswer}>
    <View
      collapsable={false}
      onLayout={blocked.onLayout}
      pointerEvents={!asks ? 'none' : mapStaysLive ? 'box-none' : 'auto'}
      ref={blocked.ref as never}
      style={[styles.fill, { bottom: stack.free }, { backgroundColor: stack.entries.length > 0 ? stack.scrim : 'transparent' }]}
      testID="seatlayer-card-layer"
    >
      {outside === undefined ? null : <SeatLayerPickerPromptOutside
        onPress={(at) => {
          const beside = () => (outsideAnswer.current ?? outside)();
          if (at === undefined || under?.current === undefined) beside();
          else under.current(at, beside);
        }}
        promptKey={cardKey}
      />}
      <SeatLayerPickerCardPlaceContext.Provider value={place}>
        {stack.entries.map((entry) => <CardSlot
          key={entry.id}
          leaving={entry !== stack.up}
          onGone={() => { stack.entries = stack.entries.filter((item) => item !== entry); draw(); }}
          solid={outside === undefined && !mapStaysLive}
          style={entry.style}
        >{entry.node}</CardSlot>)}
      </SeatLayerPickerCardPlaceContext.Provider>
    </View>
  </SeatLayerPickerOutsideAnswerContext.Provider>;
}

function CardSlot({ children, leaving, onGone, solid, style }: Readonly<{
  children: React.ReactNode;
  leaving: boolean;
  onGone: () => void;
  /** A press beside the card is taken, and does nothing. */
  solid: boolean;
  style: object;
}>): React.ReactElement {
  const { hold, moves } = useSeatLayerPickerCardMotion({ id: undefined, onOut: onGone, up: !leaving });
  const presence = React.useMemo(() => ({ hold, leaving }), [hold, leaving]);
  return <Animated.View pointerEvents={leaving ? 'none' : solid ? 'auto' : 'box-none'} style={[style, moves]}>
    <SeatLayerPickerCardPresenceContext.Provider value={presence}>{children}</SeatLayerPickerCardPresenceContext.Provider>
  </Animated.View>;
}

const fill = { bottom: 0, left: 0, position: 'absolute' as const, right: 0, top: 0 };
const styles = StyleSheet.create({
  fill,
  slot: { ...fill, alignItems: 'center', justifyContent: 'center' },
  foot: { justifyContent: 'flex-end' },
});
