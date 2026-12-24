import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { seatLayerPickerScaledExtent } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import { parseSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerFactSeparator, type SeatLayerPickerConfirmPlace } from './confirmCardIdentity';
import type { ConfirmCardTheme } from './confirmCardParts';
import { seatLayerPickerLineInOrder, seatLayerPickerLineStart } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * What the phone's and the tablet's seat card share: the line that names the
 * seat and its price, and the card's own surface.
 */

const size = seatLayerPickerTokens.size;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;
const nameLine = size.confirmNameFontSize * 1.25;

/** `color` at `share` of its own strength. */
export function seatLayerPickerColorShare(color: string, share: number): string {
  return seatLayerPickerColorAlpha(color, (parseSeatLayerPickerColor(color)?.alpha ?? 1) * share);
}

/**
 * The category's colour as a dot, with the thin ring that keeps a pale colour
 * visible. The rings stand outside `diameter`, and take no room.
 */
export function SeatLayerPickerCategoryDot({ color, diameter, divider, nodeID, surface }: Readonly<{
  color: string;
  diameter: number;
  divider: string;
  nodeID?: string;
  surface: string;
}>): React.ReactElement {
  const round = (extent: number, backgroundColor: string): ViewStyle => ({
    alignItems: 'center', backgroundColor, borderRadius: extent / 2, height: extent, justifyContent: 'center', width: extent,
  });
  return <View accessible={false} style={[round(diameter + 6, seatLayerPickerColorShare(divider, 0.8)), styles.dotRoom]}>
    <View style={round(diameter + 4, surface)}><View style={round(diameter, color)} testID={nodeID} /></View>
  </View>;
}

/**
 * "Row D · Seat 6" as one line that breaks only between its facts, with the
 * dot at the end of the first line. A fact wider than the line has to break
 * inside itself, and does so between its words.
 */
export function seatLayerPickerGluedPlace(place: string, fitsAlone: (fact: string) => boolean): string {
  const facts = place.split(seatLayerPickerFactSeparator);
  return facts.map((fact, index) => {
    const whole = index < facts.length - 1 ? `${fact} \u00b7` : fact;
    return fitsAlone(whole) ? whole.replace(/ /g, '\u00a0') : whole;
  }).join(' ');
}

/**
 * The card's first lines: which seat this is and what it costs, then the
 * category's name.
 *
 * The seat is named in one sentence. Where the sentence does not fit, the
 * section keeps the first line and "Row D · Seat 6" moves to the next one
 * whole, so the row and the seat are always read together. Nothing here is
 * ever cut: a longer name takes another line.
 */
export function ConfirmCardHead(props: Readonly<{
  place: SeatLayerPickerConfirmPlace;
  /** The place for a screen reader. */
  spoken: string;
  color: string;
  /** Words, or `Text` pieces of the one line. */
  categoryName?: React.ReactNode;
  /** Undefined draws none: the page sent none, or the ticket types carry their own. */
  price?: string;
  identityStyle?: StyleProp<TextStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const { place: { section, place }, theme } = props;
  const name = StyleSheet.flatten([
    styles.name, { color: theme.text, fontFamily: theme.fontFamily }, props.identityStyle,
  ]) as TextStyle;
  const sentence = [section, place].filter(Boolean).join(seatLayerPickerFactSeparator);
  const facts = place.split(seatLayerPickerFactSeparator).map((fact, index, all) => index < all.length - 1 ? `${fact} \u00b7` : fact);
  const ruler = useSeatLayerCartBarRuler([sentence, ...facts].map((text) => ({ text, style: name })), [], clamp);
  const [room, setRoom] = React.useState<number>();
  const glued = seatLayerPickerGluedPlace(place, (fact) => room === undefined || Math.ceil(ruler.width(fact, name)) <= room);
  const fits = section === '' || place === '' || room === undefined || Math.ceil(ruler.width(sentence, name)) <= room;
  // In the order they are read: the seat, its price, its category.
  return <View style={styles.head} testID="seatLayerConfirmIdentity">
    <View style={styles.seatLine}>
      <View style={[styles.firstLine, { height: seatLayerPickerScaledExtent(nameLine, clamp) }]}>
        <SeatLayerPickerCategoryDot
          color={props.color} diameter={size.confirmDot} divider={theme.divider} nodeID="seatLayerConfirmDot" surface={theme.surface}
        />
      </View>
      <View
        onLayout={(event) => {
          const next = event.nativeEvent.layout.width;
          if (next > 0) setRoom((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
        }}
        style={styles.words}
      >
        {ruler.box}
        <View accessibilityLabel={props.spoken} accessibilityRole="header" accessible>
          {(section === '' ? [glued] : fits ? [sentence] : [section, glued]).map((line, index) =>
            <Text key={index} maxFontSizeMultiplier={clamp} style={name} testID={`seatLayerConfirmPlace-${index}`}>{seatLayerPickerLineInOrder(line)}</Text>)}
        </View>
      </View>
      {props.price === undefined ? null : <Text
        maxFontSizeMultiplier={clamp}
        numberOfLines={1}
        style={[styles.price, { color: theme.text, fontFamily: theme.fontFamily }]}
        testID="seatLayerConfirmPrice"
      >{props.price}</Text>}
    </View>
    {props.categoryName ? <Text
      maxFontSizeMultiplier={clamp}
      style={[styles.category, { color: theme.mutedText, fontFamily: theme.fontFamily }]}
      testID="seatLayerConfirmCategory"
    >{props.categoryName}</Text> : null}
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
 * The card's own box: the surface, a hairline and one soft shadow.
 *
 * What the card says is clipped to its corners by a box of its own, because on
 * iOS a view that clips its content cannot cast a shadow as well.
 */
export function ConfirmCardSurface(props: Readonly<{
  children: React.ReactNode;
  nodeID: string;
  style?: StyleProp<ViewStyle>;
  theme: ConfirmCardTheme;
}>): React.ReactElement {
  const surface = StyleSheet.flatten([
    styles.surface, { backgroundColor: props.theme.surface, borderColor: props.theme.divider }, props.style,
  ]) as ViewStyle;
  const edge = typeof surface.borderWidth === 'number' ? surface.borderWidth : 0;
  return <View style={surface} testID={props.nodeID}>
    <View style={[styles.clip, seatLayerPickerInnerCorners(surface, edge)]}>{props.children}</View>
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  dotRoom: { margin: -3 },
  head: {
    minHeight: size.confirmIdentityHeight,
    paddingHorizontal: size.confirmHeadPadX,
    paddingTop: size.confirmHeadPadTop,
  },
  seatLine: { alignItems: 'flex-start', flexDirection: 'row' },
  firstLine: { justifyContent: 'center', marginEnd: size.confirmHeadGap },
  words: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  name: { ...seatLayerPickerLineStart, fontSize: size.confirmNameFontSize, fontWeight: '700', lineHeight: nameLine },
  category: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmMetaFontSize,
    fontWeight: '600',
    lineHeight: size.confirmMetaFontSize * 1.3,
    // In line with the seat's name.
    marginStart: size.confirmDot + size.confirmHeadGap,
    marginTop: size.confirmMetaGap,
  },
  price: {
    flexShrink: 0,
    fontSize: size.confirmPriceFontSize,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    lineHeight: size.confirmPriceFontSize * 1.25,
    marginStart: 10,
  },
  surface: {
    borderRadius: seatLayerPickerTokens.radius.confirmCard,
    borderWidth: seatLayerPickerLineWidth,
    elevation: seatLayerPickerTokens.elevation.confirmCard,
    shadowColor: '#000000',
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    width: '100%',
  },
  clip: { flexShrink: 1, overflow: 'hidden' },
}));
