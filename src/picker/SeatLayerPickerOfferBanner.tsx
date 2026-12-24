import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor } from './colors';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import type { SeatLayerTicketOffer } from './offer';
import { SeatLayerOfferMark } from './offerMark';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { sanitizeSeatLayerPickerStyle } from './styles';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

export interface SeatLayerPickerOfferBannerProps {
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * The banner of the ticket offer that runs, or of the next one (§3.13.18): its
 * name, its price, how many tickets are left and when it ends. Draws nothing on
 * an event without one. The words are the page's.
 *
 * It is no live region: the time left changes with each minute.
 */
export function SeatLayerPickerOfferBanner(props: SeatLayerPickerOfferBannerProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  // Over the check for an offer, so the words stay open while a new minute lands.
  const [open, setOpen] = useState(false);
  const offer = scope.snapshot?.offer;
  if (offer === undefined) return null;
  const theme = scope.resolvedTheme;
  const { colors } = theme;
  const paint = bannerPaint(theme, offer.earlyBird);
  const spoken = [offer.kicker, offer.name, offer.line].filter(Boolean).join(', ');
  const parts = { ink: paint.ink, offer, theme };
  return <View
    style={[
      styles.banner,
      { backgroundColor: paint.ground, borderColor: paint.edge },
      sanitizeSeatLayerPickerStyle(props.style),
    ]}
    testID="seatlayer-offer-banner"
  >
    {offer.kicker === null
      // An offer on some ticket types: its name, and its end at the other side.
      ? <View accessible accessibilityLabel={spoken} style={styles.short} testID="seatlayer-offer-words">
        <OfferName {...parts} />
        <OfferLine {...parts} />
      </View>
      : <View style={styles.head}>
        <View
          accessible
          accessibilityLabel={spoken}
          style={[styles.whole, offer.detail === null ? null : styles.besideInfo]}
          testID="seatlayer-offer-words"
        >
          <Text
            maxFontSizeMultiplier={clamp}
            style={[styles.kicker, { color: paint.ink, fontFamily: theme.fontFamily }]}
          >{offer.kicker}</Text>
          <OfferName {...parts} />
          <OfferLine {...parts} />
        </View>
        {offer.detail === null ? null : <Pressable
          accessibilityLabel={offer.detailLabel ?? offer.name}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((current) => !current)}
          style={({ pressed }) => [styles.info, pressed ? styles.pressed : null]}
          testID="seatlayer-offer-info"
        >
          <SeatLayerPickerUiGlyph color={open ? colors.text : colors.mutedText} name={open ? 'infoOpen' : 'info'} size={infoSize} />
        </Pressable>}
      </View>}
    {offer.kicker !== null && offer.detail !== null && open
      ? <View style={[styles.detail, { borderTopColor: colors.divider }]}>
        <Text
          maxFontSizeMultiplier={clamp}
          style={[styles.detailText, { color: colors.mutedText, fontFamily: theme.fontFamily }]}
          testID="seatlayer-offer-detail"
        >{offer.detail}</Text>
      </View>
      : null}
  </View>;
}

type PartProps = Readonly<{ ink: string; offer: SeatLayerTicketOffer; theme: SeatLayerPickerThemeData }>;

function OfferName({ ink, offer, theme }: PartProps): React.ReactElement {
  return <View style={styles.nameRow}>
    <SeatLayerOfferMark
      color={ink}
      earlyBird={offer.earlyBird}
      size={offer.earlyBird ? size.offerMarkLargeSize : size.offerMarkSize}
      theme={theme}
    />
    <Text
      maxFontSizeMultiplier={clamp}
      style={[styles.name, { color: theme.colors.text, fontFamily: theme.fontFamily }]}
    >{offer.name}</Text>
  </View>;
}

function OfferLine({ offer, theme }: PartProps): React.ReactElement | null {
  if (offer.line === '') return null;
  return <Text
    maxFontSizeMultiplier={clamp}
    style={[styles.line, { color: theme.colors.mutedText, fontFamily: theme.fontFamily }]}
  >{offer.line}</Text>;
}

/** Gold for an early bird, a wash of the accent for any other offer. */
function bannerPaint(
  { colors, themeMode }: SeatLayerPickerThemeData, earlyBird: boolean,
): Readonly<{ edge: string; ground: string; ink: string }> {
  const { offerGold } = seatLayerPickerTokens.color[themeMode];
  // The gold is mixed into the page's own ground on light: into the grey of a
  // card it turns muddy.
  const under = themeMode === 'dark' ? colors.surface : colors.background;
  const ground = earlyBird
    ? blendSeatLayerPickerColor(offerGold, under, 0.14, under)
    : blendSeatLayerPickerColor(colors.accent, colors.surface, 0.08, colors.surface);
  const line = blendSeatLayerPickerColor(colors.divider, colors.surface, 1, colors.surface);
  return {
    edge: earlyBird
      ? blendSeatLayerPickerColor(offerGold, under, 0.58, offerGold)
      : blendSeatLayerPickerColor(colors.accent, line, 0.34, colors.divider),
    ground,
    ink: seatLayerPickerReadableAccent(colors.accent, ground, ground, colors.text),
  };
}

const { radius, size } = seatLayerPickerTokens;
const clamp = seatLayerPickerTypeScaleClamp('sheet');
const infoSize = 18;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  banner: { borderRadius: radius.peekButton, borderWidth: seatLayerPickerLineWidth },
  short: {
    alignItems: 'center',
    columnGap: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    rowGap: 2,
  },
  head: { flexDirection: 'row' },
  whole: { flex: 1, gap: 3, padding: size.offerPad },
  besideInfo: { paddingEnd: 0 },
  kicker: { ...seatLayerPickerLineStart, fontSize: 11, fontWeight: '700', lineHeight: 11 * 1.3 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 6, maxWidth: '100%' },
  name: { ...seatLayerPickerLineStart, flexShrink: 1, fontSize: 14, fontWeight: '800', lineHeight: 14 * 1.3 },
  line: { ...seatLayerPickerLineStart, fontSize: 12, fontVariant: ['tabular-nums'], lineHeight: 12 * 1.35 },
  info: { alignItems: 'center', height: size.minimumHitTarget, justifyContent: 'center', width: size.minimumHitTarget },
  pressed: { opacity: 0.72 },
  detail: {
    borderTopWidth: seatLayerPickerLineWidth,
    marginBottom: size.offerPad,
    marginHorizontal: size.offerPad,
    paddingTop: 9,
  },
  detailText: { ...seatLayerPickerLineStart, fontSize: 12, lineHeight: 12 * 1.4 },
}));
