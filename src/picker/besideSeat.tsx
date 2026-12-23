import React, { createContext, useContext, useState } from 'react';
import { I18nManager, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { seatLayerPickerDrawnShape } from './drawnShape';
import { useSeatLayerPickerFocusPoint, type SeatLayerPickerFocusPoints } from './focusPoint';
import { seatLayerPickerTokens } from './tokens.g';

/** Where the tablet's seat card stands: beside the seat it asks about. */

const size = seatLayerPickerTokens.size;

interface Extent { readonly width: number; readonly height: number }
interface Point { readonly x: number; readonly y: number }

/** Whether the card is placed beside its seat, and so takes only the room it needs. */
export const SeatLayerPickerBesideSeatContext = createContext(false);
const BesideSeatRoomContext = createContext<number | undefined>(undefined);

/** The most of a window a card takes, whatever room its map has. */
const windowShare = 0.72;
/** Laid-out sizes come back rounded, and a card as tall as its room still fits it. */
const slack = 0.5;

/**
 * The most height a card beside the seat `at` may take, so that it fits over
 * or under it, or undefined where neither side has room worth scrolling in.
 */
export function seatLayerPickerBesideSeatRoom(at: Point, map: Extent): number | undefined {
  const room = Math.max(at.y, map.height - at.y) - size.confirmCardWideSeatGap - size.confirmCardTopInset;
  return room < size.confirmCardWideMinHeight ? undefined : room;
}

/**
 * Where a card belongs on a map beside the seat `at`: over it, or under it
 * where the map has no room above, or at the side of it with more room where
 * the card is too tall for both. The card never covers the seat; where no side
 * has the room, it stands in the middle of the map.
 */
export function seatLayerPickerBesideSeat({ at, card, map }: Readonly<{ at: Point; card: Extent; map: Extent }>): Readonly<{ left: number; top: number }> {
  const gap = size.confirmCardWideSeatGap;
  const edge = size.confirmCardTopInset;
  const left = Math.max(edge, Math.min(at.x - card.width / 2, map.width - edge - card.width));
  const above = at.y - gap - card.height;
  if (above >= edge - slack) return { left, top: Math.max(edge, above) };
  const below = at.y + gap;
  if (below + card.height <= map.height - edge + slack) return { left, top: below };
  const side = at.x <= map.width / 2 ? at.x + gap : at.x - gap - card.width;
  if (side >= edge && side + card.width <= map.width - edge) {
    return { left: side, top: Math.max(edge, Math.min(at.y - card.height / 2, map.height - edge - card.height)) };
  }
  return { left: (map.width - card.width) / 2, top: Math.max(0, (map.height - card.height) / 2) };
}

/** Places its child beside a seat, and follows the seat as the page reports it. */
export function SeatLayerPickerBesideSeat({ at, children, focusPoints, seatId }: Readonly<{
  /** The seat's centre when the card opened, in the map's own pixels. */
  at: Point;
  children: React.ReactNode;
  focusPoints?: SeatLayerPickerFocusPoints;
  seatId?: string;
}>): React.ReactElement {
  const [map, setMap] = useState<Extent>();
  const [card, setCard] = useState<Extent>();
  const live = useSeatLayerPickerFocusPoint(focusPoints, seatId);
  const window = useWindowDimensions();
  const seat = live ?? at;
  const place = map === undefined || card === undefined ? undefined : seatLayerPickerBesideSeat({ at: seat, card, map });
  const free = map === undefined ? undefined : seatLayerPickerBesideSeatRoom(seat, map);
  const room = free === undefined ? undefined : Math.floor(Math.min(free, window.height * windowShare));
  return <View
    onLayout={(event) => setMap((current) => extent(event, current))}
    pointerEvents="box-none"
    // A seat's place is counted from the left in either reading direction.
    style={[StyleSheet.absoluteFill, seatLayerPickerDrawnShape]}
    testID="seatLayerBesideSeat"
  >
    <View
      onLayout={(event) => setCard((current) => extent(event, current))}
      pointerEvents="box-none"
      style={[styles.card, {
        direction: I18nManager.isRTL ? 'rtl' : 'ltr',
        left: place?.left ?? 0,
        opacity: place === undefined ? 0 : 1,
        top: place?.top ?? 0,
        width: map === undefined ? size.confirmCardWideMaxWidth
          : Math.max(0, Math.min(size.confirmCardWideMaxWidth, map.width - size.confirmCardTopInset * 2)),
      }]}
      testID="seatLayerBesideSeatCard"
    ><SeatLayerPickerBesideSeatContext.Provider value>
        <BesideSeatRoomContext.Provider value={room}>{children}</BesideSeatRoomContext.Provider>
      </SeatLayerPickerBesideSeatContext.Provider></View>
  </View>;
}

export function useSeatLayerPickerBesideSeat(): boolean {
  return useContext(SeatLayerPickerBesideSeatContext);
}

/** The most height the card beside its seat may take, or undefined for its own rule. */
export function useSeatLayerPickerBesideSeatRoom(): number | undefined {
  return useContext(BesideSeatRoomContext);
}

function extent(event: LayoutChangeEvent, current: Extent | undefined): Extent | undefined {
  const { height, width } = event.nativeEvent.layout;
  if (!(width > 0) || !(height > 0)) return current;
  return current !== undefined && Math.abs(current.width - width) < .5 && Math.abs(current.height - height) < .5
    ? current : Object.freeze({ height, width });
}

const styles = StyleSheet.create({ card: { position: 'absolute' } });
