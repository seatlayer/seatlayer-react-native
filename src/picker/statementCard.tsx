import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerLineStart } from './drawnShape';
import { seatLayerPickerStateScaleClamp } from './SeatLayerPickerStateOverlays';
import { sanitizeSeatLayerPickerStyle } from './styles';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * A plain statement about the event, on a neutral text-tinted ground: a title
 * and the lines under it (§3.13.4). A text that is empty is left out.
 */
export function SeatLayerPickerStatementCard({ centred = false, lines, style, testID, theme, title }: Readonly<{
  title: string;
  lines: readonly (string | undefined)[];
  /** Whether the lines stand in the middle rather than under the title's start. */
  centred?: boolean;
  theme: SeatLayerPickerThemeData;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>): React.ReactElement {
  return (
    <View
      style={[
        styles.statement,
        {
          backgroundColor: seatLayerPickerColorAlpha(theme.colors.text, .06),
          borderRadius: seatLayerPickerTokens.radius.base,
        },
        sanitizeSeatLayerPickerStyle(style),
      ]}
      testID={testID}
    >
      {title === '' ? null : (
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={seatLayerPickerStateScaleClamp}
          style={[styles.title, centred ? undefined : seatLayerPickerLineStart, { color: theme.colors.text, fontFamily: theme.fontFamily }]}
        >
          {title}
        </Text>
      )}
      {lines.map((line, index) => line ? (
        <Text
          key={index}
          maxFontSizeMultiplier={seatLayerPickerStateScaleClamp}
          style={[styles.body, centred ? styles.centred : seatLayerPickerLineStart, { color: theme.colors.mutedText, fontFamily: theme.fontFamily }]}
        >
          {line}
        </Text>
      ) : null)}
    </View>
  );
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  statement: { padding: 14, gap: 6 },
  title: { fontSize: 15, fontWeight: '800' },
  body: { fontSize: 13.5, lineHeight: 19 },
  centred: { textAlign: 'center' },
}));
