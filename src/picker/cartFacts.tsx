import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import type { CategoryTier, SeatLayerPriceOffer } from '../types';
import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBold } from './boldText';
import type { SeatLayerTicketLine } from './cartLines';
import { SeatLayerCartCellCrossFade } from './cartRowMotion';
import {
  seatLayerNameWithWord, seatLayerPickerWordInSentence, seatLayerRowWord, seatLayerTableName,
} from './confirmCardIdentity';
import { seatLayerPickerLineEnd, seatLayerPickerLineInOrder, seatLayerPickerLineStart } from './drawnShape';
import { normalizeSeatLayerPickerRowLabel } from './format';
import type { SeatLayerPickerCartLine, SeatLayerPickerSelectedSeat } from './models';
import { seatLayerOfferInk, SeatLayerOfferMark } from './offerMark';
import type { SeatLayerPickerSuite } from './suites';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

const { size, type } = seatLayerPickerTokens;

type Translator = (key: string, options?: { count?: number; values?: Record<string, string | number> }) => string;

/**
 * One fact about a ticket: the word that says what it is, and its value, "Row"
 * and "D". Either may be empty: "2 tickets" is all word, a bare label all value.
 */
export interface SeatLayerCartCardFact {
  readonly word: string;
  readonly value: string;
}

/** Between two facts; a line breaks after the dot, never before it. */
const separator = '\u00a0\u00b7 ';

/** How a fact is written and read out: "Row D". */
export function seatLayerCartFactText(fact: SeatLayerCartCardFact): string {
  return [fact.word, fact.value].filter(Boolean).join(' ');
}

/** A table booked as one: it has a name of its own instead of a row and a seat. */
function isWholeTable(line: SeatLayerTicketLine<SeatLayerPickerCartLine>): boolean {
  return wholeTable(line.item, line.selection as Readonly<SeatLayerPickerSelectedSeat> | null);
}

function wholeTable(
  item: SeatLayerPickerCartLine, seat: Readonly<SeatLayerPickerSelectedSeat> | null | undefined,
): boolean {
  return item.objectType === 'table' && clean(seat?.bookingMode) !== '';
}

/** "Table 7" for a table booked as one; undefined for every other ticket. */
export function seatLayerCartTableName(
  item: SeatLayerPickerCartLine,
  seat: Readonly<SeatLayerPickerSelectedSeat> | null | undefined,
  translate: Translator,
): string | undefined {
  if (!wholeTable(item, seat)) return undefined;
  return seatLayerTableName(clean(item.rowLabel) || clean(seat?.rowLabel) || clean(item.displayLabel) ||
    clean(seat?.displayLabel) || clean(item.label), translate);
}

/** The place that a cart card names: the section, or the name of what is sold whole. */
export function seatLayerCartCardName(
  line: SeatLayerTicketLine<SeatLayerPickerCartLine>,
  suite: SeatLayerPickerSuite | undefined,
  translate: Translator,
): string {
  if (suite !== undefined) return suite.name;
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  const table = seatLayerCartTableName(line.item, seat, translate);
  if (table !== undefined) return table;
  // A standing area is a place of its own, and the line names it.
  if (line.item.objectType === 'ga') return clean(line.item.displayLabel) || clean(line.item.label) || line.section;
  return line.section;
}

/**
 * What the card of a line says after its name.
 *
 * A seat says its row and its number, a table its guests, a whole suite the
 * page's own words, a standing area how many tickets it holds. The ticket type
 * follows where the buyer had one to choose. The category is left out: its
 * colour leads the card.
 */
export function seatLayerCartFacts(
  line: SeatLayerTicketLine<SeatLayerPickerCartLine>,
  suite: SeatLayerPickerSuite | undefined,
  sectionId: string | undefined,
  translate: Translator,
  /** The ticket types of the line's category, for a line without a seat of its own. */
  tiers?: readonly CategoryTier[],
): readonly SeatLayerCartCardFact[] {
  const inSentence = (key: string) => seatLayerPickerWordInSentence(translate(key));
  if (suite !== undefined) {
    return [suite.guestsText || `${inSentence('guestsWord')} ${suite.guests}`, suite.kindText]
      .filter(Boolean).map((word) => ({ value: '', word }));
  }
  const { item } = line;
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  const facts: SeatLayerCartCardFact[] = [];
  if (item.objectType === 'ga') {
    facts.push({ value: '', word: translate('ticketCount', { count: line.quantity, values: { count: line.quantity } }) });
  } else if (isWholeTable(line)) {
    facts.push({ value: '', word: translate('guestCount', { count: line.quantity, values: { count: line.quantity } }) });
  } else {
    const row = normalizeSeatLayerPickerRowLabel(line.rowLabel, line.section, sectionId);
    if (row) {
      const word = seatLayerRowWord({ objectType: item.objectType, ...seat }, translate);
      const named = seatLayerNameWithWord(word, row);
      facts.push({ value: named.slice(word.length + 1), word: named.slice(0, word.length) });
    }
    // A label that is not a seat number stands without the word for a seat, and
    // not at all where the card is named after it.
    const numbered = clean(item.seatNumber) !== '' || clean(seat?.seatNumber) !== '';
    if (line.seatLabel && (numbered || line.seatLabel !== line.section)) {
      facts.push({
        value: line.seatLabel,
        word: numbered ? inSentence(item.objectType === 'booth' ? 'placeWord' : 'seatWord') : '',
      });
    }
  }
  const tier = chosenTier(item, seat, tiers);
  if (tier) facts.push({ value: '', word: tier });
  return facts;
}

/** The name of the ticket type, where there was more than one to choose from. */
function chosenTier(
  item: SeatLayerPickerCartLine,
  seat: Readonly<SeatLayerPickerSelectedSeat> | null,
  known: readonly CategoryTier[] = [],
): string {
  const tiers: readonly CategoryTier[] = seat?.tiers ?? known;
  if (tiers.length < 2) return '';
  const id = item.tierId ?? seat?.tierId;
  return clean(tiers.find((tier) => tier.id === id)?.name);
}

/**
 * What a card says, as one run of text: "**Stalls B** · Row **D** · Seat **4**".
 *
 * The words are quiet, and the place and the values are in the ink. A text too
 * long for its card wraps between two facts, and nothing is cut.
 */
export function SeatLayerCartText({ facts = [], name = '', nodeID, offer, plain = false, slot, theme }: Readonly<{
  facts?: readonly SeatLayerCartCardFact[];
  /** The place, or nothing for a seat whose card has named it already. */
  name?: string;
  nodeID?: string;
  /** The offer that sets the price: its mark stands after the name, or after the facts where there is none. */
  offer?: Readonly<SeatLayerPriceOffer> | null;
  /** Whether the words are in the ink too, as the heading of a row's card. */
  plain?: boolean;
  slot?: StyleProp<TextStyle>;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const ink = {
    color: theme.colors.text,
    fontWeight: seatLayerPickerBold(type.cartValue.weight),
  };
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  // A section named in Latin letters does not turn an Arabic line around.
  const whole = [name, ...facts.map(seatLayerCartFactText)].join(separator);
  const order = seatLayerPickerLineInOrder(whole).slice(0, -whole.length);
  const said = (text: string, style: TextStyle | undefined) =>
    style === undefined ? text : <Text maxFontSizeMultiplier={clamp} style={style}>{text}</Text>;
  const mark = offer?.name
    ? <>{'\u00a0'}<View style={offerMarkRoom(clamp)}>
      <SeatLayerOfferMark color={seatLayerOfferInk(theme)} earlyBird={offer.earlyBird} theme={theme} />
    </View></>
    : null;
  return (
    <SeatLayerCartCellCrossFade token={whole}>
      <Text
        accessible={false}
        maxFontSizeMultiplier={clamp}
        style={[{
          ...seatLayerPickerLineStart,
          color: theme.colors.mutedText,
          fontFamily: theme.fontFamily,
          fontSize: type.cartText.size,
          fontVariant: ['tabular-nums'],
          fontWeight: seatLayerPickerBold(type.cartText.weight),
          ...seatLayerCartLineHeight(slot),
        }, slot]}
        testID={nodeID}
      >
        {order}{name === '' ? null : said(name, ink)}
        {name === '' ? null : mark}
        {facts.map((fact, index) => (
          <React.Fragment key={index}>
            {index === 0 && name === '' ? null : separator}
            {fact.word === '' ? null
              : said(fact.value === '' ? fact.word : keptTogether(`${fact.word} `), plain ? ink : undefined)}
            {fact.value === '' ? null : said(fact.value, ink)}
          </React.Fragment>
        ))}
        {name === '' ? mark : null}
      </Text>
    </SeatLayerCartCellCrossFade>
  );
}

/** The price at the end of a line. It is never cut: a ticket type before it wraps above it. */
export function SeatLayerCartAmount({ lead = '', slot, text, theme }: Readonly<{
  /** The ticket type of the seats that cost it. */
  lead?: string;
  slot?: StyleProp<TextStyle>;
  text: string;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const amount = keptTogether(text);
  return (
    <SeatLayerCartCellCrossFade atEnd style={{ flexShrink: 1 }} token={`${lead} ${text}`}>
      <Text
        accessible={false}
        maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
        numberOfLines={lead === '' ? 1 : undefined}
        style={[{
          ...seatLayerPickerLineEnd,
          color: theme.colors.text,
          fontFamily: theme.fontFamily,
          fontSize: type.cartAmount.size,
          fontVariant: ['tabular-nums'],
          fontWeight: seatLayerPickerBold(type.cartAmount.weight),
          ...seatLayerCartLineHeight(slot),
        }, slot]}
      >{lead === '' ? amount : `${lead}${separator}${amount}`}</Text>
    </SeatLayerCartCellCrossFade>
  );
}

/** Half the height of a capital, as a part of the letter size. */
const halfCapital = 0.36;
/**
 * A view in a line of text stands on the line; this puts the mark in the middle
 * of the letters beside it, which grow with the text size where the mark does not.
 */
function offerMarkRoom(clamp: number): ViewStyle {
  const middle = seatLayerPickerScaledExtent(type.cartText.size * halfCapital, clamp);
  return { transform: [{ translateY: size.offerMarkSize / 2 - middle }] };
}

/** A line's height belongs to the picker's own type size, not to one an app sets. */
function seatLayerCartLineHeight(slot: StyleProp<TextStyle>): { lineHeight?: number } {
  return (StyleSheet.flatten(slot) as TextStyle | undefined)?.fontSize === undefined ? { lineHeight: size.cartLineHeight } : {};
}

/** A line does not break at any of these spaces. */
function keptTogether(text: string): string {
  return text.replace(/ /gu, '\u00a0');
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
