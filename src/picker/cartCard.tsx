import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import type { SeatLayerPriceOffer } from '../types';
import {
  seatLayerCartFactText, seatLayerCartLineHeight, SeatLayerCartFactsLine, type SeatLayerCartCardFact,
} from './cartFacts';
import { SeatLayerCartCellCrossFade } from './cartRowMotion';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerSheetLayout } from './sheetLayout';
import { seatLayerPickerBold } from './boldText';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerOfferInk, SeatLayerOfferMark } from './offerMark';
import { seatLayerPickerSeatNoteSpoken, type SeatLayerPickerSeatNote } from './seatNotes';
import { seatLayerPickerLineStart } from './drawnShape';
import type { SeatLayerPickerThemeData } from './theme';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

/**
 * ONE TICKET, ONE CARD — and the same card on every width (spec §3.10.2).
 *
 * Two lines. The name has the first to itself, so a long one wraps instead of
 * being cut. The second starts under the name and ends in the price and the
 * actions, so the seat's own number is whole too. The organizer's notes are a
 * footnote UNDER those lines — the card is already a bordered ticket, and a
 * tinted band inside one reads as a card inside a card.
 */

type Theme = SeatLayerPickerThemeData;

const size = seatLayerPickerTokens.size;

export interface SeatLayerCartCardSlots {
  readonly cartCardContainer?: StyleProp<ViewStyle>;
  readonly cartCardText?: StyleProp<TextStyle>;
  readonly cartCardActionButton?: StyleProp<ViewStyle>;
  readonly cartCardActionButtonText?: StyleProp<TextStyle>;
}

export interface SeatLayerCartCardProps {
  /** The place name, on a line of its own. A long one wraps. */
  readonly name: string;
  /** Where the seat is and what kind it is, already joined for the grey line. */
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
  readonly onLocate?: (() => void) | undefined;
  readonly locateLabel?: string;
}

export function SeatLayerCartCard(props: SeatLayerCartCardProps): React.ReactElement {
  const { theme } = props;
  const slots = props.slots ?? {};
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  const actions = (props.onLocate ? 1 : 0) + (props.onRemove ? 1 : 0);
  const facts = props.facts ?? (props.position ? [{ value: '', word: props.position }] : []);
  const markWidth = props.held ? lockSize : dotSize;
  const removeInk = StyleSheet.flatten(slots.cartCardActionButtonText) as TextStyle | undefined;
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
        backgroundColor: props.held
          ? seatLayerPickerColorAlpha(theme.colors.accent, .07)
          : theme.colors.surface,
        borderColor: props.held
          ? seatLayerPickerColorAlpha(theme.colors.accent, .45)
          : theme.colors.divider,
        borderRadius: size.cartCardRadius,
        borderWidth: seatLayerPickerLineWidth,
        // At least the minimum, with the lines in the middle of it.
        justifyContent: 'center',
        // §4.10 — a card is `base × the sheet's clamped scale`.
        minHeight: seatLayerPickerScaledExtent(seatLayerPickerSheetLayout(theme).cartCardMinHeight, clamp),
        // The one beat that says the press landed. It is not a departure — the
        // card is still there — so it fades to a state rather than out.
        opacity: props.removing ? seatLayerPickerTokens.opacity.removing : 1,
      }, slots.cartCardContainer]}
    >
      <View>
        <Pressable
          accessible
          accessibilityRole={props.onPress ? 'button' : 'text'}
          accessibilityLabel={props.accessibilityLabel}
          disabled={props.onPress === undefined}
          onPress={props.onPress}
          testID="seatlayer-cart-card-face"
          style={{
            flexDirection: 'row',
            gap: size.cartCardMarkGap,
            paddingStart: size.cartCardPadX,
            paddingVertical: size.cartCardPadY,
          }}
        >
          {/* In the middle of the name's first line, however many it takes. */}
          <View style={{ height: seatLayerPickerScaledExtent(size.cartNameLineHeight, clamp), justifyContent: 'center' }}>
            <CardMark held={props.held} color={props.categoryColor} theme={theme} />
          </View>
          <View accessible={false} style={{ flex: 1, gap: size.cartCardLineGap }}>
            <Text
              accessible={false}
              maxFontSizeMultiplier={clamp}
              style={[{
                ...seatLayerPickerLineStart,
                color: theme.colors.text,
                fontFamily: theme.fontFamily,
                fontSize: seatLayerPickerTokens.type.cartCardName.size,
                fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartCardName.weight),
                marginEnd: size.cartCardPadX,
                ...seatLayerCartLineHeight(size.cartNameLineHeight, slots.cartCardText),
              }, slots.cartCardText]}
            >{props.offer?.name
              ? <>{props.name}{'\u00a0'}<View style={offerMarkRoom(clamp)}>
                <SeatLayerOfferMark color={seatLayerOfferInk(theme)} earlyBird={props.offer.earlyBird} theme={theme} />
              </View></>
              : props.name}</Text>
            <View style={{ alignItems: 'flex-end', flexDirection: 'row' }}>
              <View style={{ flex: 1, marginEnd: 8 }}>
                {facts.length > 0
                  ? (
                    <SeatLayerCartCellCrossFade token={facts.map(seatLayerCartFactText).join()}>
                      <SeatLayerCartFactsLine
                        facts={facts}
                        nodeID="seatlayer-cart-card-facts"
                        slot={slots.cartCardText}
                        theme={theme}
                      />
                    </SeatLayerCartCellCrossFade>
                  )
                  : null}
                {props.place
                  ? (
                    <SeatLayerCartFactsLine
                      facts={[{ value: '', word: props.place }]}
                      nodeID="seatlayer-cart-card-place"
                      slot={slots.cartCardText}
                      theme={theme}
                    />
                  )
                  : null}
              </View>
              <SeatLayerCartCellCrossFade token={props.amountText}>
                <Text
                  accessible={false}
                  maxFontSizeMultiplier={clamp}
                  numberOfLines={1}
                  style={[{
                    color: theme.colors.text,
                    fontFamily: theme.fontFamily,
                    fontSize: seatLayerPickerTokens.type.cartCardAmount.size,
                    fontVariant: ['tabular-nums'],
                    fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.cartCardAmount.weight),
                    ...seatLayerCartLineHeight(size.cartFactLineHeight, slots.cartCardText),
                  }, slots.cartCardText]}
                >{props.amountText}</Text>
              </SeatLayerCartCellCrossFade>
              <View style={{ width: actions === 0 ? size.cartCardPadX : actions * size.minimumHitTarget }} />
            </View>
          </View>
        </Pressable>
        {/* Over the lines, not between them: each is a whole touch target,
            taller than a line, and in the row it would set the row's height. */}
        <View pointerEvents="box-none" style={{ bottom: 0, end: 0, flexDirection: 'row', position: 'absolute' }}>
          {props.onLocate
            ? (
              <CardAction
                id="seatlayer-cart-card-locate"
                label={props.locateLabel ?? ''}
                onPress={props.onLocate}
                slots={slots}
              ><SeatLayerPickerUiGlyph color={theme.colors.mutedText} name="eye" size={size.cartActionIconSize} /></CardAction>
            )
            : null}
          {props.onRemove
            ? (
              <CardAction
                disabled={props.removing}
                id="seatlayer-cart-card-remove"
                label={props.removeLabel ?? ''}
                onPress={props.onRemove}
                slots={slots}
              >
                <SeatLayerPickerUiGlyph
                  color={typeof removeInk?.color === 'string' ? removeInk.color : theme.colors.mutedText}
                  name="close"
                  size={removeInk?.fontSize ?? size.cartActionIconSize}
                />
              </CardAction>
            )
            : null}
        </View>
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
              paddingStart: size.cartCardPadX + markWidth + size.cartCardMarkGap,
            }}
          >
            <SeatLayerCartCardNotes notes={props.notes} theme={theme} />
          </Pressable>
        )
        : null}
    </View>
  );
}

/**
 * What the organizer said about the seat, said ONCE and in WORDS, under a
 * hairline of the divider at 72 per cent inside the card.
 *
 * No plate, no ground and no icon: the card is already a bordered ticket, and
 * the column is narrow enough that a plate's padding wrapped "Restricted view"
 * onto two lines. THE GLYPH ROWS BELONG TO THE SEAT CARD (§3.8), not here.
 */
export function SeatLayerCartCardNotes({ notes, theme }: Readonly<{
  notes: readonly SeatLayerPickerSeatNote[];
  theme: Theme;
}>): React.ReactElement {
  return (
    <View
      accessible={false}
      testID="seatlayer-cart-card-notes"
      style={{
        // The rule is as wide as the notes under it, not as wide as the card:
        // a hairline spanning the whole column read as a divider cutting the
        // ticket in two rather than as a footnote's own rule.
        alignSelf: 'flex-start',
        borderTopColor: seatLayerPickerColorAlpha(theme.colors.divider, .72),
        borderTopWidth: seatLayerPickerLineWidth,
        paddingTop: seatLayerPickerTokens.size.cartNotePadTop,
      }}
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
            marginTop: index === 0 ? 0 : seatLayerPickerTokens.size.cartNoteGap,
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

/**
 * One of the card's two actions: the glyph stays small, the target does not.
 *
 * The target ends at the card's own edge, and the glyph stands in it on the
 * middle of the card's last line.
 */
function CardAction({ children, disabled, id, label, onPress, slots }: Readonly<{
  children: React.ReactNode;
  disabled?: boolean;
  /** Not named `testID`: a composite carrying one is found before its host. */
  id: string;
  label: string;
  onPress: () => void;
  slots: SeatLayerCartCardSlots;
}>): React.ReactElement {
  const target = size.minimumHitTarget;
  // The middle of the last line, from the bottom of the target.
  const middle = size.cartCardPadY +
    seatLayerPickerScaledExtent(size.cartFactLineHeight, seatLayerPickerTypeScaleClamp('sheet')) / 2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled === true}
      onPress={onPress}
      testID={id}
      style={{ height: target, width: target }}
    >
      <View
        accessible={false}
        style={[{
          alignItems: 'center',
          borderRadius: 8,
          height: target,
          justifyContent: 'center',
          paddingTop: Math.max(0, target - 2 * middle),
          width: target,
        }, slots.cartCardActionButton]}
      >{children}</View>
    </Pressable>
  );
}

/** Half the height of a capital, as a part of the letter size. */
const halfCapital = 0.36;
/**
 * A view in a line of text stands on the line; this puts the mark in the middle
 * of the letters beside it, which grow with the text size where the mark does not.
 */
function offerMarkRoom(clamp: number): ViewStyle {
  const middle = seatLayerPickerScaledExtent(seatLayerPickerTokens.type.cartCardName.size * halfCapital, clamp);
  return { transform: [{ translateY: size.offerMarkSize / 2 - middle }] };
}

/** How wide the two marks at the head of a card are drawn. */
const dotSize = 9;
const lockSize = 17;

/**
 * What stands at the head of a card: the category colour, or the lock of a seat
 * the server has already set aside.
 *
 * A LOCK IS NOT A COLOUR — it is the one state with consequences, so it has a
 * mark that survives being read in greyscale.
 */
function CardMark({ held, color, theme }: Readonly<{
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
