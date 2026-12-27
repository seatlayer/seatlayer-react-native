import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBold } from './boldText';
import { useSeatLayerCartBarSummary } from './cartBarWords';
import { useSeatLayerCartSpot } from './cartSpot';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles } from './styles';
import { seatLayerPickerTokens } from './tokens.g';

/** "2 tickets" and what they cost, on one line over the button. */
export function SeatLayerPickerWideSummary(): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const summary = useSeatLayerCartBarSummary();
  const spot = useSeatLayerCartSpot();
  // A sale that is over is told by its own statement right above.
  if (summary.closed) return null;
  const { colors, fontFamily } = scope.resolvedTheme;
  const slot = resolveSeatLayerPickerStyles(scope.styles, undefined).peekSummaryText;
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  return <View
    accessibilityLabel={summary.spoken}
    accessibilityLiveRegion="polite"
    accessible
    style={summaryStyles.line}
    testID="seatlayer-wide-summary"
  >
    <Text maxFontSizeMultiplier={clamp} numberOfLines={2} style={[summaryStyles.count, {
      color: colors.text,
      fontFamily, fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.footTotalLabel.weight),
    }, slot]}>{summary.first}</Text>
    {summary.total === '' ? null : <View collapsable={false} ref={spot} style={summaryStyles.amount}>
      <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[summaryStyles.total, {
        color: colors.text,
        fontFamily, fontWeight: seatLayerPickerBold(seatLayerPickerTokens.type.footTotalAmount.weight),
      }]}>{summary.total}</Text>
    </View>}
  </View>;
}

const summaryStyles = StyleSheet.create({
  line: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  count: { flexShrink: 1, fontSize: seatLayerPickerTokens.type.footTotalLabel.size },
  amount: { flexShrink: 0 },
  total: { fontSize: seatLayerPickerTokens.type.footTotalAmount.size, fontVariant: ['tabular-nums'] },
});
