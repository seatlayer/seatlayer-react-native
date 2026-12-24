import React from 'react';
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { useSeatLayerPickerMapPlate } from './mapPlate';
import type { SeatLayerPickerStyles } from './styles';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

const size = seatLayerPickerTokens.size;

/** How far a level's name grows with the text size, in the list as in the strip. */
export const seatLayerPickerLevelTextClamp = 2;

/** The button the list stands over, in the window's own coordinates. */
export interface SeatLayerPickerLevelAnchor {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface SeatLayerPickerLevelChoice {
  readonly id: string;
  readonly name: string;
  /** What stands at the end of its row: "From \u20ac140". */
  readonly note?: string;
}

export interface SeatLayerPickerLevelGroup {
  readonly chosen: string | undefined;
  readonly levels: readonly SeatLayerPickerLevelChoice[];
  readonly onChoose: (id: string) => void;
  /** Said over the group where the list has more than one. */
  readonly title: string;
}

/**
 * The levels of a venue, one row each, in a list that opens upwards from the
 * level button: under the button is the cart. In 3D its areas are a second group.
 * A press beside the list closes it.
 */
export function SeatLayerPickerLevelList(props: Readonly<{
  anchor: SeatLayerPickerLevelAnchor | undefined;
  busy: boolean;
  closeLabel: string;
  groups: readonly SeatLayerPickerLevelGroup[];
  insets: Readonly<{ top: number; bottom: number }>;
  onClose: () => void;
  styles: SeatLayerPickerStyles;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const { anchor, styles, theme } = props;
  const window = useWindowDimensions();
  const plate = useSeatLayerPickerMapPlate(theme);
  // The chosen level is read, not only seen: the accent as far as the plate allows.
  const plateColor = String(plate.backgroundColor);
  const accent = seatLayerPickerReadableAccent(theme.colors.accent, plateColor, plateColor, theme.colors.text);
  const inset = size.mapAnchorInset;
  // Its edge is in line with the button's, on the side of the screen the button is on.
  const left = anchor?.x ?? 0;
  const right = anchor === undefined ? window.width : window.width - anchor.x - anchor.width;
  const [before, after] = I18nManager.isRTL ? [right, left] : [left, right];
  const atStart = before <= after;
  return <View style={nativeStyles.cover}>
    <Pressable
      accessibilityLabel={props.closeLabel}
      accessibilityRole="button"
      onPress={props.onClose}
      style={nativeStyles.beside}
      testID="seatlayer-level-list-beside"
    />
    <View
      pointerEvents="box-none"
      style={[nativeStyles.place, {
        alignItems: atStart ? 'flex-start' : 'flex-end',
        paddingEnd: Math.max(inset, atStart ? 0 : after),
        paddingStart: Math.max(inset, atStart ? before : 0),
        paddingTop: props.insets.top + inset,
      }, anchor === undefined
        ? { bottom: props.insets.bottom + inset }
        : { height: Math.max(0, anchor.y - listGap) }]}
    >
      <View
        accessibilityRole="menu"
        style={[plate, nativeStyles.list, {
          borderColor: theme.colors.divider,
          minWidth: Math.max(anchor?.width ?? 0, size.levelListMinWidth),
        }, styles.floorStripContainer]}
        testID="seatlayer-level-list"
      >
        <ScrollView contentContainerStyle={nativeStyles.rows} style={nativeStyles.scroller}>
          {props.groups.map((group, index) => <React.Fragment key={group.title}>
          {props.groups.length < 2 ? null : <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={seatLayerPickerLevelTextClamp}
            style={[
              nativeStyles.title,
              { color: theme.colors.mutedText, fontFamily: theme.fontFamily },
              index === 0 ? null : [nativeStyles.next, { borderTopColor: theme.colors.divider }],
            ]}
          >{group.title}</Text>}
          {group.levels.map((level) => {
            const chosen = level.id === group.chosen;
            const ink = chosen ? accent : theme.colors.text;
            return <Pressable
              accessibilityLabel={level.note === undefined ? level.name : `${level.name}, ${level.note}`}
              accessibilityRole="menuitem"
              accessibilityState={{ busy: props.busy, disabled: props.busy, selected: chosen }}
              disabled={props.busy}
              key={level.id}
              onPress={() => group.onChoose(level.id)}
              style={({ pressed }) => [nativeStyles.row, pressed ? nativeStyles.pressed : null]}
            >
              <View accessible={false} style={[nativeStyles.rowPaint, styles.floorChip]}>
                <Text
                  maxFontSizeMultiplier={seatLayerPickerLevelTextClamp}
                  style={[nativeStyles.name, { color: ink, fontFamily: theme.fontFamily }, styles.floorChipText]}
                >{level.name}</Text>
                {level.note === undefined ? null : <Text
                  maxFontSizeMultiplier={seatLayerPickerLevelTextClamp}
                  style={[nativeStyles.note, { color: theme.colors.mutedText, fontFamily: theme.fontFamily }]}
                >{level.note}</Text>}
                <View style={nativeStyles.mark}>
                  {chosen ? <SeatLayerPickerUiGlyph color={ink} name="check" size={18} /> : null}
                </View>
              </View>
            </Pressable>;
          })}
          </React.Fragment>)}
        </ScrollView>
      </View>
    </View>
  </View>;
}

/** The air between the button and the list over it. */
const listGap = 8;

const nativeStyles = seatLayerPickerBoldStyles(StyleSheet.create({
  cover: { flex: 1 },
  beside: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  place: { justifyContent: 'flex-end', left: 0, position: 'absolute', right: 0, top: 0 },
  list: { borderRadius: size.levelListRadius, flexShrink: 1, maxWidth: '100%' },
  scroller: { flexGrow: 0, flexShrink: 1 },
  rows: { paddingVertical: 8 },
  row: { minHeight: size.minimumHitTarget },
  pressed: { opacity: 0.6 },
  rowPaint: { alignItems: 'center', flexDirection: 'row', flexGrow: 1, gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  name: { ...seatLayerPickerLineStart, flex: 1, fontSize: size.levelButtonFontSize + 1, fontWeight: '600' },
  note: { flexShrink: 0, fontSize: size.levelButtonFontSize, fontWeight: '500' },
  mark: { width: 18 },
  title: { ...seatLayerPickerLineStart, fontSize: size.levelButtonFontSize - 2, fontWeight: '700', paddingBottom: 2, paddingHorizontal: 14, paddingTop: 6 },
  next: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 6, paddingTop: 12 },
}));
