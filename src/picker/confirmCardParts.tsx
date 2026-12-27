import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { seatLayerPickerAnnounce } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor } from './colors';
import { ConfirmFirstLine } from './confirmCardFace';
import type { ConfirmCardTheme } from './confirmCardTheme';
import { seatLayerPickerLineStart } from './drawnShape';
import { SeatLayerPickerSeatIcon } from './seatIcons';
import type { SeatLayerPickerSeatNote, SeatLayerPickerSeatNoteTone } from './seatNotes';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

/** What the seat card says under its first lines: its boxes, the seat's notes, and the plus and minus. */

const size = seatLayerPickerTokens.size;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;
const noteLine = size.confirmNoteFontSize * 1.4;
/** How strong the mark of a plus or a minus is that does nothing now. */
const restingInk = 0.45;

/** The ink of a note's drawing: only a warning and a premium seat have one of their own. */
function noteInk(theme: ConfirmCardTheme, tone: SeatLayerPickerSeatNoteTone): string {
  if (tone === 'warn') return theme.warnText;
  if (tone === 'premium') return theme.premiumText;
  return tone === 'place' ? theme.mutedText : theme.mutedOnQuiet;
}

/**
 * A quiet box on the card: a line in the text's own weight, and a softer one
 * under it. `leading` is a drawing before the words; `trailing` says that a
 * press opens more.
 */
export function ConfirmCardBox(props: Readonly<{
  title: string;
  detail?: string;
  leading?: React.ReactNode;
  trailing?: string;
  /** Opens what `trailing` names. Without it the box is no button. */
  onPress?: () => void;
  disabled?: boolean;
  nodeID?: string;
  theme: Pick<ConfirmCardTheme, 'accentOnQuiet' | 'fontFamily' | 'mutedOnQuiet' | 'quiet' | 'text'>;
}>): React.ReactElement {
  const { detail, theme, trailing } = props;
  const font = { fontFamily: theme.fontFamily };
  const spoken = [props.title, detail, trailing].filter(Boolean).join('. ');
  const words = <>
    {props.leading === undefined ? null : <View style={styles.leading}><ConfirmFirstLine lineHeight={noteLine}>{props.leading}</ConfirmFirstLine></View>}
    <View style={styles.words}>
      <Text maxFontSizeMultiplier={clamp} style={[styles.title, font, { color: theme.text }]}>{props.title}</Text>
      {detail === undefined || detail === '' ? null
        : <Text maxFontSizeMultiplier={clamp} style={[styles.detail, styles.under, font, { color: theme.mutedOnQuiet }]}>{detail}</Text>}
    </View>
    {trailing === undefined ? null : <Text
      maxFontSizeMultiplier={clamp} numberOfLines={1}
      style={[styles.title, styles.trailing, font, { color: theme.accentOnQuiet }]}
    >{trailing}</Text>}
  </>;
  const box = [styles.box, { backgroundColor: theme.quiet }];
  return props.onPress === undefined
    ? <View accessibilityLabel={spoken} accessible style={box} testID={props.nodeID}>{words}</View>
    : <Pressable
      accessibilityLabel={spoken} accessibilityRole="button" accessibilityState={{ disabled: props.disabled === true }}
      disabled={props.disabled} onPress={props.onPress} style={[box, styles.pressed]} testID={props.nodeID}
    >{words}</Pressable>;
}

/** What a lone ticket type has to say for itself: words on the card, and no choice. */
export function ConfirmCardGuidance({ children, theme }: Readonly<{
  children: string; theme: ConfirmCardTheme;
}>): React.ReactElement {
  return <Text
    maxFontSizeMultiplier={clamp}
    style={[styles.detail, { color: theme.mutedOnQuiet, fontFamily: theme.fontFamily }]}
    testID="seatLayerConfirmGuidance"
  >{children}</Text>;
}

/**
 * A seat's notes, one under the other: what the buyer has to know in quiet
 * boxes, and where the seat is in plain lines.
 */
export function ConfirmSeatNotes({ rows, theme }: Readonly<{
  rows: readonly SeatLayerPickerSeatNote[];
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  return <View style={styles.notes} testID="seatLayerConfirmSeatNotes">
    {rows.map((row) => {
      const nodeID = `seatLayerConfirmSeatNote-${row.key}`;
      const icon = row.iconKey === '' ? undefined : <SeatLayerPickerSeatIcon
        color={noteInk(theme, row.tone)} iconKey={row.iconKey} size={size.confirmNoteIconSize}
      />;
      if (row.tone !== 'place') {
        return <ConfirmCardBox detail={row.note} key={row.key} leading={icon} nodeID={nodeID} theme={theme} title={row.title} />;
      }
      return <View accessible key={row.key} style={styles.placeRow} testID={nodeID}>
        <View style={styles.leading}><ConfirmFirstLine lineHeight={noteLine}>{icon}</ConfirmFirstLine></View>
        <Text maxFontSizeMultiplier={clamp} style={[styles.detail, styles.words, { color: theme.text, fontFamily: theme.fontFamily }]}>
          {row.note === undefined ? row.title : `${row.title}: ${row.note}`}
        </Text>
      </View>;
    })}
  </View>;
}

/** The plus or the minus. */
function Step({ glyph, name, onPress, nodeID, theme }: Readonly<{
  glyph: 'plus' | 'minus';
  /** What a screen reader calls it. */
  name: string;
  /** Undefined while it does nothing. */
  onPress: (() => void) | undefined;
  nodeID: string;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const disabled = onPress === undefined;
  return <Pressable
    accessibilityLabel={name}
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    hitSlop={seatLayerPickerCardButtonSlop}
    onPress={onPress}
    style={[styles.step, { backgroundColor: theme.quiet }]}
    testID={nodeID}
  >
    <SeatLayerPickerUiGlyph
      color={disabled ? blendSeatLayerPickerColor(theme.text, theme.quiet, restingInk, theme.mutedText) : theme.text}
      name={glyph}
      size={size.confirmStepFontSize}
    />
  </Pressable>;
}

/** How many the card asks about: seats next to each other, standing tickets, or guests at a table. */
export function ConfirmSeatsTogether({
  count, labels, least = 1, most, chooses = least < most, detail, nodeID = 'seatLayerConfirm', onStep, theme,
}: Readonly<{
  count: number;
  /** Whether there is a number to choose, also where there is no room for another one now. Without it there are no buttons. */
  chooses?: boolean;
  /** A small line under the title. */
  detail?: string;
  labels: Readonly<{ title: string; more: string; fewer: string }>;
  least?: number;
  /** The most there can be. */
  most: number;
  /** `Together`, `Count`, `Fewer` and `More` are added to it for the row's parts. */
  nodeID?: string;
  /** Asks for one more or one fewer, and returns the new number if there is one; undefined while the picker is busy. */
  onStep: ((by: 1 | -1) => number | undefined) | undefined;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const step = (by: 1 | -1) => {
    const drawn = count + by;
    return onStep === undefined || drawn < least || drawn > most ? undefined : () => {
      const next = onStep(by);
      // iOS has no live region, so the new number is said on both platforms.
      if (next !== undefined) seatLayerPickerAnnounce(String(next));
    };
  };
  const ink = { color: theme.text, fontFamily: theme.fontFamily };
  return <View accessibilityLabel={labels.title} style={styles.together} testID={`${nodeID}Together`}>
    <View style={styles.words}>
      <Text maxFontSizeMultiplier={clamp} style={[styles.togetherTitle, ink]}>{labels.title}</Text>
      {detail === undefined ? null : <Text
        maxFontSizeMultiplier={clamp}
        style={[styles.togetherDetail, { color: theme.mutedText, fontFamily: theme.fontFamily }]}
        testID={`${nodeID}Detail`}
      >{detail}</Text>}
    </View>
    {chooses ? <Step glyph="minus" name={labels.fewer} nodeID={`${nodeID}Fewer`} onPress={step(-1)} theme={theme} /> : null}
    <Text
      maxFontSizeMultiplier={clamp}
      style={[styles.count, ink]}
      testID={`${nodeID}Count`}
    >{count}</Text>
    {chooses ? <Step glyph="plus" name={labels.more} nodeID={`${nodeID}More`} onPress={step(1)} theme={theme} /> : null}
  </View>;
}

/** Android asks for 48 points under a finger; a button of the card is drawn at 44. */
export const seatLayerPickerCardButtonSlop = Object.freeze({ bottom: 2, left: 2, right: 2, top: 2 });

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  box: {
    alignItems: 'flex-start',
    borderRadius: seatLayerPickerTokens.radius.confirmNote,
    flexDirection: 'row',
    paddingHorizontal: size.confirmNotePadX,
    paddingVertical: size.confirmNotePadY,
  },
  pressed: { minHeight: size.minimumHitTarget },
  leading: { marginEnd: size.confirmNoteGap },
  words: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  title: { ...seatLayerPickerLineStart, fontSize: size.confirmNoteFontSize, fontWeight: '600', lineHeight: noteLine },
  detail: { ...seatLayerPickerLineStart, fontSize: size.confirmNoteFontSize, fontWeight: '400', lineHeight: noteLine },
  under: { marginTop: 2 },
  trailing: { flexShrink: 0, marginStart: size.confirmNoteGap },
  notes: { gap: size.confirmBodyGap },
  placeRow: { alignItems: 'flex-start', flexDirection: 'row' },
  together: { alignItems: 'center', flexDirection: 'row', gap: size.confirmStepGap },
  togetherTitle: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmTogetherFontSize, fontWeight: '500', lineHeight: size.confirmTogetherFontSize * 1.2,
  },
  togetherDetail: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmMetaFontSize, fontWeight: '400', lineHeight: size.confirmMetaFontSize * 1.3, marginTop: 2,
  },
  count: {
    fontSize: size.confirmTogetherCountFontSize,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    lineHeight: size.confirmTogetherCountFontSize * 1.2,
    minWidth: size.confirmTogetherCountWidth,
    textAlign: 'center',
  },
  step: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.confirmTier,
    height: size.confirmStepSize,
    justifyContent: 'center',
    width: size.confirmStepSize,
  },
}));
