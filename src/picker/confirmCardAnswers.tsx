import React from 'react';
import {
  Animated, Pressable, StyleSheet, Text, View,
  type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';

import { seatLayerPickerScaledExtent } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import { blendSeatLayerPickerColor } from './colors';
import { seatLayerPickerColorShare } from './confirmCardFace';
import {
  seatLayerPickerConfirmAnswerGap, seatLayerPickerConfirmAnswerLayout, seatLayerPickerContrastRatio,
} from './confirmCardIdentity';
import type { ConfirmCardTheme } from './confirmCardParts';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';
import type { SeatLayerPickerUiGlyphName } from './uiGlyphs';

/** The seat card's one row of answers, on the phone and on the tablet. */

const size = seatLayerPickerTokens.size;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;

/** How much of the divider's own strength the close button's ground keeps. */
const quietGround = 0.44;
/** The mark and the room before the word in the primary answer. */
const primaryMark = 16;
const primaryMarkGap = 7;
const primaryPad = 12;
/** The band of light that crosses the primary answer once. */
const inviteBandWidth = 60;
/** A measured width may come back rounded down, and a word a hair too wide for its box loses its end. */
const lookSpare = 1;

/** A way to look at the seat before answering. */
export interface ConfirmCardLook {
  readonly icon: Extract<SeatLayerPickerUiGlyphName, 'cube' | 'eye'>;
  /** The words drawn where they fit. */
  readonly label: string;
  /** What a screen reader calls the button. */
  readonly name: string;
  readonly onPress: () => void;
  /** The button's `testID`. */
  readonly nodeID: string;
}

/**
 * One of the quiet buttons beside the primary answer: a mark, and its words
 * where the row has room for them.
 */
function QuietAnswer(props: Readonly<{
  busy: boolean;
  filled?: boolean;
  height: number;
  icon: SeatLayerPickerUiGlyphName;
  label?: string;
  name: string;
  onPress: () => void;
  /** Its width, or undefined for a share of the row. */
  width?: number;
  paintStyle?: StyleProp<ViewStyle>;
  nodeID: string;
  textStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { theme } = props;
  const words = StyleSheet.flatten([
    styles.quietText, { color: props.filled ? theme.mutedText : theme.text, fontFamily: theme.fontFamily }, props.textStyle,
  ]) as TextStyle;
  return <Pressable
    accessibilityLabel={props.name}
    accessibilityRole="button"
    accessibilityState={{ busy: props.busy, disabled: props.busy }}
    disabled={props.busy}
    onPress={props.onPress}
    style={[styles.hit, props.width === undefined ? styles.share : { width: props.width }]}
    testID={props.nodeID}
  ><View style={[styles.paint, styles.quiet, {
      backgroundColor: props.filled ? seatLayerPickerColorShare(theme.divider, quietGround) : 'transparent',
      borderColor: theme.divider,
      height: props.height,
      opacity: props.busy ? 0.5 : 1,
    }, props.label === undefined ? styles.mark : null, props.paintStyle]}>
      <SeatLayerPickerUiGlyph
        color={typeof words.color === 'string' ? words.color : theme.text}
        name={props.icon}
        size={seatLayerPickerScaledExtent(size.confirmActionIconSize, clamp)}
      />
      {props.label === undefined ? null : <Text ellipsizeMode="tail" maxFontSizeMultiplier={clamp} numberOfLines={1} style={words}>{props.label}</Text>}
    </View></Pressable>;
}

/**
 * The ink on the button that takes a seat out: white where it is readable on
 * the error colour, else the darker of the card's own two colours.
 */
export function seatLayerPickerDestructiveInk(theme: Pick<ConfirmCardTheme, 'error' | 'surface' | 'text'>): string {
  const reads = (ink: string) => seatLayerPickerContrastRatio(ink, theme.error);
  if (reads('#FFFFFF') >= 4.5) return '#FFFFFF';
  const own = reads(theme.text) >= reads(theme.surface) ? theme.text : theme.surface;
  return reads(own) >= 4.5 ? own : '#000000';
}

/**
 * The primary answer: a tick to take the seat, a bin to take it back out. The
 * mark stands in the button from the moment it is offered.
 */
export function ConfirmPrimaryAnswer(props: Readonly<{
  buttonRef?: React.Ref<View>;
  busy: boolean;
  destructive?: boolean;
  /** Behind the word, inside the button's clip. */
  fill?: React.ReactNode;
  /** Around the button, outside its clip. */
  halo?: React.ReactNode;
  label: string;
  /** `false` draws the word alone: an answer that does not take the seat. */
  mark?: boolean;
  onFocus?: () => void;
  onPress: () => void;
  paintStyle?: StyleProp<ViewStyle>;
  nodeID: string;
  textStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { theme } = props;
  const ink = props.destructive ? seatLayerPickerDestructiveInk(theme) : theme.onAccent;
  const words = StyleSheet.flatten([
    styles.primaryText, { color: ink, fontFamily: theme.fontFamily }, props.textStyle,
  ]) as TextStyle;
  return <Pressable
    accessibilityLabel={props.label}
    accessibilityRole="button"
    accessibilityState={{ busy: props.busy, disabled: props.busy }}
    disabled={props.busy}
    onFocus={props.onFocus}
    onPress={props.onPress}
    ref={props.buttonRef as never}
    style={[styles.hit, styles.share]}
    testID={props.nodeID}
  >
    {props.halo}
    <View style={[styles.paint, styles.primary, {
      backgroundColor: props.destructive ? theme.error : theme.accent,
      height: seatLayerPickerScaledExtent(size.confirmActionHeight, clamp),
    }, props.paintStyle]}>
      {props.fill}
      {props.mark === false ? null : <SeatLayerPickerUiGlyph
        color={typeof words.color === 'string' ? words.color : ink}
        name={props.destructive ? 'bin' : 'check'}
        size={primaryMark}
        nodeID={props.destructive ? 'seatLayerConfirmBin' : 'seatLayerConfirmTick'}
      />}
      <Text
        adjustsFontSizeToFit
        maxFontSizeMultiplier={clamp}
        minimumFontScale={0.7}
        numberOfLines={1}
        style={words}
      >{props.label}</Text>
    </View>
  </Pressable>;
}

/** The band of light and the press's own fill, drawn behind the primary answer's word. */
export function ConfirmPrimaryFill({ invite, sweep, theme, destructive }: Readonly<{
  invite: Animated.Value;
  sweep: Animated.Value;
  theme: ConfirmCardTheme;
  destructive: boolean;
}>): React.ReactElement {
  const ground = destructive ? theme.error : theme.accent;
  const ink = destructive ? seatLayerPickerDestructiveInk(theme) : theme.onAccent;
  const [width, setWidth] = React.useState(0);
  // From wholly outside one end to wholly outside the other, whatever the
  // button measures. The band is drawn while it moves and at no other time.
  const reach = (width + inviteBandWidth) / 2;
  return <>
    <Animated.View pointerEvents="none" style={[styles.fill, {
      backgroundColor: blendSeatLayerPickerColor(ink, ground, 0.16, ground),
      width: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
    }]} />
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)} pointerEvents="none" style={styles.inviteTrack}
    >
      <Animated.View style={[styles.inviteBand, {
        backgroundColor: blendSeatLayerPickerColor(ink, ground, 0.22, ground),
        opacity: invite.interpolate({ inputRange: [0, 0.001, 0.999, 1], outputRange: [0, 1, 1, 0] }),
        transform: [{ translateX: invite.interpolate({ inputRange: [0, 1], outputRange: [-reach, reach] }) }],
      }]} />
    </View>
  </>;
}

/**
 * The answers in one row: a square to close the card, the ways to look at the
 * seat, and the primary answer in what is left. Where the row is too narrow
 * the primary answer stands on top at full width, with the others under it.
 */
export function ConfirmCardAnswers(props: Readonly<{
  busy: boolean;
  closeLabel: string;
  closePaintStyle?: StyleProp<ViewStyle>;
  closeTextStyle?: StyleProp<TextStyle>;
  /** A second way to look, always a square. */
  extra?: ConfirmCardLook;
  look?: ConfirmCardLook;
  onClose: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  primary: React.ReactElement;
  /** Every word `primary` may show, so the row keeps its shape when one replaces another. */
  primaryLabels: readonly string[];
  primaryTextStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  nodeID: string;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { busy, extra, look, theme } = props;
  const lookWords = StyleSheet.flatten([styles.quietText, { fontFamily: theme.fontFamily }]) as TextStyle;
  const primaryWords = StyleSheet.flatten([styles.primaryText, { fontFamily: theme.fontFamily }, props.primaryTextStyle]) as TextStyle;
  const ruler = useSeatLayerCartBarRuler([
    ...(look === undefined ? [] : [{ text: look.label, style: lookWords }]),
    ...props.primaryLabels.map((text) => ({ text, style: primaryWords })),
  ], [], clamp);
  const [row, setRow] = React.useState<number>();
  const side = seatLayerPickerScaledExtent(size.minimumHitTarget, clamp);
  const height = seatLayerPickerScaledExtent(size.confirmActionHeight, clamp);
  const lookWidth = look === undefined ? undefined
    : 2 * size.confirm3dPadX + seatLayerPickerScaledExtent(size.confirmActionIconSize, clamp) + size.confirm3dGap
      + Math.ceil(ruler.width(look.label, lookWords)) + lookSpare;
  const { stacked, words } = row === undefined ? { stacked: false, words: true } : seatLayerPickerConfirmAnswerLayout({
    action: lookWidth,
    available: row,
    primaryLabel: Math.max(0, ...props.primaryLabels.map((text) => ruler.width(text, primaryWords))),
    side,
    squares: extra === undefined ? 1 : 2,
  });
  const close = <QuietAnswer
    busy={busy} filled height={height} icon="close" name={props.closeLabel} onPress={props.onClose}
    paintStyle={props.closePaintStyle} nodeID="seatLayerConfirmCancel" textStyle={props.closeTextStyle} theme={theme}
    width={stacked && look === undefined && extra === undefined ? undefined : side}
  />;
  const others = <>
    {close}
    {extra === undefined ? null : <QuietAnswer
      busy={busy} height={height} icon={extra.icon} name={extra.name} onPress={extra.onPress} nodeID={extra.nodeID} theme={theme}
      width={stacked && look === undefined ? undefined : side}
    />}
    {look === undefined ? null : <QuietAnswer
      busy={busy} height={height} icon={look.icon} label={words ? look.label : undefined} name={look.name} onPress={look.onPress}
      nodeID={look.nodeID} theme={theme} width={stacked ? undefined : words ? lookWidth : side}
    />}
  </>;
  return <View
    onLayout={(event) => {
      props.onLayout?.(event);
      const next = event.nativeEvent.layout.width - styles.answers.paddingHorizontal * 2;
      if (next > 0) setRow((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
    }}
    style={[styles.answers, props.style, stacked ? styles.stacked : null]}
    testID={props.nodeID}
  >
    {ruler.box}
    {stacked
      ? <><View style={styles.line}>{props.primary}</View><View style={styles.line}>{others}</View></>
      : <>{others}{props.primary}</>}
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  answers: { flexDirection: 'row', gap: seatLayerPickerConfirmAnswerGap, paddingHorizontal: 10, paddingVertical: 10 },
  stacked: { flexDirection: 'column' },
  line: { flexDirection: 'row', gap: seatLayerPickerConfirmAnswerGap },
  hit: { justifyContent: 'center', minHeight: size.minimumHitTarget },
  share: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  paint: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.button,
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
  },
  // The border is part of the padding the words are measured with.
  quiet: {
    borderWidth: seatLayerPickerLineWidth, gap: size.confirm3dGap, paddingHorizontal: size.confirm3dPadX - seatLayerPickerLineWidth,
  },
  mark: { paddingHorizontal: 0 },
  quietText: { flexShrink: 1, fontSize: size.confirm3dFontSize, fontWeight: '700' },
  primary: { gap: primaryMarkGap, overflow: 'hidden', paddingHorizontal: primaryPad, position: 'relative' },
  primaryText: { flexShrink: 1, fontSize: size.confirmPrimaryFontSize, fontWeight: '700' },
  fill: { bottom: 0, left: 0, position: 'absolute', top: 0 },
  inviteBand: { flex: 1, width: inviteBandWidth },
  inviteTrack: { alignItems: 'center', bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
}));
