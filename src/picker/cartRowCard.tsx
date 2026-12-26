import React, { type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type TextStyle } from 'react-native';

import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import {
  SeatLayerCartAction, seatLayerCartCardBox, SeatLayerCartCardNotes, seatLayerCartDashed, SeatLayerCartHairline,
  SeatLayerCartMark,
  type SeatLayerCartCardSlots,
} from './cartCardParts';
import { SeatLayerCartAmount, SeatLayerCartText } from './cartFacts';
import { SeatLayerCartPlaceView } from './cartPlace';
import { seatLayerCartPriceSets } from './cartRows';
import type { SeatLayerCartTicket } from './cartTickets';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerOfferInk, SeatLayerOfferMark } from './offerMark';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * THE SEATS OF ONE ROW ON ONE CARD (spec §3.10.2).
 *
 *     215 · Row 28                         4 × €80
 *     ( • 5 × ) ( • 6 × ) ( • 10 × ) ( • 11 × )
 *
 *     215 · Row 28 · 3 seats
 *     ( • 5 × ) ( • 6 × )                  2 × €80
 *     ( • 12 × )                               €60
 *
 * The heading says the section and the row once, and each seat is its number
 * with a × of its own. Where a seat has more to say, a note or a view to open,
 * the row lists its seats one under the other instead, each with its price.
 */

type Theme = SeatLayerPickerThemeData;

const { opacity, size } = seatLayerPickerTokens;

/** How far a chip's touch target reaches past the chip, on every side. */
const overhang = (size.minimumHitTarget - size.cartChipHeight) / 2;
/** Over and under the words of one seat's line: with a line of them it is as high as a touch target. */
const linePadY = (size.minimumHitTarget - size.cartLineHeight) / 2;

/** A line that ends in a price. A price longer than half of it stands under what it is about, at the end. */
const priced = { columnGap: size.cartCardMarkGap, flexDirection: 'row', flexWrap: 'wrap', paddingEnd: size.cartCardPadX } as const;
const beforePrice = { flexBasis: '50%', flexGrow: 1, flexShrink: 1 } as const;

interface SeatParts {
  readonly removing: boolean;
  readonly slots: SeatLayerCartCardSlots;
  readonly theme: Theme;
  readonly ticket: SeatLayerCartTicket;
  readonly onLocate: (() => void) | undefined;
  readonly onPress: (() => void) | undefined;
  readonly onRemove: (() => void) | undefined;
}

export function SeatLayerCartRowCard({
  arriving, countText, hasGone, isRemoving, locateLabel, onClosed, onLocate, onPress, onRemove, slots, theme, tickets,
}: Readonly<{
  /** Puts the arrival of a new seat around what is drawn of it. */
  arriving: (ticket: SeatLayerCartTicket, drawn: ReactNode) => ReactNode;
  /** "3 seats". */
  countText: string;
  /** Whether a seat has gone from the cart, and only its place is left. */
  hasGone: (ticket: SeatLayerCartTicket) => boolean;
  isRemoving: (ticket: SeatLayerCartTicket) => boolean;
  locateLabel: string;
  /** The place of a seat that has gone has closed. */
  onClosed: (ticket: SeatLayerCartTicket) => void;
  /** What a seat's eye, its number and its × do; none where there is nothing to do. */
  onLocate: (ticket: SeatLayerCartTicket) => (() => void) | undefined;
  onPress: (ticket: SeatLayerCartTicket) => (() => void) | undefined;
  onRemove: (ticket: SeatLayerCartTicket) => (() => void) | undefined;
  slots: SeatLayerCartCardSlots;
  theme: Theme;
  /** The seats of one row, in their order. */
  tickets: readonly SeatLayerCartTicket[];
}>): React.ReactElement {
  const first = tickets[0]!;
  const isHere = (ticket: SeatLayerCartTicket) => !hasGone(ticket);
  const listed = seatLayerCartRowIsListed(tickets.filter(isHere), onLocate);
  const sets = listed ? [] : seatLayerCartPriceSets(tickets, (ticket) =>
    JSON.stringify([ticket.amountText, ticket.type, ticket.line.offer?.name ?? null])).filter((set) => set.some(isHere));
  // "4 × €80" beside the row has counted its seats already.
  const counted = sets.length === 1 && first.amountText !== '';
  const parts = (ticket: SeatLayerCartTicket): SeatParts => ({
    onLocate: onLocate(ticket), onPress: onPress(ticket), onRemove: onRemove(ticket),
    removing: hasGone(ticket) || isRemoving(ticket), slots, theme, ticket,
  });
  const placed = (ticket: SeatLayerCartTicket, across: boolean, drawn: ReactNode) => (
    <SeatLayerCartPlaceView across={across} gone={hasGone(ticket)} key={ticket.seat} onClosed={() => onClosed(ticket)}>
      {arriving(ticket, drawn)}
    </SeatLayerCartPlaceView>
  );
  return (
    <View
      accessible={false}
      testID="seatlayer-cart-row"
      style={[{
        ...seatLayerCartCardBox(theme, first.held),
        paddingStart: size.cartCardPadX,
        paddingTop: size.cartRowPadY,
      }, slots.cartCardContainer]}
    >
      <View
        accessible
        accessibilityLabel={`${first.section} · ${first.row}, ${countText}`}
        accessibilityRole="text"
        style={{ ...priced, marginBottom: size.cartRowGap }}
        testID="seatlayer-cart-row-head"
      >
        <View accessible={false} style={beforePrice}>
          <SeatLayerCartText
            facts={[first.facts[0]!, ...(counted ? [] : [{ value: '', word: countText }])]}
            name={first.section}
            plain
            slot={slots.cartCardText}
            theme={theme}
          />
        </View>
        {counted ? <SetPrice set={sets[0]!.filter(isHere)} slot={slots.cartCardText} theme={theme} /> : null}
      </View>
      {listed
        ? tickets.map((ticket) => placed(ticket, false, <SeatLine {...parts(ticket)} locateLabel={locateLabel} />))
        : sets.map((set) => (
          <View key={set[0]!.seat} style={{ ...priced, alignItems: 'center' }}>
            <View style={{ ...beforePrice, columnGap: size.cartChipGap - overhang, flexDirection: 'row', flexWrap: 'wrap' }}>
              {set.map((ticket) => placed(ticket, true, <SeatChip {...parts(ticket)} />))}
            </View>
            {sets.length > 1 ? <SetPrice set={set.filter(isHere)} slot={slots.cartCardText} theme={theme} /> : null}
          </View>
        ))}
      {/* The row of targets is taller than the chips by this much on each side,
          and the card ends as far under the chips as it starts above its heading. */}
      {listed ? null : <View style={{ height: size.cartRowPadY - overhang }} />}
    </View>
  );
}

/** Whether a row with these seats lists them, for one that has more to say. */
export function seatLayerCartRowIsListed(
  seats: readonly SeatLayerCartTicket[],
  onLocate: (ticket: SeatLayerCartTicket) => (() => void) | undefined,
): boolean {
  return seats.some((ticket) => ticket.notes.length > 0 || onLocate(ticket) !== undefined);
}

/** "4 × €80", with the ticket type before it and the offer's mark behind. */
function SetPrice({ set, slot, theme }: Readonly<{
  set: readonly SeatLayerCartTicket[];
  slot: StyleProp<TextStyle>;
  theme: Theme;
}>): React.ReactElement {
  const { amountText, line, type } = set[0]!;
  return (
    <View accessible={false} style={{ alignItems: 'center', flexDirection: 'row', gap: 4, marginStart: 'auto', maxWidth: '100%' }}>
      <SeatLayerCartAmount
        lead={type}
        slot={slot}
        text={set.length > 1 && line.total !== null && line.total > 0 && amountText !== ''
          ? `${set.length} × ${amountText}` : amountText}
        theme={theme}
      />
      {line.offer?.name
        ? <SeatLayerOfferMark color={seatLayerOfferInk(theme)} earlyBird={line.offer.earlyBird} theme={theme} />
        : null}
    </View>
  );
}

/**
 * One seat as a chip: its colour, its number and its ×.
 *
 * The chip is lower than a touch target, and the target reaches past it on every
 * side. The number's half is wide enough for a finger as well, so that a press
 * meant for the number does not land on the ×.
 */
function SeatChip({ onPress, onRemove, removing, slots, theme, ticket }: SeatParts): React.ReactElement {
  return (
    <View
      accessible={false}
      style={{
        flexDirection: 'row',
        minHeight: size.minimumHitTarget,
        minWidth: size.cartChipMinWidth + overhang,
        opacity: removing ? opacity.removing : 1,
      }}
      testID={removing ? 'seatlayer-cart-seat-removing' : 'seatlayer-cart-seat'}
    >
      <View pointerEvents="none" style={{
        borderColor: theme.colors.divider,
        borderRadius: size.cartChipHeight / 2,
        borderWidth: seatLayerPickerLineWidth,
        ...(ticket.unheld ? seatLayerCartDashed(theme) : {}),
        bottom: overhang,
        end: overhang,
        position: 'absolute',
        start: 0,
        top: overhang,
      }} />
      <Pressable
        accessible
        accessibilityLabel={ticket.spoken}
        accessibilityRole={onPress ? 'button' : 'text'}
        disabled={onPress === undefined}
        onPress={onPress}
        style={{ alignItems: 'center', flexDirection: 'row', flexGrow: 1, gap: 6, paddingEnd: onRemove ? 0 : 11 + overhang, paddingStart: 11 }}
        testID="seatlayer-cart-seat-face"
      >
        <SeatLayerCartMark color={ticket.categoryColor} held={ticket.held} theme={theme} />
        <SeatLayerCartText name={ticket.seat} slot={slots.cartCardText} theme={theme} />
      </Pressable>
      {onRemove
        ? (
          <SeatLayerCartAction
            disabled={removing}
            glyph="close"
            iconSize={size.cartChipIconSize}
            id="seatlayer-cart-card-remove"
            label={ticket.removeLabel}
            onPress={onRemove}
            slots={slots}
            theme={theme}
          />
        )
        : null}
    </View>
  );
}

/**
 * One seat as a line of its row's card, under a hairline: its number, its price
 * and its actions, and what the organizer said about it.
 */
function SeatLine({ locateLabel, onLocate, onPress, onRemove, removing, slots, theme, ticket }: SeatParts & Readonly<{
  locateLabel: string;
}>): React.ReactElement {
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  const lineHeight = seatLayerPickerScaledExtent(size.cartLineHeight, clamp);
  return (
    <View
      accessible={false}
      style={{ opacity: removing ? opacity.removing : 1 }}
      testID={removing ? 'seatlayer-cart-seat-removing' : 'seatlayer-cart-seat'}
    >
      <SeatLayerCartHairline dashed={ticket.unheld} theme={theme} />
      <View style={{ flexDirection: 'row' }}>
        <Pressable
          accessible
          accessibilityLabel={ticket.spoken}
          accessibilityRole={onPress ? 'button' : 'text'}
          disabled={onPress === undefined}
          onPress={onPress}
          style={{ flex: 1, flexDirection: 'row', gap: size.cartCardMarkGap, paddingVertical: linePadY }}
          testID="seatlayer-cart-seat-face"
        >
          <View style={{ height: lineHeight, justifyContent: 'center' }}>
            <SeatLayerCartMark color={ticket.categoryColor} held={ticket.held} theme={theme} />
          </View>
          <View accessible={false} style={{ flex: 1, gap: size.cartNoteGap }}>
            <SeatLayerCartText
              facts={ticket.facts.slice(1)}
              offer={ticket.line.offer}
              slot={slots.cartCardText}
              theme={theme}
            />
            {ticket.notes.length > 0
              ? <SeatLayerCartCardNotes divided={false} notes={ticket.notes} theme={theme} />
              : null}
          </View>
          <SeatLayerCartAmount slot={slots.cartCardText} text={ticket.amountText} theme={theme} />
        </Pressable>
        {/* Beside the seat's number, whatever stands under it. */}
        <View style={{ alignItems: 'center', flexDirection: 'row', height: Math.max(size.minimumHitTarget, lineHeight + 2 * linePadY) }}>
          {onLocate === undefined && onRemove === undefined ? <View style={{ width: size.cartCardPadX }} /> : null}
          {onLocate
            ? (
              <SeatLayerCartAction
                glyph="eye"
                id="seatlayer-cart-card-locate"
                label={locateLabel}
                onPress={onLocate}
                slots={slots}
                theme={theme}
              />
            )
            : null}
          {onRemove
            ? (
              <SeatLayerCartAction
                disabled={removing}
                glyph="close"
                id="seatlayer-cart-card-remove"
                label={ticket.removeLabel}
                onPress={onRemove}
                slots={slots}
                theme={theme}
              />
            )
            : null}
        </View>
      </View>
    </View>
  );
}
