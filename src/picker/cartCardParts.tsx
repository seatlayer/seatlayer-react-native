import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBold } from './boldText';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerLineStart } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerSeatNoteSpoken, type SeatLayerPickerSeatNote } from './seatNotes';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

/**
 * The parts that a ticket has on a card of its own and on the card of its row
 * (spec §3.10.2): the box, the colour, the two buttons, what the organizer said,
 * and what a screen reader says.
 */

type Theme = SeatLayerPickerThemeData;

const size = seatLayerPickerTokens.size;

export interface SeatLayerCartCardSlots {
  readonly cartCardContainer?: StyleProp<ViewStyle>;
  readonly cartCardText?: StyleProp<TextStyle>;
  readonly cartCardActionButton?: StyleProp<ViewStyle>;
  readonly cartCardActionButtonText?: StyleProp<TextStyle>;
}

/**
 * The box of a cart card. Inventory the server has already set aside has a wash
 * of the accent and a warmer edge.
 */
export function seatLayerCartCardBox(theme: Theme, held: boolean, dashed = false): ViewStyle {
  return {
    backgroundColor: held ? seatLayerPickerColorAlpha(theme.colors.accent, .07) : theme.colors.surface,
    borderColor: held ? seatLayerPickerColorAlpha(theme.colors.accent, .45) : theme.colors.divider,
    borderRadius: size.cartCardRadius,
    borderWidth: seatLayerPickerLineWidth,
    ...(dashed ? seatLayerCartDashed(theme) : {}),
  };
}

/** The outline of a ticket that nobody keeps for the buyer yet. */
export const seatLayerCartDashed = (theme: Theme): ViewStyle => ({
  borderColor: theme.colors.mutedText,
  borderStyle: 'dashed',
});

/**
 * The hairline over a seat in its row's list, dashed where nobody keeps the seat
 * yet. One side of a box can't be dashed on iOS, so it is the upper edge of a
 * whole box.
 */
export function SeatLayerCartHairline({ dashed, theme }: Readonly<{ dashed: boolean; theme: Theme }>): React.ReactElement {
  return (
    <View
      style={{
        backgroundColor: dashed ? undefined : theme.colors.divider,
        height: seatLayerPickerLineWidth,
        marginEnd: size.cartCardPadX,
        overflow: 'hidden',
      }}
      testID={dashed ? 'seatlayer-cart-seat-line-dashed' : 'seatlayer-cart-seat-line'}
    >
      {dashed
        ? <View style={{ borderWidth: seatLayerPickerLineWidth, height: 3 * seatLayerPickerLineWidth, ...seatLayerCartDashed(theme) }} />
        : null}
    </View>
  );
}

/**
 * What the organizer said about the seat, said ONCE and in WORDS, under a
 * hairline of the divider inside the card.
 *
 * No plate, no ground and no icon: the card is already a bordered ticket, and
 * the column is narrow enough that a plate's padding wrapped "Restricted view"
 * onto two lines. THE GLYPH ROWS BELONG TO THE SEAT CARD (§3.8), not here.
 */
export function SeatLayerCartCardNotes({ divided = true, notes, theme }: Readonly<{
  /** Whether a hairline parts them from the line above. */
  divided?: boolean;
  notes: readonly SeatLayerPickerSeatNote[];
  theme: Theme;
}>): React.ReactElement {
  return (
    <View
      accessible={false}
      testID="seatlayer-cart-card-notes"
      style={divided ? {
        // The rule is as wide as the notes under it, not as wide as the card:
        // a hairline spanning the whole column read as a divider cutting the
        // ticket in two rather than as a footnote's own rule.
        alignSelf: 'flex-start',
        borderTopColor: theme.colors.divider,
        borderTopWidth: seatLayerPickerLineWidth,
        paddingTop: size.cartNotePadTop,
      } : undefined}
    >
      {notes.map((note, index) => (
        <Text
          accessible={false}
          key={note.key}
          maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
          style={{
            ...seatLayerPickerLineStart,
            color: theme.colors.mutedText,
            fontFamily: theme.fontFamily,
            fontSize: seatLayerPickerTokens.type.cartNoteText.size,
            fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartNoteText.weight),
            marginTop: index === 0 ? 0 : size.cartNoteGap,
          }}
        >
          <Text
            maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
            style={{
              color: theme.colors.text,
              fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartNoteTitle.weight),
            }}
          >{note.title}</Text>
          {note.note === undefined ? '' : ` ${note.note}`}
        </Text>
      ))}
    </View>
  );
}

/** The whole card, as it is read out. */
export function seatLayerCartCardSpokenLabel(parts: Readonly<{
  categoryLabel?: string;
  identity: string;
  amountText: string;
  /** The ticket offer that sets the price. */
  offerName?: string;
  notes: readonly SeatLayerPickerSeatNote[];
}>): string {
  return [
    parts.categoryLabel,
    parts.identity,
    parts.offerName,
    parts.amountText,
    ...parts.notes.map(seatLayerPickerSeatNoteSpoken),
  ].filter((part): part is string => typeof part === 'string' && part.length > 0).join(', ');
}

/** One of a ticket's two buttons: the glyph stays small, the target does not. */
export function SeatLayerCartAction({ disabled = false, glyph, iconSize = size.cartActionIconSize, id, label, onPress, slots, theme }: Readonly<{
  disabled?: boolean;
  glyph: 'close' | 'eye';
  iconSize?: number;
  /** Not named `testID`: a composite carrying one is found before its host. */
  id: string;
  label: string;
  onPress: () => void;
  slots: SeatLayerCartCardSlots;
  theme: Theme;
}>): React.ReactElement {
  const target = size.minimumHitTarget;
  const ink = glyph === 'close' ? StyleSheet.flatten(slots.cartCardActionButtonText) as TextStyle | undefined : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={id}
      style={{ height: target, width: target }}
    >
      <View
        accessible={false}
        style={[{
          alignItems: 'center', borderRadius: 8, height: target, justifyContent: 'center', width: target,
        }, slots.cartCardActionButton]}
      >
        <SeatLayerPickerUiGlyph
          color={typeof ink?.color === 'string' ? ink.color : theme.colors.mutedText}
          name={glyph}
          size={ink?.fontSize ?? iconSize}
        />
      </View>
    </Pressable>
  );
}

/** "Change", behind the guests of a table: a small outlined button in a whole target. */
export function SeatLayerCartChange({ disabled, label, onPress, theme, words }: Readonly<{
  disabled: boolean;
  label: string;
  onPress: () => void;
  theme: Theme;
  words: string;
}>): React.ReactElement {
  const { cartText } = seatLayerPickerTokens.type;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ justifyContent: 'center', minHeight: size.minimumHitTarget, paddingHorizontal: changePad }}
      testID="seatlayer-cart-card-change"
    >
      <View style={{ borderColor: theme.colors.divider, borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 }}>
        <Text
          maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
          style={{
            color: theme.colors.text, fontFamily: theme.fontFamily, fontSize: cartText.size - 1, fontWeight: seatLayerPickerBold(600),
          }}
        >{words}</Text>
      </View>
    </Pressable>
  );
}

/** The room beside "Change", which takes a press as well. */
const changePad = 7;

/** How wide the two marks at the head of a card are drawn. */
const dotSize = 9;
const lockSize = 17;
export const seatLayerCartMarkWidth = (held: boolean): number => held ? lockSize : dotSize;

/**
 * What stands at the head of a card: the category colour, or the lock of a seat
 * the server has already set aside.
 *
 * A LOCK IS NOT A COLOUR — it is the one state with consequences, so it has a
 * mark that survives being read in greyscale.
 */
export function SeatLayerCartMark({ held, color, theme }: Readonly<{
  held: boolean;
  color: string;
  theme: Theme;
}>): React.ReactElement {
  if (held) {
    return (
      <View accessible={false} testID="seatlayer-cart-held-lock" style={{
        alignItems: 'center',
        backgroundColor: seatLayerPickerColorAlpha(theme.colors.accent, .18),
        borderRadius: lockSize / 2,
        height: lockSize,
        justifyContent: 'center',
        width: lockSize,
      }}>
        {/* DRAWN, never an emoji: the platform paints U+1F512 in its own
            colours, so the one state with consequences arrived as a green and
            yellow picture that neither the accent nor greyscale could reach. */}
        <View style={{
          borderColor: theme.colors.accent,
          borderLeftWidth: 1.3,
          borderRightWidth: 1.3,
          borderTopEndRadius: 2.6,
          borderTopStartRadius: 2.6,
          borderTopWidth: 1.3,
          height: 3.6,
          marginBottom: -0.4,
          width: 5.2,
        }} />
        <View style={{ backgroundColor: theme.colors.accent, borderRadius: 1.4, height: 5, width: 7.6 }} />
      </View>
    );
  }
  // The same hairline the confirm card's band dot carries, for the same reason:
  // a pale category on the panel's own surface is otherwise a disc you cannot
  // find.
  return (
    <View accessible={false} testID="seatlayer-cart-card-dot" style={{
      backgroundColor: color,
      borderColor: seatLayerPickerColorAlpha(theme.colors.text, .22),
      borderRadius: dotSize / 2,
      borderWidth: seatLayerPickerLineWidth,
      height: dotSize,
      width: dotSize,
    }} />
  );
}
