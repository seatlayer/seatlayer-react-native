import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import type { CategoryTier } from '../types';
import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBold } from './boldText';
import type { SeatLayerTicketLine } from './cartLines';
import { seatLayerPickerWordInSentence } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { normalizeSeatLayerPickerRowLabel } from './format';
import type { SeatLayerPickerCartLine, SeatLayerPickerSelectedSeat } from './models';
import type { SeatLayerPickerSuite } from './suites';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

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
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  return line.item.objectType === 'table' && clean(seat?.bookingMode) !== '';
}

/** The first line of a cart card: the section, or the name of what is sold whole. */
export function seatLayerCartCardName(
  line: SeatLayerTicketLine<SeatLayerPickerCartLine>,
  suite: SeatLayerPickerSuite | undefined,
  translate: Translator,
): string {
  if (suite !== undefined) return suite.name;
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  if (isWholeTable(line)) {
    const name = clean(line.item.rowLabel) || clean(seat?.rowLabel) || clean(line.item.displayLabel) ||
      clean(seat?.displayLabel) || clean(line.item.label);
    return `${seatLayerPickerWordInSentence(translate('tableWord'))} ${name}`;
  }
  // A standing area is a place of its own, and the line names it.
  if (line.item.objectType === 'ga') return clean(line.item.displayLabel) || clean(line.item.label) || line.section;
  return line.section;
}

/**
 * What the card of a line says under its name.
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
    facts.push({ value: String(line.quantity), word: inSentence('guestsWord') });
  } else {
    const row = normalizeSeatLayerPickerRowLabel(line.rowLabel, line.section, sectionId);
    if (row) {
      facts.push({ value: row, word: clean(seat?.displayType) || clean(seat?.rowType) || inSentence('rowWord') });
    }
    if (line.seatLabel && line.seatLabel !== line.section) {
      // A label that is not a seat number stands without the word for a seat.
      const numbered = clean(item.seatNumber) !== '' || clean(seat?.seatNumber) !== '';
      facts.push({
        value: line.seatLabel,
        word: numbered ? inSentence(item.objectType === 'booth' ? 'placeWord' : 'seatWord') : '',
      });
    }
  }
  const tier = chosenTier(item, seat);
  if (tier) facts.push({ value: '', word: tier });
  return facts;
}

/** The name of the ticket type, where there was more than one to choose from. */
function chosenTier(
  item: SeatLayerPickerCartLine,
  seat: Readonly<SeatLayerPickerSelectedSeat> | null,
): string {
  const tiers: readonly CategoryTier[] = seat?.tiers ?? [];
  if (tiers.length < 2) return '';
  const id = item.tierId ?? seat?.tierId;
  return clean(tiers.find((tier) => tier.id === id)?.name);
}

/**
 * The facts as one line of words: the words quiet, the values in the ink.
 *
 * A line too long for its card wraps between two facts, and nothing is cut.
 */
export function SeatLayerCartFactsLine({ facts, nodeID, slot, theme }: Readonly<{
  facts: readonly SeatLayerCartCardFact[];
  nodeID?: string;
  slot?: StyleProp<TextStyle>;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const value = {
    color: theme.colors.text,
    fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartCardValue.weight),
  };
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  return (
    <Text
      accessible={false}
      maxFontSizeMultiplier={clamp}
      style={[{
        ...seatLayerPickerLineStart,
        color: theme.colors.mutedText,
        fontFamily: theme.fontFamily,
        fontSize: seatLayerPickerTokens.type.cartCardPosition.size,
        fontVariant: ['tabular-nums'],
        fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartCardPosition.weight),
        ...seatLayerCartLineHeight(seatLayerPickerTokens.size.cartFactLineHeight, slot),
      }, slot]}
      testID={nodeID}
    >
      {facts.map((fact, index) => (
        <React.Fragment key={index}>
          {index === 0 ? '' : separator}
          {fact.word === '' ? '' : fact.value === '' ? fact.word : keptTogether(`${fact.word} `)}
          {fact.value === '' ? null : <Text maxFontSizeMultiplier={clamp} style={value}>{fact.value}</Text>}
        </React.Fragment>
      ))}
    </Text>
  );
}

/** A line's height belongs to the picker's own type size, not to one an app sets. */
export function seatLayerCartLineHeight(height: number, slot: StyleProp<TextStyle>): { lineHeight?: number } {
  return (StyleSheet.flatten(slot) as TextStyle | undefined)?.fontSize === undefined ? { lineHeight: height } : {};
}

/** A line does not break at any of these spaces. */
function keptTogether(text: string): string {
  return text.replace(/ /gu, '\u00a0');
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
