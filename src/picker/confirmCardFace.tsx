import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { seatLayerPickerScaledExtent } from './a11y';
import type { SeatLayerPickerBlockedRegionBinding } from './blockedRegionsContext';
import { seatLayerPickerBoldStyles } from './boldText';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import type { ConfirmCardTheme } from './confirmCardTheme';
import type { SeatLayerPickerSeatCardNames } from './confirmCardWords';
import { seatLayerPickerJoinedLetters, seatLayerPickerLineInOrder, seatLayerPickerLineStart } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerTokens } from './tokens.g';

/** The seat card's own surface, and its first two lines. */

const size = seatLayerPickerTokens.size;
const radius = seatLayerPickerTokens.radius;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;
const smallLine = size.confirmMetaFontSize * 1.3;
/** Between the letters of the name and the price, as a share of their size. */
const nameSpacing = -0.015;

/** Centres `children` on the first line of a text `lineHeight` tall, at any text size. */
export function ConfirmFirstLine({ children, lineHeight }: Readonly<{
  children: React.ReactNode; lineHeight: number;
}>): React.ReactElement {
  return <View style={[styles.firstLine, { height: seatLayerPickerScaledExtent(lineHeight, clamp) }]}>{children}</View>;
}

/**
 * The card's first two lines: where the seat is, then what it is called and
 * what it costs. Nothing here is ever cut: a longer name takes another line.
 */
export function ConfirmCardHead(props: Readonly<{
  names: SeatLayerPickerSeatCardNames;
  /** The category's own colour, or undefined for a card that leaves it out. */
  color?: string;
  /** What the card's seats cost together. Undefined where the page says nothing. */
  price?: string;
  /** What one of several costs, where they all cost the same. */
  each?: string;
  /** `price` is a sentence of its own ("Price on request") and stands in a small line under the name. */
  priceQuiet?: boolean;
  /** The way out of the card stands at the end of the first line. */
  besideClose: boolean;
  identityStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { names, price, priceQuiet = false, theme } = props;
  const ink = { color: theme.text, fontFamily: theme.fontFamily };
  const soft = { color: theme.mutedText, fontFamily: theme.fontFamily };
  const name = StyleSheet.flatten([styles.name, ink, seatLayerPickerJoinedLetters(names.title), props.identityStyle]) as TextStyle;
  const money = StyleSheet.flatten([styles.price, ink]) as TextStyle;
  const amount = priceQuiet ? undefined : price;
  const each = priceQuiet ? undefined : props.each;
  const ruler = useSeatLayerCartBarRuler([
    { text: names.title, style: name }, ...(amount === undefined ? [] : [{ text: amount, style: money }]),
  ], [], clamp);
  const [line, setLine] = React.useState<number>();
  const room = line === undefined ? undefined
    : line - (amount === undefined ? 0 : Math.ceil(ruler.width(amount, money)) + size.confirmPriceGap);
  const long = room !== undefined && Math.ceil(ruler.width(names.title, name)) > room;
  const first = names.place !== '' || each !== undefined;
  return <View testID="seatLayerConfirmIdentity">
    {ruler.box}
    {first ? <View style={[styles.placeLine, props.besideClose ? styles.besideClose : null]}>
      <View style={styles.place}>
        {names.place === '' ? null : <>
          {props.color === undefined ? null : <View style={styles.dotRoom}>
            <ConfirmFirstLine lineHeight={smallLine}>
              <View style={[styles.dot, { backgroundColor: props.color }]} testID="seatLayerConfirmDot" />
            </ConfirmFirstLine>
          </View>}
          <Text maxFontSizeMultiplier={clamp} style={[styles.small, styles.words, soft]} testID="seatLayerConfirmPlace">
            {seatLayerPickerLineInOrder(names.place)}
          </Text>
        </>}
      </View>
      {each === undefined ? null
        : <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[styles.small, styles.each, soft]} testID="seatLayerConfirmEach">{each}</Text>}
    </View> : null}
    <View
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        if (next > 0) setLine((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
      }}
      style={[styles.nameLine, !first && props.besideClose ? styles.besideClose : null]}
    >
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={clamp}
        style={[name, styles.words, long ? styles.nameLong : null, long ? seatLayerPickerJoinedLetters(names.title) : null]}
        testID="seatLayerConfirmTitle"
      >{seatLayerPickerLineInOrder(names.title)}</Text>
      {amount === undefined ? null
        : <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={money} testID="seatLayerConfirmPrice">{amount}</Text>}
    </View>
    {priceQuiet && price !== undefined
      ? <Text maxFontSizeMultiplier={clamp} style={[styles.small, styles.priceQuiet, soft]} testID="seatLayerConfirmPrice">{price}</Text>
      : null}
  </View>;
}

/** The radii of a corner drawn just inside an edge `inset` wide. */
export function seatLayerPickerInnerCorners(style: ViewStyle, inset: number): ViewStyle {
  const inner: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style)) {
    if (/^border(Top|Bottom)?(Left|Right|Start|End)?Radius$/.test(key) && typeof value === 'number') {
      inner[key] = Math.max(0, value - inset);
    }
  }
  return inner as ViewStyle;
}

/**
 * The card's own box. `docked` is the phone's sheet: it stands on the foot of
 * the screen, so only its top corners are round and only its top edge has a
 * line. Any other card has a hairline all round and one soft shadow.
 *
 * What the card says is clipped to its corners by a box of its own, because on
 * iOS a view that clips its content cannot cast a shadow as well.
 *
 * On a docked card that box paints the ground too. Android draws the ground of a
 * view with a border and round corners a pixel short of every edge, for the
 * border to cover, and at the sides and the foot this one has no border: the map
 * showed through there. A view without a border is painted to its edge.
 */
export function ConfirmCardSurface(props: Readonly<{
  children: React.ReactNode;
  docked?: boolean;
  nodeID: string;
  region?: Pick<SeatLayerPickerBlockedRegionBinding, 'onLayout' | 'ref'>;
  style?: StyleProp<ViewStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const surface = StyleSheet.flatten([
    styles.surface, props.docked ? styles.docked : styles.floating,
    { backgroundColor: props.theme.surface, borderColor: props.theme.divider }, props.style,
  ]) as ViewStyle;
  const edge = typeof surface.borderWidth === 'number' ? surface.borderWidth : 0;
  return <View collapsable={false} onLayout={props.region?.onLayout} ref={props.region?.ref as never} style={surface} testID={props.nodeID}>
    <View style={[
      styles.clip, seatLayerPickerInnerCorners(surface, edge), props.docked ? { backgroundColor: surface.backgroundColor } : null,
    ]}>{props.children}</View>
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  firstLine: { justifyContent: 'center' },
  placeLine: { alignItems: 'flex-end', flexDirection: 'row', marginBottom: size.confirmMetaGap },
  // The close button reaches past the edge the words begin at.
  besideClose: { paddingEnd: size.confirmCloseSize - size.confirmViewInset },
  place: { alignItems: 'flex-start', flexBasis: 0, flexDirection: 'row', flexGrow: 1, flexShrink: 1 },
  dotRoom: { marginEnd: size.confirmHeadGap },
  dot: { borderRadius: size.confirmDot / 2, height: size.confirmDot, width: size.confirmDot },
  small: { ...seatLayerPickerLineStart, fontSize: size.confirmMetaFontSize, fontWeight: '500', lineHeight: smallLine },
  words: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  each: { flexShrink: 0, fontVariant: ['tabular-nums'], fontWeight: '400', marginStart: size.confirmPriceGap },
  nameLine: { alignItems: 'flex-end', flexDirection: 'row' },
  name: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmNameFontSize,
    fontWeight: '700',
    letterSpacing: nameSpacing * size.confirmNameFontSize,
    lineHeight: size.confirmNameFontSize * 1.2,
  },
  nameLong: {
    fontSize: size.confirmNameLongFontSize,
    letterSpacing: nameSpacing * size.confirmNameLongFontSize,
    lineHeight: 25,
  },
  price: {
    flexShrink: 0,
    fontSize: size.confirmPriceFontSize,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    letterSpacing: nameSpacing * size.confirmPriceFontSize,
    lineHeight: size.confirmPriceFontSize * 1.2,
    marginStart: size.confirmPriceGap,
  },
  priceQuiet: { marginTop: size.confirmMetaGap },
  surface: { flexShrink: 1, width: '100%' },
  docked: {
    borderTopEndRadius: radius.confirmSheet,
    borderTopStartRadius: radius.confirmSheet,
    borderTopWidth: seatLayerPickerLineWidth,
  },
  floating: {
    borderRadius: radius.confirmCard,
    borderWidth: seatLayerPickerLineWidth,
    elevation: seatLayerPickerTokens.elevation.confirmCard,
    shadowColor: '#000000',
    shadowOffset: { height: 18, width: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 24,
  },
  clip: { flexShrink: 1, overflow: 'hidden' },
}));
