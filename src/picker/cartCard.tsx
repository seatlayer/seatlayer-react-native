import React, { useContext } from 'react';
import { Pressable, View } from 'react-native';

import type { SeatLayerPriceOffer } from '../types';
import {
  SeatLayerCartAction, seatLayerCartCardBox, SeatLayerCartCardNotes, SeatLayerCartChange, SeatLayerCartMark, seatLayerCartMarkWidth,
  type SeatLayerCartCardSlots,
} from './cartCardParts';
import { SeatLayerCartAmount, SeatLayerCartText, type SeatLayerCartCardFact } from './cartFacts';
import { SeatLayerCartSwipedAway } from './cartRowMotion';
import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerSheetLayout } from './sheetLayout';
import type { SeatLayerPickerSeatNote } from './seatNotes';
import type { SeatLayerPickerThemeData } from './theme';

/**
 * ONE TICKET ALONE IN ITS ROW — the same card on every width (spec §3.10.2).
 *
 * One run of words, the place and where in it the ticket is, with the price and
 * the actions at the end. The words wrap between two facts and are never cut.
 * The organizer's notes are a footnote UNDER them — the card is already a
 * bordered ticket, and a tinted band inside one reads as a card inside a card.
 */

type Theme = SeatLayerPickerThemeData;

const size = seatLayerPickerTokens.size;

export interface SeatLayerCartCardProps {
  /** The place name. A long one wraps. */
  readonly name: string;
  /** Where the seat is and what kind it is, already joined, in grey after the name. */
  readonly position: string;
  /**
   * The same in parts, "Row" and "D": the values are drawn in the text colour.
   * They take the place of `position`.
   */
  readonly facts?: readonly SeatLayerCartCardFact[];
  /** Where a whole suite's seats are, on a line of its own. */
  readonly place?: string;
  readonly amountText: string;
  readonly categoryColor: string;
  /** Inventory the server has already set aside: a wash, a warmer edge, a lock. */
  readonly held: boolean;
  /** Chosen after the hold that is running: a dashed edge. */
  readonly unheld?: boolean;
  /** Asked for, not yet answered: drawn at `opacity.removing` and inert. */
  readonly removing: boolean;
  readonly notes: readonly SeatLayerPickerSeatNote[];
  /** The ticket offer that sets the price; its mark stands after the name. */
  readonly offer?: Readonly<SeatLayerPriceOffer> | null;
  readonly theme: Theme;
  readonly slots?: SeatLayerCartCardSlots;
  /** Reads out the whole card; the parts inside are excluded from semantics. */
  readonly accessibilityLabel: string;
  /** Takes the buyer to the seat on the map — the card's face, not its keys. */
  readonly onPress?: (() => void) | undefined;
  readonly onRemove?: (() => void) | undefined;
  readonly removeLabel?: string;
  /** Opens the card of a table, where the buyer says how many guests come. */
  readonly onChange?: (() => void) | undefined;
  /** The words on that button, and what a screen reader calls it. */
  readonly changeWords?: string;
  readonly changeLabel?: string;
  readonly onLocate?: (() => void) | undefined;
  readonly locateLabel?: string;
}

export function SeatLayerCartCard(props: SeatLayerCartCardProps): React.ReactElement {
  const { theme } = props;
  const swipedAway = useContext(SeatLayerCartSwipedAway);
  const slots = props.slots ?? {};
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  const facts = props.facts ?? (props.position ? [{ value: '', word: props.position }] : []);
  const changes = props.onChange !== undefined;
  const amount = <SeatLayerCartAmount slot={slots.cartCardText} text={props.amountText} theme={theme} />;
  return (
    /* THE TICKET IS THE CONTAINER, NOT THE ELEMENT (§4.10). The card reads as
       ONE node — place, position, amount and the organizer's notes in one
       sentence — and the eye and the ✕ stay two buttons of their own. An
       accessible box around the whole row would have folded both of them into
       that sentence and left a buyer using VoiceOver with ink they can see and
       no way to reach, so the name and the press live on the FACE of the card
       and the two keys sit outside it. */
    <View
      accessible={false}
      testID={props.removing ? 'seatlayer-cart-card-removing' : 'seatlayer-cart-card'}
      style={[{
        ...seatLayerCartCardBox(theme, props.held, props.unheld),
        // At least the minimum, with the words in the middle of it.
        justifyContent: 'center',
        // §4.10 — a card is `base × the sheet's clamped scale`.
        minHeight: seatLayerPickerScaledExtent(seatLayerPickerSheetLayout(theme).cartCardMinHeight, clamp),
        // The one beat that says the press landed. It is not a departure — the
        // card is still there — so it fades to a state rather than out. A card
        // swiped away keeps its ink: the red under it would show through.
        opacity: props.removing && !swipedAway ? seatLayerPickerTokens.opacity.removing : 1,
      }, slots.cartCardContainer]}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row' }}>
        <Pressable
          accessible
          accessibilityRole={props.onPress ? 'button' : 'text'}
          accessibilityLabel={props.accessibilityLabel}
          disabled={props.onPress === undefined}
          onPress={props.onPress}
          testID="seatlayer-cart-card-face"
          style={{
            alignItems: 'center',
            ...(changes ? { flexShrink: 1 } : { flex: 1 }),
            flexDirection: 'row',
            gap: size.cartCardMarkGap,
            paddingStart: size.cartCardPadX,
            paddingVertical: size.cartCardPadY,
          }}
        >
          <View style={{ ...(changes ? { flexShrink: 1 } : { flex: 1 }), flexDirection: 'row', gap: size.cartCardMarkGap }}>
            {/* In the middle of the first line, however many the words take. */}
            <View style={{ height: seatLayerPickerScaledExtent(size.cartLineHeight, clamp), justifyContent: 'center' }}>
              <SeatLayerCartMark held={props.held} color={props.categoryColor} theme={theme} />
            </View>
            <View accessible={false} style={changes ? { flexShrink: 1 } : { flex: 1 }}>
              <SeatLayerCartText
                facts={facts}
                name={props.name}
                nodeID="seatlayer-cart-card-words"
                offer={props.offer}
                slot={slots.cartCardText}
                theme={theme}
              />
              {props.place
                ? (
                  <SeatLayerCartText
                    facts={[{ value: '', word: props.place }]}
                    nodeID="seatlayer-cart-card-place"
                    slot={slots.cartCardText}
                    theme={theme}
                  />
                )
                : null}
            </View>
          </View>
          {changes ? null : amount}
        </Pressable>
        {props.onChange === undefined ? null : <>
          <SeatLayerCartChange
            disabled={props.removing} label={props.changeLabel ?? ''} onPress={props.onChange} theme={theme} words={props.changeWords ?? ''}
          />
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'flex-end', flexGrow: 1 }}>{amount}</View>
        </>}
        {props.onLocate === undefined && props.onRemove === undefined ? <View style={{ width: size.cartCardPadX }} /> : null}
        {props.onLocate
          ? (
            <SeatLayerCartAction
              glyph="eye"
              id="seatlayer-cart-card-locate"
              label={props.locateLabel ?? ''}
              onPress={props.onLocate}
              slots={slots}
              theme={theme}
            />
          )
          : null}
        {props.onRemove
          ? (
            <SeatLayerCartAction
              disabled={props.removing}
              glyph="close"
              id="seatlayer-cart-card-remove"
              label={props.removeLabel ?? ''}
              onPress={props.onRemove}
              slots={slots}
              theme={theme}
            />
          )
          : null}
      </View>
      {props.notes.length > 0
        ? (
          <Pressable
            accessible={false}
            disabled={props.onPress === undefined}
            onPress={props.onPress}
            style={{
              paddingBottom: size.cartCardPadY,
              paddingEnd: size.cartCardPadX,
              paddingStart: size.cartCardPadX + seatLayerCartMarkWidth(props.held) + size.cartCardMarkGap,
            }}
          >
            <SeatLayerCartCardNotes notes={props.notes} theme={theme} />
          </Pressable>
        )
        : null}
    </View>
  );
}
