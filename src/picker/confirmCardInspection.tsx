import React from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor } from './colors';
import { ConfidenceTeaser } from './confidenceTeaser';
import type { ConfirmCardTheme } from './confirmCardParts';
import { seatLayerPickerLineWidth } from './lineWidth';
import type { SeatLayerPickerSeatConfidence } from './models';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * §3.8.8 — the seat card's own dimensions inside the 3D venue, and the one row
 * it has there that the map's card does not: the view from the seat and, where
 * the app can open it, the seat's passport.
 */

const size = seatLayerPickerTokens.size;

export const seatLayerPickerImmersiveCard = Object.freeze({
  maxWidth: size.confirmCardImmersiveMaxWidth,
  grid: Object.freeze({
    cellPadding: Object.freeze({
      top: size.confirmImmersiveCellTop,
      side: size.confirmImmersiveCellSide,
      bottom: size.confirmImmersiveCellBottom,
    }),
    longFontSize: size.confirmImmersiveSectionFontSize,
    valueFontSize: size.confirmImmersiveValueFontSize,
  }),
  band: Object.freeze({
    padding: Object.freeze({
      top: size.confirmImmersiveBandPadY,
      bottom: size.confirmImmersiveBandPadY,
      leading: size.confirmImmersiveBandPadX,
      trailing: size.confirmImmersiveBandPadX,
    }),
    priceFontSize: size.confirmImmersiveBandPriceFontSize,
  }),
});

/** The space around the two answers; `below` is whether anything stands over them. */
export function seatLayerPickerImmersiveAnswersPadding(below: boolean): Readonly<{ paddingTop: number; paddingBottom: number }> {
  return {
    paddingTop: below ? size.confirmImmersiveActionGap : size.confirmImmersiveBodyTop,
    paddingBottom: size.confirmImmersiveBodyBottom,
  };
}

export interface ConfirmInspectionProps {
  readonly confidence: SeatLayerPickerSeatConfidence | undefined;
  readonly disabled: boolean;
  readonly passportLabel: string;
  readonly theme: ConfirmCardTheme;
  /** Whether the seat's notes or its ticket types stand right above. */
  readonly underBody: boolean;
  readonly viewLabel: string;
  readonly viewSpokenLabel: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  /** Only where the app opens the passport; without it the detail is plain text. */
  readonly onPassport?: () => void;
  /** Only where the page can open the view from this seat. */
  readonly onSeatView?: () => void;
}

/** Whether the card has anything to draw between its body and its answers. */
export function hasConfirmInspection(props: Pick<ConfirmInspectionProps, 'confidence' | 'onSeatView'>): boolean {
  return props.confidence !== undefined || props.onSeatView !== undefined;
}

export function ConfirmInspection(props: ConfirmInspectionProps): React.ReactElement | null {
  const { confidence, onPassport, onSeatView, theme } = props;
  if (!hasConfirmInspection(props)) return null;
  const passport = confidence !== undefined && onPassport !== undefined;
  return <View onLayout={props.onLayout} testID="seatLayerConfirmInspection">
    {confidence !== undefined && !passport ? <View style={styles.teaser}>
      <ConfidenceTeaser confidence={confidence} passportLabel={props.passportLabel} theme={theme} />
    </View> : null}
    {passport || onSeatView !== undefined ? <View style={[styles.row, {
      paddingTop: size.confirmImmersiveInspectGap + (props.underBody ? 0 : size.confirmImmersiveBodyTop),
    }]}>
      {passport ? <Chip disabled={props.disabled} dot label={props.passportLabel} onPress={onPassport} testID="seatLayerConfirmPassport" theme={theme} /> : null}
      {onSeatView === undefined ? null : <Chip
        disabled={props.disabled} label={props.viewLabel} onPress={onSeatView}
        spoken={props.viewSpokenLabel} testID="seatLayerConfirmSeatView" theme={theme}
      />}
    </View> : null}
  </View>;
}

function Chip({ disabled, dot = false, label, onPress, spoken, testID, theme }: Readonly<{
  disabled: boolean; dot?: boolean; label: string; onPress: () => void; spoken?: string; testID: string; theme: ConfirmCardTheme;
}>): React.ReactElement {
  // The chip is drawn under the platform's hit target, so the press reaches
  // past its paint by the difference.
  const reach = Math.max(0, (size.minimumHitTarget - size.confirmInspectChipHeight) / 2);
  return <Pressable
    accessibilityLabel={spoken ?? label}
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    hitSlop={{ bottom: reach, top: reach }}
    onPress={onPress}
    style={[styles.chip, {
      backgroundColor: blendSeatLayerPickerColor(theme.accent, theme.surface, 0.12, theme.surface),
      borderColor: theme.divider,
      minHeight: seatLayerPickerScaledExtent(size.confirmInspectChipHeight, seatLayerPickerTypeScaleClamp('card')),
    }]}
    testID={testID}
  >
    {dot ? <View style={[styles.dot, { backgroundColor: theme.accent }]} /> : null}
    <Text
      ellipsizeMode="tail"
      maxFontSizeMultiplier={seatLayerPickerTokens.type.scaleClamp.card}
      numberOfLines={1}
      style={[styles.label, { color: theme.text, fontFamily: theme.fontFamily }]}
    >{label}</Text>
  </Pressable>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  teaser: { paddingHorizontal: 10 },
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: 10 },
  chip: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.button,
    borderWidth: seatLayerPickerLineWidth,
    flexBasis: 0,
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  dot: { borderRadius: 3.5, height: 7, width: 7 },
  label: { flexShrink: 1, fontSize: size.confirmInspectChipFontSize, fontWeight: '800' },
}));
