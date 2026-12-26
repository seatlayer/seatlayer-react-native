import React from 'react';
import { Pressable, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerMapPlateLine, useSeatLayerPickerMapPlate } from './mapPlate';
import type { SeatLayerMapControlsProps } from './SeatLayerMapControls';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { sanitizeSeatLayerPickerStyle } from './styles';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerBold } from './boldText';
import { seatLayerPickerJoinedLetters } from './drawnShape';
import type { SeatLayerPickerView } from './buyerViews';

const segmentPaintHeight = seatLayerPickerTokens.size.viewModeButtonHeight;
/** Air between the parts, so the bed reads between them and not only around. */
const segmentGap = 2;
/**
 * The bed the parts stand ON, all round (`picker_map_controls.dart`:
 * `padding: EdgeInsets.all(3)`). Without it the lit half is butted against the
 * track's own hairline, which then prints dark over the accent, and the whole
 * control comes out six points narrow.
 */
const segmentBed = 3;
/**
 * The track's own hairline, which the reference counts as part of the track
 * (`Container`, not `DecoratedBox` — its own comment says so), so the bed the
 * halves stand on is measured INSIDE it.
 */
const trackLine = seatLayerPickerMapPlateLine;
/**
 * The air the Map / 3D / List control carries above its own track so that its press
 * target clears the touch floor. The anchor takes it back, or the track lands
 * a bed's depth below the line the test chip opposite it stands on.
 */
/** A line of text is about this many times its font size tall. */
const lineBox = 1.2;

/**
 * How far a label may grow with the platform's text size: until its line is
 * as tall as the lit half. The map holds the control at its own height, so a
 * taller line would spill out of the pill; past this the words stay at this
 * size instead. Never below 1, which React Native reads as no limit.
 */
export function seatLayerPickerViewModeLabelScaleClamp(fontSize: number): number {
  if (!Number.isFinite(fontSize) || fontSize <= 0) return 1;
  return Math.max(1, segmentPaintHeight / (fontSize * lineBox));
}

export const seatLayerPickerViewModeTrackInset =
  (seatLayerPickerTokens.size.minimumHitTarget -
    seatLayerPickerTokens.size.viewModeControlHeight) / 2;

export function SeatLayerPickerViewModeControlView({
  buyerView,
  offers3D,
  offersList,
  disabled,
  style,
  theme,
  slots,
  strings,
  target,
  onPress,
  onLayout,
}: {
  readonly buyerView: SeatLayerPickerView | undefined;
  /** 3D is there where the venue has it, and the list where the page does. */
  readonly offers3D: boolean;
  readonly offersList: boolean;
  readonly disabled: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly theme: ReturnType<typeof useSeatLayerPickerScope>['resolvedTheme'];
  readonly slots: SeatLayerMapControlsProps['slots'];
  readonly strings: ReturnType<typeof useSeatLayerPickerScope>['strings'];
  readonly target: number;
  readonly onPress: (view: SeatLayerPickerView) => void;
  readonly onLayout?: (width: number) => void;
}): React.ReactElement {
  // A track with the parts INSIDE it. The bed is what tells a buyer that they
  // are one control: painted edge to edge, the lit one reads as a block
  // butted against a button rather than as the thumb of a switch.
  const trackInset = seatLayerPickerViewModeTrackInset;
  const paintInset = (target - segmentPaintHeight) / 2;
  const plate = useSeatLayerPickerMapPlate(theme);
  const segment = (
    label: string,
    spoken: string,
    view: SeatLayerPickerView,
    selected = buyerView === view,
  ) => (
    <Pressable
      key={view}
      accessibilityLabel={spoken}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || selected, selected }}
      disabled={disabled || selected}
      onPress={() => onPress(view)}
      style={({ pressed }) => ({
        alignItems: 'center',
        height: target,
        justifyContent: 'center',
        minWidth: theme.layout.viewModeButtonMinWidth,
        opacity: disabled ? 0.45 : pressed && !selected ? 0.72 : 1,
        paddingHorizontal: 8,
      })}
    >
      <View
        pointerEvents="none"
        style={[
          {
            backgroundColor: selected ? theme.colors.accent : 'transparent',
            borderRadius: seatLayerPickerTokens.radius.pill,
            bottom: paintInset,
            left: 0,
            position: 'absolute',
            right: 0,
            top: paintInset,
          },
          slots?.mapControlButton,
        ]}
      />
      <Text
        maxFontSizeMultiplier={seatLayerPickerViewModeLabelScaleClamp(theme.layout.viewModeLabelFontSize)}
        style={[
          {
            color: selected ? theme.colors.onAccent : theme.colors.mutedText,
            fontFamily: theme.fontFamily,
            fontSize: theme.layout.viewModeLabelFontSize,
            fontWeight: seatLayerPickerBold(800),
            // Four hundredths of the label's own size, as the reference sets it.
            letterSpacing: theme.layout.viewModeLabelFontSize * .04,
            ...seatLayerPickerJoinedLetters(label),
          },
          slots?.mapControlLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View onLayout={(event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      if (!Number.isFinite(width) || width < 0) return;
      try { onLayout?.(width); } catch { /* Host observation remains isolated. */ }
    }} style={[
      { height: target, paddingHorizontal: segmentBed + trackLine, position: 'relative' },
      sanitizeSeatLayerPickerStyle(style),
      { height: target, paddingHorizontal: segmentBed + trackLine, position: 'relative' },
    ]}>
      <View
        pointerEvents="none"
        style={{
          ...plate,
          bottom: trackInset,
          left: 0,
          position: 'absolute',
          right: 0,
          top: trackInset,
        }}
      />
      <View
        accessibilityRole="tablist"
        accessibilityLabel={strings.translate('venueView')}
        style={{ columnGap: segmentGap, flexDirection: 'row', height: target }}
      >
        {segment(strings.translate('mapView'), strings.translate('flat2dMap'), 'map')}
        {offers3D
          ? segment(strings.translate('venue3D'), strings.translate('interactive3dVenueView'), 'venue3d')
          : null}
        {offersList
          ? segment(strings.translate('listView'), strings.translate('chooseFromList'), 'list')
          : null}
      </View>
    </View>
  );
}
