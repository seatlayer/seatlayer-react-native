import { createContext } from 'react';

import { seatLayerPickerTokens } from './tokens.g';

/** §3.8.2 — how tall a seat card may be, and what gives way where it is short of room. */

const size = seatLayerPickerTokens.size;

/** What a card always leaves of the picker over it. */
const clearOverWords = 72;
/** What a card with a view on top leaves for the seat it asks about: two hit targets. */
const clearOverView = size.minimumHitTarget * 2;

export interface SeatLayerPickerCardRoom {
  /** All the height there is. */
  readonly most: number;
  /** The most height of a card. */
  readonly words: number;
  /** The height past which a card with a view on top hides the seat it asks about. */
  readonly withView: number;
}

/**
 * The room for a card in an area `area` tall, which it stands `rest` above the
 * foot of. `top` is the chrome at the area's top.
 */
export function seatLayerPickerCardRoom({ area, rest = 0, top }: Readonly<{
  area: number; rest?: number; top: number;
}>): SeatLayerPickerCardRoom | undefined {
  if (!(area > 0)) return undefined;
  const over = area - Math.max(0, rest);
  return Object.freeze({
    most: Math.max(0, over),
    withView: Math.max(0, over - Math.max(0, top) - clearOverView),
    words: Math.max(0, over - clearOverWords),
  });
}

/** Where a layout stands its cards. Without one a card floats, and takes a share of the window. */
export interface SeatLayerPickerCardPlace {
  /** On the foot of the screen itself, from side to side, over the cart. */
  readonly docked: boolean;
  readonly room?: SeatLayerPickerCardRoom;
  /** Room at the foot of the screen that nothing may be pressed in. */
  readonly bottom?: number;
}

export const SeatLayerPickerCardPlaceContext = createContext<SeatLayerPickerCardPlace | undefined>(undefined);

/**
 * How tall the view is on a card that may be `room` tall and says `words` over
 * a foot of `foot`: `height` where there is room, less where there is less, and
 * 0 under `size.confirmViewMinHeight`. The words come first.
 */
export function seatLayerPickerCardViewHeight({ foot, height, room, viewRoom, words }: Readonly<{
  foot: number; height: number; room: number; viewRoom: number; words: number;
}>): number {
  const over = Math.min(room, viewRoom) - foot - words;
  return over < Math.min(height, size.confirmViewMinHeight) ? 0 : Math.min(over, height);
}

/** How far the band under a card reaches up a map that ends `under` over the screen's foot. */
export function seatLayerPickerCardBand({ card, map, under }: Readonly<{
  card: number; map: number; under: number;
}>): number {
  const covered = card - under;
  return covered <= 0 || !(map > 0) ? 0 : Math.min(covered, map);
}

/** Daylight between a message and what it stands over. */
const messageRise = 14;
/** The least room a message needs over itself on the map. */
const messageRoom = size.minimumHitTarget;

/**
 * How far over the foot of a map `map` tall a message stands: over the chrome
 * there, and over the card that covers `band` of it. Where that would push it
 * against the map's top, it stays where it is without a card.
 *
 * `button` is how far the level button in the corner reaches over that foot: a
 * message on a phone is as wide as the map, and would cover its words.
 */
export function seatLayerPickerToastLift({ band, button = 0, chrome, map }: Readonly<{
  band: number; button?: number; chrome: number; map: number;
}>): number {
  const own = button > 0 ? button + size.mapAnchorGap : Math.max(0, chrome) + messageRise;
  const over = band > 0 ? band + size.confirmCardSeatGap + messageRise : 0;
  return over > own && map - over >= messageRoom ? over : own;
}
