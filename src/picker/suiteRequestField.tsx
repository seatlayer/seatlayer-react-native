import React, { useRef, useState } from 'react';
import {
  StyleSheet, Text, TextInput, useWindowDimensions, View,
  type LayoutChangeEvent, type TextInputProps,
} from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerLineStart } from './drawnShape';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/** The field the buyer types in, and how it is reached from the one before it. */
export type SeatLayerSuiteFieldInput = Pick<TextInput, 'focus'>;

const line = 22;
const padY = 13;
const messageLines = Object.freeze({ least: 2, most: 5 });

const kinds = {
  name: {
    autoCapitalize: 'words', autoComplete: 'name', autoCorrect: false, importantForAutofill: 'yes',
    returnKeyType: 'next', spellCheck: false, submitBehavior: 'submit', textContentType: 'name',
  },
  email: {
    autoCapitalize: 'none', autoComplete: 'email', autoCorrect: false, importantForAutofill: 'yes',
    keyboardType: 'email-address', returnKeyType: 'next', spellCheck: false, submitBehavior: 'submit',
    textContentType: 'emailAddress',
  },
  phone: {
    autoComplete: 'tel', autoCorrect: false, importantForAutofill: 'yes', keyboardType: 'phone-pad',
    returnKeyType: 'next', submitBehavior: 'submit', textContentType: 'telephoneNumber',
  },
  message: {
    autoCapitalize: 'sentences', autoComplete: 'off', importantForAutofill: 'no', multiline: true,
  },
} as const satisfies Record<string, TextInputProps>;

/** One field of the form: its name over it, and what is wrong with it under it. */
export function SeatLayerSuiteField(props: Readonly<{
  kind: keyof typeof kinds;
  label: string;
  /** What the field starts with; the platform keeps the text from then on. */
  typed: string;
  limit: number;
  /** What is wrong with it; null for nothing. */
  wrong: string | null;
  theme: SeatLayerPickerThemeData;
  input: (input: SeatLayerSuiteFieldInput | null) => void;
  onChange: (text: string) => void;
  onFocus: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
  /** The keyboard's way to the next field. */
  onNext?: () => void;
}>): React.ReactElement {
  const { kind, theme: { colors, fontFamily, themeMode }, wrong } = props;
  const { fontScale = 1 } = useWindowDimensions();
  const [typing, setTyping] = useState(false);
  // A new start text would replace what the buyer has typed since.
  const start = useRef(props.typed).current;
  const muted = colors.mutedText ?? colors.text;
  const error = colors.error ?? colors.accent;
  const edge = typing ? 2 : 1;
  const tall = (lines: number) => Math.ceil(lines * line * fontScale) + padY * 2;
  const message = kind === 'message';
  // The field says its own name and what is wrong with it, as one thing to read.
  const unread = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no' } as const;
  return <View onLayout={props.onLayout} style={styles.field} testID={`seatLayerSuiteField-${kind}`}>
    {props.label === '' ? null : <Text {...unread} style={[styles.label, { color: muted, fontFamily }]}>{props.label}</Text>}
    <TextInput
      {...kinds[kind] as TextInputProps}
      accessibilityLabel={[props.label, wrong].filter(Boolean).join(', ')}
      cursorColor={colors.accent}
      defaultValue={start}
      keyboardAppearance={themeMode}
      maxLength={props.limit}
      onBlur={() => setTyping(false)}
      onChangeText={props.onChange}
      onFocus={() => { setTyping(true); props.onFocus(); }}
      onSubmitEditing={props.onNext}
      ref={props.input}
      selectionColor={colors.accent}
      style={[styles.input, {
        backgroundColor: blendSeatLayerPickerColor(colors.background, colors.surface, .55, colors.surface),
        borderColor: wrong !== null ? error : typing ? colors.accent : seatLayerPickerColorAlpha(muted, .6),
        // The border grows into the padding, so the text stays where it is.
        borderWidth: edge,
        color: colors.text,
        fontFamily,
        paddingHorizontal: 13 - edge,
        paddingVertical: padY - edge,
      }, message
        ? { maxHeight: tall(messageLines.most), minHeight: tall(messageLines.least), textAlignVertical: 'top' }
        : { minHeight: Math.max(48, tall(1)), textAlignVertical: 'center' }]}
      testID={`seatLayerSuiteInput-${kind}`}
      underlineColorAndroid="transparent"
    />
    {wrong === null ? null : <Text {...unread} style={[styles.wrong, { color: error, fontFamily }]}>{wrong}</Text>}
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  field: { marginTop: 14 },
  label: { ...seatLayerPickerLineStart, fontSize: 13, fontWeight: '600', lineHeight: 17, marginBottom: 6 },
  input: { borderRadius: seatLayerPickerTokens.radius.control, fontSize: 16, fontWeight: '500' },
  wrong: { ...seatLayerPickerLineStart, fontSize: 13, fontWeight: '600', lineHeight: 18, marginTop: 6 },
}));
