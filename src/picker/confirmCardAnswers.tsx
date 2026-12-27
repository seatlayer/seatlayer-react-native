import React from 'react';
import {
  Animated, I18nManager, Pressable, StyleSheet, Text, View,
  type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerBezier } from './cardPresence';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import { blendSeatLayerPickerColor } from './colors';
import { seatLayerPickerCardButtonSlop } from './confirmCardParts';
import { seatLayerPickerPicturePlate, seatLayerPickerPlateInk, type ConfirmCardTheme } from './confirmCardTheme';
import { seatLayerPickerDrawnShape } from './drawnShape';
import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';
import type { SeatLayerPickerUiGlyphName } from './uiGlyphs';

/** What is pressed on the seat card: its answer, the way to look first, and the way out. */

const size = seatLayerPickerTokens.size;
const radius = seatLayerPickerTokens.radius;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;

/** The mark that draws itself once the seat is taken, and the room before the word. */
const tick = 16;
const tickGap = 7;
/** How much of its own ink the button fills with under a press. */
const sweepInk = 0.2;
/** The answer that cannot be given now: its ground, and its word. */
const restingGround = 0.16;
const restingWord = 0.58;
/** "Remove seat" while the picker is busy. */
const restingQuiet = 0.45;
/** The least a button keeps free at each side of its words: closer round them before two buttons give up their row. */
const buttonPad = 8;
/** The way out without a picture under it: 36 to the eye, a whole target to the finger. */
const quietClose = 36;
const quietCloseInset = 4;
/** A measured width may come back rounded down, and a word a hair too wide for its box takes a second line. */
const wordSpare = 1;

/** The card's other button: a way to look at the seat before answering, or to give a table back. */
export interface ConfirmCardLook {
  readonly icon?: Extract<SeatLayerPickerUiGlyphName, 'cube' | 'eye'>;
  /** The words on the button. */
  readonly label: string;
  /** What a screen reader calls the button. */
  readonly name: string;
  readonly onPress: () => void;
  /** The button's `testID`. */
  readonly nodeID: string;
}

/** The way out of the card, in its top corner: a dark plate on a picture, a quiet circle without one. */
export function ConfirmCardClose(props: Readonly<{
  /** A press does nothing now. */
  busy: boolean;
  name: string;
  nodeID: string;
  onPicture: boolean;
  onPress: () => void;
  paintStyle?: StyleProp<ViewStyle>;
  /** The picker is busy with something else, and the button says so. */
  resting: boolean;
  textStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { busy, onPicture, theme } = props;
  const own = StyleSheet.flatten([{ color: theme.text }, props.textStyle]) as TextStyle;
  const ink = onPicture ? seatLayerPickerPlateInk : typeof own.color === 'string' ? own.color : theme.text;
  return <Pressable
    accessibilityLabel={props.name}
    accessibilityRole="button"
    accessibilityState={{ busy, disabled: busy }}
    disabled={busy}
    hitSlop={seatLayerPickerCardButtonSlop}
    onPress={props.onPress}
    style={[styles.close, onPicture ? styles.closeOnPicture : styles.closeQuiet]}
    testID={props.nodeID}
  >
    <View style={[
      onPicture ? styles.closePlate : styles.closeCircle,
      { backgroundColor: onPicture ? seatLayerPickerPicturePlate : theme.quiet, opacity: props.resting ? 0.5 : 1 },
      onPicture ? null : props.paintStyle,
    ]}>
      <SeatLayerPickerUiGlyph color={ink} name="close" size={size.confirmCloseIconSize} />
    </View>
  </Pressable>;
}

/** The way to look at the seat, on the picture of it or beside the answer. */
export function ConfirmLookButton({ busy, look, onPicture, resting, theme, width }: Readonly<{
  busy: boolean;
  look: ConfirmCardLook;
  onPicture: boolean;
  resting: boolean;
  theme: ConfirmCardTheme;
  /** Its share of the row; on a picture it is as wide as its words. */
  width?: number;
}>): React.ReactElement {
  const ink = onPicture ? seatLayerPickerPlateInk : theme.text;
  return <Pressable
    accessibilityLabel={look.name}
    accessibilityRole="button"
    accessibilityState={{ busy, disabled: busy }}
    disabled={busy}
    hitSlop={onPicture ? seatLayerPickerCardButtonSlop : undefined}
    onPress={look.onPress}
    style={[
      styles.look, onPicture ? styles.lookOnPicture : styles.lookQuiet,
      { backgroundColor: onPicture ? seatLayerPickerPicturePlate : theme.quiet, opacity: resting ? 0.5 : 1 },
      width === undefined ? null : { width },
    ]}
    testID={look.nodeID}
  >
    {look.icon === undefined ? null : <SeatLayerPickerUiGlyph color={ink} name={look.icon} size={size.confirmLookIconSize} />}
    <Text
      maxFontSizeMultiplier={clamp}
      style={[onPicture ? styles.plateWord : styles.quietWord, styles.wraps, { color: ink, fontFamily: theme.fontFamily }]}
    >{look.label}</Text>
  </Pressable>;
}

/** What the answer says, and how it looks while it says it. */
export interface ConfirmAnswer {
  readonly label: string;
  /** What it says once the seat is taken; without it the word stays. */
  readonly addedLabel?: string;
  /** The seat is taken: the button fills with its own ink and draws a tick. */
  readonly added?: boolean;
  /** An answer that the card does not recommend: "Remove seat". */
  readonly quiet?: boolean;
  /** A press does nothing now. */
  readonly busy: boolean;
  /** The picker is busy with something else, and the button says so. */
  readonly resting?: boolean;
  readonly nodeID: string;
  readonly onPress: () => void;
}

/** The one answer the card is there for. */
export function ConfirmPrimaryAnswer({ answer, buttonRef, paintStyle, textStyle, theme, width }: Readonly<{
  answer: ConfirmAnswer;
  buttonRef?: React.Ref<View>;
  paintStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
  /** Its share of the row, or undefined for all that is left. */
  width?: number;
}>): React.ReactElement {
  const { added = false, busy, quiet = false, resting = false } = answer;
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const paint = StyleSheet.flatten([{ backgroundColor: theme.accent }, paintStyle]) as ViewStyle;
  const own = StyleSheet.flatten([
    styles.primaryWord, { color: theme.onAccent, fontFamily: theme.fontFamily }, textStyle,
  ]) as TextStyle;
  const ground = quiet ? theme.quiet
    : resting ? blendSeatLayerPickerColor(theme.mutedText, theme.surface, restingGround, theme.surface)
      : typeof paint.backgroundColor === 'string' ? paint.backgroundColor : theme.accent;
  const ink = quiet ? theme.text
    : resting ? blendSeatLayerPickerColor(theme.mutedText, ground, restingWord, theme.mutedText)
      : typeof own.color === 'string' ? own.color : theme.onAccent;

  const sweep = React.useRef(new Animated.Value(0)).current;
  const [across, setAcross] = React.useState(0);
  React.useEffect(() => {
    if (!added || reducedMotion) { sweep.setValue(added ? 1 : 0); return undefined; }
    const { curve, durationMs } = resolveSeatLayerPickerMotion('pressSweep', reducedMotion, 'easeEnter');
    const animation = Animated.timing(sweep, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: 1, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [added, reducedMotion, sweep]);
  // It fills from where the line starts. A transform keeps its side in a
  // right-to-left interface, where the platform swaps `left` and `right`.
  const from = I18nManager.isRTL ? across : -across;
  const word = added ? answer.addedLabel ?? answer.label : answer.label;
  return <Pressable
    accessibilityLabel={word}
    accessibilityRole="button"
    accessibilityState={{ busy, disabled: busy }}
    disabled={busy}
    onLayout={(event) => setAcross(event.nativeEvent.layout.width)}
    onPress={answer.onPress}
    ref={buttonRef as never}
    style={[
      styles.primary, paint, { backgroundColor: ground, opacity: quiet && resting ? restingQuiet : paint.opacity ?? 1 },
      width === undefined ? styles.share : { width },
    ]}
    testID={answer.nodeID}
  >
    {!added ? null : <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
        backgroundColor: blendSeatLayerPickerColor(ink, ground, sweepInk, ground),
        transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
      }]} testID="seatLayerConfirmSweep" />
      <DrawnTick color={ink} drawn={sweep} />
    </>}
    <Text maxFontSizeMultiplier={clamp} style={[own, styles.wraps, { color: ink }]}>{word}</Text>
  </Pressable>;
}

/** The check mark, which comes out from its left end as `drawn` runs from 0 to 1. */
function DrawnTick({ color, drawn }: Readonly<{ color: string; drawn: Animated.Value }>): React.ReactElement {
  const slide = (from: number) => ({ transform: [{ translateX: drawn.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  return <View style={styles.tick}>
    <View style={[seatLayerPickerDrawnShape, styles.tickBox]}>
      <Animated.View style={[styles.tickBox, slide(-tick)]}>
        <Animated.View style={slide(tick)}>
          <SeatLayerPickerUiGlyph color={color} name="check" nodeID="seatLayerConfirmTick" size={tick} />
        </Animated.View>
      </Animated.View>
    </View>
  </View>;
}

/**
 * How the answer and the way to look share a row `available` wide, given what
 * each needs for its words: what is left over is split between them. Where the
 * two do not fit beside each other, each has a row of its own.
 */
export function seatLayerPickerGoLayout({ answer, available, look }: Readonly<{
  answer: number; available: number; look: number;
}>): Readonly<{ stacked: true } | { stacked: false; answer: number; look: number }> {
  const spare = available - size.confirmActionGap - answer - look;
  if (spare < 0) return { stacked: true };
  const wide = Math.floor(look + spare / 2);
  return { answer: available - size.confirmActionGap - wide, look: wide, stacked: false };
}

/** The card's foot: the way to look, where there is no picture to hold it, and the answer. */
export function ConfirmCardGo(props: Readonly<{
  answer: ConfirmAnswer;
  /** Room at the foot of the screen, for a card that stands on it. */
  bottom?: number;
  buttonRef?: React.Ref<View>;
  look?: ConfirmCardLook;
  lookBusy: boolean;
  lookResting: boolean;
  nodeID: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  paintStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { answer, look, theme } = props;
  const lookWord = StyleSheet.flatten([styles.quietWord, { fontFamily: theme.fontFamily }]) as TextStyle;
  const answerWord = StyleSheet.flatten([styles.primaryWord, { fontFamily: theme.fontFamily }, props.textStyle]) as TextStyle;
  // Every word the button may show, so that the row keeps its shape when one
  // takes the place of another.
  const words = [answer.label, ...(answer.addedLabel === undefined ? [] : [answer.addedLabel])];
  const ruler = useSeatLayerCartBarRuler([
    ...(look === undefined ? [] : [{ text: look.label, style: lookWord }]),
    ...words.map((text) => ({ text, style: answerWord })),
  ], [], clamp);
  const [row, setRow] = React.useState<number>();
  const layout = look === undefined || row === undefined ? undefined : seatLayerPickerGoLayout({
    answer: 2 * buttonPad + Math.ceil(Math.max(...words.map((text) => ruler.width(text, answerWord)))) + wordSpare,
    available: row,
    look: 2 * buttonPad + size.confirmLookIconSize + size.confirmLookGap
      + Math.ceil(ruler.width(look.label, lookWord)) + wordSpare,
  });
  const primary = (width?: number) => <ConfirmPrimaryAnswer
    answer={answer} buttonRef={props.buttonRef} key="answer" paintStyle={props.paintStyle} textStyle={props.textStyle}
    theme={theme} width={width}
  />;
  return <View
    onLayout={(event) => {
      props.onLayout?.(event);
      const next = event.nativeEvent.layout.width - 2 * size.confirmBodyPadX;
      if (next > 0) setRow((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
    }}
    style={[styles.go, layout?.stacked ? styles.stacked : styles.row, props.bottom === undefined ? null : { paddingBottom: props.bottom }]}
    testID={props.nodeID}
  >
    {ruler.box}
    {look === undefined ? null : <ConfirmLookButton
      busy={props.lookBusy} key="look" look={look} onPicture={false} resting={props.lookResting} theme={theme}
      width={layout?.stacked === false ? layout.look : undefined}
    />}
    {primary(layout?.stacked === false ? layout.answer : undefined)}
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  close: {
    alignItems: 'center',
    height: size.confirmCloseSize,
    justifyContent: 'center',
    position: 'absolute',
    width: size.confirmCloseSize,
  },
  closeOnPicture: { end: size.confirmViewInset, top: size.confirmViewInset },
  closeQuiet: { end: quietCloseInset, top: quietCloseInset },
  closePlate: {
    alignItems: 'center', borderRadius: radius.pill, height: size.confirmCloseSize, justifyContent: 'center', width: size.confirmCloseSize,
  },
  closeCircle: { alignItems: 'center', borderRadius: radius.pill, height: quietClose, justifyContent: 'center', width: quietClose },
  look: { alignItems: 'center', flexDirection: 'row', gap: size.confirmLookGap, justifyContent: 'center' },
  lookOnPicture: {
    borderRadius: radius.pill, maxWidth: '100%', minHeight: size.confirmPillHeight, paddingHorizontal: size.confirmLookPadX,
  },
  lookQuiet: {
    borderRadius: radius.confirmPrimary, minHeight: size.confirmActionHeight, paddingHorizontal: buttonPad, paddingVertical: 8,
  },
  plateWord: { fontSize: size.confirmLookFontSize, fontWeight: '600' },
  quietWord: { fontSize: size.confirmQuietFontSize, fontWeight: '600' },
  wraps: { flexShrink: 1, textAlign: 'center' },
  primary: {
    alignItems: 'center',
    borderRadius: radius.confirmPrimary,
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: size.confirmActionHeight,
    overflow: 'hidden',
    paddingHorizontal: buttonPad,
    paddingVertical: 8,
  },
  primaryWord: { fontSize: size.confirmPrimaryFontSize, fontWeight: '700' },
  share: { flexGrow: 1, flexShrink: 1 },
  tick: { marginEnd: tickGap },
  tickBox: { height: tick, overflow: 'hidden', width: tick },
  go: {
    gap: size.confirmActionGap,
    paddingBottom: size.confirmActionPadBottom,
    paddingHorizontal: size.confirmBodyPadX,
    paddingTop: size.confirmActionPadTop,
  },
  row: { flexDirection: 'row' },
  stacked: { flexDirection: 'column' },
}));
