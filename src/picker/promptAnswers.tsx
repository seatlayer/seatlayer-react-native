import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { seatLayerPickerTokens } from './tokens.g';

export interface SeatLayerPickerPromptAnswer {
  readonly busy: boolean;
  readonly disabled: boolean;
  readonly label: string;
  readonly onPress: () => void;
  /** `true` turns a ring before the word, on a button that keeps its colour; `false` keeps the room for it. */
  readonly ring?: boolean;
}

/** What the app's own styles put on the two answers. */
export type SeatLayerPickerPromptAnswerStyles = Readonly<{
  primary: StyleProp<ViewStyle> | undefined;
  primaryText: StyleProp<TextStyle> | undefined;
  secondary: StyleProp<ViewStyle> | undefined;
  secondaryText: StyleProp<TextStyle> | undefined;
}>;

type PromptScope = Pick<SeatLayerPickerScopeValue, 'resolvedTheme'>;

export function SeatLayerPickerPromptButton({
  label, accessibilityLabel, disabled, busy, primary, onPress, ring = false, scope, styles, whole = false,
}: SeatLayerPickerPromptAnswer & Readonly<{
  /** The button has a line of its own. */
  whole?: boolean;
  accessibilityLabel?: string; primary: boolean;
  scope: PromptScope; styles: SeatLayerPickerPromptAnswerStyles;
}>): React.ReactElement {
  const { colors, fontFamily } = scope.resolvedTheme;
  const surface = primary ? styles.primary : styles.secondary;
  const text = primary ? styles.primaryText : styles.secondaryText;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled, busy }} disabled={disabled} onPress={onPress} style={whole ? stylesNative.wholeHit : stylesNative.hit}>
    <View style={[stylesNative.buttonPaint, { backgroundColor: primary ? colors.accent : colors.surface, borderColor: primary ? colors.accent : colors.divider, borderRadius: seatLayerPickerTokens.radius.button, opacity: disabled && !ring ? .5 : 1 }, ring ? stylesNative.ringing : null, surface]}>
      {ring ? <ActivityIndicator color={primary ? colors.onAccent : colors.text} size="small" /> : null}
      <Text style={[stylesNative.buttonText, { color: primary ? colors.onAccent : colors.text, fontFamily }, ring ? stylesNative.ringed : null, text]}>{label}</Text>
    </View>
  </Pressable>;
}

/**
 * The two answers of a question, side by side. Where a word of either does not
 * fit its half they stand one over the other, the primary answer first: a word
 * is never broken in the middle.
 */
export function SeatLayerPickerPromptAnswers({ primary, scope, secondary, styles }: Readonly<{
  primary: SeatLayerPickerPromptAnswer; scope: PromptScope; secondary: SeatLayerPickerPromptAnswer;
  styles: SeatLayerPickerPromptAnswerStyles;
}>): React.ReactElement {
  const [room, setRoom] = useState<number>();
  const drawn = (slot: StyleProp<TextStyle>) => StyleSheet.flatten([
    stylesNative.buttonText, { fontFamily: scope.resolvedTheme.fontFamily }, slot,
  ]) as TextStyle;
  const words = [[primary.label, drawn(styles.primaryText)], [secondary.label, drawn(styles.secondaryText)]] as const;
  const parts = words.flatMap(([label, style], index) =>
    label.split(/\s+/).filter(Boolean).map((text) => ({ first: index === 0, style, text })));
  const ruler = useSeatLayerCartBarRuler(parts, [], anyTextSize);
  const half = room === undefined ? undefined : (room - answerGap) / 2 - answerSides;
  // The ring takes its room before it turns, so nothing moves under the press.
  const ring = primary.ring === undefined ? 0 : ringSide + ringGap;
  const stacked = half !== undefined && parts.some(({ first, style, text }) => Math.ceil(ruler.width(text, style)) > half - (first ? ring : 0));
  const button = (answer: SeatLayerPickerPromptAnswer, isPrimary: boolean) =>
    <SeatLayerPickerPromptButton key={isPrimary ? 'primary' : 'secondary'} {...answer} primary={isPrimary} scope={scope} styles={styles} whole={stacked} />;
  return <View
    onLayout={(event) => {
      const next = event.nativeEvent.layout.width;
      if (next > 0) setRoom((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
    }}
    style={[stylesNative.actions, stacked ? stylesNative.stacked : null]}
    testID="seatlayer-prompt-answers"
  >
    {ruler.box}
    {stacked ? [button(primary, true), button(secondary, false)] : [button(secondary, false), button(primary, true)]}
  </View>;
}

/** The gap between the two answers, and the room beside a word. */
const answerGap = 10;
const answerPadX = 10;
/** Both paddings and both edges of a button. */
const answerSides = (answerPadX + 1) * 2;
/** The platform's small ring, and the gap to the word after it. */
const ringSide = 20;
const ringGap = 8;
/** These words grow with every text size the platform offers. */
const anyTextSize = 100;

const stylesNative = seatLayerPickerBoldStyles(StyleSheet.create({
  hit: { flex: 1, minHeight: seatLayerPickerTokens.size.minimumHitTarget, justifyContent: 'center' },
  wholeHit: { minHeight: seatLayerPickerTokens.size.minimumHitTarget, justifyContent: 'center' },
  buttonPaint: { flexGrow: 1, minHeight: seatLayerPickerTokens.size.confirmActionHeight, justifyContent: 'center', alignItems: 'center', borderWidth: 1, paddingHorizontal: answerPadX, paddingVertical: 4 },
  ringing: { flexDirection: 'row', gap: ringGap },
  ringed: { flexShrink: 1 },
  buttonText: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  actions: { flexDirection: 'row', gap: answerGap, marginTop: 14 },
  stacked: { flexDirection: 'column' },
}));
