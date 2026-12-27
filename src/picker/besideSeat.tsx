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

/** How near a card comes to the chairs of a table where the map has no more room. */
const near = size.confirmCardTopInset / 3;

/**
 * How far from the middle of a seat, or of a table that takes `table` of the
 * map, its card stands: `clear` from the chairs.
 */
function gaps(table: Extent | undefined, clear: number = size.confirmCardTopInset): Point {
  const least = size.confirmCardWideSeatGap;
  const beyond = (length = 0) => Math.max(least, length / 2 + clear);
  return { x: beyond(table?.width), y: beyond(table?.height) };
}

/**
 * The most height a card beside the seat `at` may take, so that it fits over
 * or under it, or undefined where neither side has room worth scrolling in.
 * At the side of a table the whole height of the map is free.
 */
export function seatLayerPickerBesideSeatRoom(at: Point, map: Extent, table?: Extent): number | undefined {
  const edge = size.confirmCardTopInset;
  const gap = gaps(table);
  if (table !== undefined && Math.max(at.x, map.width - at.x) - gap.x - edge >= size.confirmCardWideMaxWidth) return map.height - 2 * edge;
  const room = Math.max(at.y, map.height - at.y) - gap.y - edge;
  if (room >= size.confirmCardWideMinHeight) return room;
  return table === undefined ? undefined : seatLayerPickerBesideSeatRoom(at, map);
}

/**
 * Where a card belongs on a map beside the seat `at`: over it, or under it
 * where the map has no room above, or at the side of it with more room where
 * the card is too tall for both. The card never covers the seat; where no side
 * has the room, it stands in the middle of the map.
 *
 * `table` is what a table takes of the map round `at`: its card leaves the
 * chairs free as well, where the map has the room for that.
 */
export function seatLayerPickerBesideSeat({ at, card, map, table }: Readonly<{
  at: Point; card: Extent; map: Extent; table?: Extent;
}>): Readonly<{ left: number; top: number }> {
  return free(at, card, map, gaps(table)) ??
    // A table that fills the map: the card comes nearer to its chairs and to the
    // map's edge, and then
    // only its middle is kept free.
    (table === undefined ? undefined : free(at, card, map, gaps(table, near), near) ?? free(at, card, map, gaps(undefined))) ??
    { left: (map.width - card.width) / 2, top: Math.max(0, (map.height - card.height) / 2) };
}

/** The card's place that leaves `gap` round `at` and `edge` at the map's own edges free, or undefined where the map has none. */
function free(
  at: Point, card: Extent, map: Extent, gap: Point, edge: number = size.confirmCardTopInset,
): Readonly<{ left: number; top: number }> | undefined {
  const left = Math.max(edge, Math.min(at.x - card.width / 2, map.width - edge - card.width));
  const above = at.y - gap.y - card.height;
  if (above >= edge - slack) return { left, top: Math.max(edge, above) };
  const below = at.y + gap.y;
  if (below + card.height <= map.height - edge + slack) return { left, top: below };
  const side = at.x <= map.width / 2 ? at.x + gap.x : at.x - gap.x - card.width;
  if (side >= edge && side + card.width <= map.width - edge) {
    return { left: side, top: Math.max(edge, Math.min(at.y - card.height / 2, map.height - edge - card.height)) };
  }
  return undefined;
}

/** Places its child beside a seat, and follows the seat as the page reports it. */
export function SeatLayerPickerBesideSeat({ at, children, focusPoints, seatId, table }: Readonly<{
  /** The seat's centre when the card opened, in the map's own pixels. */
  at: Point;
  /** What a table takes of the map round that point. */
  table?: Extent;
  children: React.ReactNode;
  focusPoints?: SeatLayerPickerFocusPoints;
  seatId?: string;
}>): React.ReactElement {
  const [map, setMap] = useState<Extent>();
  const [card, setCard] = useState<Extent>();
  const live = useSeatLayerPickerFocusPoint(focusPoints, seatId);
  const window = useWindowDimensions();
  const seat = live ?? at;
  const place = map === undefined || card === undefined ? undefined : seatLayerPickerBesideSeat({ at: seat, card, map, table });
  const most = map === undefined ? undefined : seatLayerPickerBesideSeatRoom(seat, map, table);
  const room = most === undefined ? undefined : Math.floor(Math.min(most, window.height * windowShare));
  return <View
    onLayout={(event) => { const next = extent(event); setMap((current) => kept(next, current)); }}
    pointerEvents="box-none"
    // A seat's place is counted from the left in either reading direction.
    style={[StyleSheet.absoluteFill, seatLayerPickerDrawnShape]}
    testID="seatLayerBesideSeat"
  >
    <View
      onLayout={(event) => { const next = extent(event); setCard((current) => kept(next, current)); }}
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

/** Read while the event is heard: React takes an event back before a state is worked out from it. */
function extent(event: LayoutChangeEvent): Extent {
  const { height, width } = event.nativeEvent.layout;
  return { height, width };
}

/** The new extent, or the current one where it says nothing new. */
function kept(next: Extent, current: Extent | undefined): Extent | undefined {
  if (!(next.width > 0) || !(next.height > 0)) return current;
  return current !== undefined && Math.abs(current.width - next.width) < .5 && Math.abs(current.height - next.height) < .5
    ? current : next;
}

const styles = StyleSheet.create({ card: { position: 'absolute' } });
