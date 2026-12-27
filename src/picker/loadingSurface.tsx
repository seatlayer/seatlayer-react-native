import React, { useRef } from 'react';
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerLineWidth } from './lineWidth';
import { useSeatLayerPickerLoadingBreath } from './loadingBreath';
import { SeatLayerLoadingGivesWay } from './loadingGivesWay';
import type { SeatLayerPickerStringResolver } from './locale';
import {
  resolveSeatLayerPickerStyles,
  sanitizeSeatLayerPickerStyle,
  type SeatLayerPickerStyles,
  type SeatLayerPickerThemeStyles,
} from './styles';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * §3.13.1. The loading surface draws the **venue silhouette**, not a spinner:
 * three concentric seating shells around a stage, in the accent at low opacity
 * and breathing slowly, with a thin indeterminate progress strip at the top of
 * the map. The sentence `strings.loading` is announced but not drawn.
 *
 * The shells are the upper halves of round views rather than paths, so this
 * needs no SVG dependency.
 */

type Slots = Pick<SeatLayerPickerStyles, 'statusContainer'>;

export interface SeatLayerPickerLoadingSurfaceProps {
  readonly theme: SeatLayerPickerThemeData;
  readonly strings: SeatLayerPickerStringResolver;
  readonly themeStyles?: SeatLayerPickerThemeStyles;
  readonly slots?: Slots;
  readonly style?: StyleProp<ViewStyle>;
  /** Fraction of the strip that is lit, 0..1. Indeterminate by default. */
  readonly progress?: number;
  /** The opening has run long: say so under the venue. */
  readonly slow?: boolean;
  /** The venue's own blocks stand on the page under this surface: all but its words gives way to them. */
  readonly venueShown?: boolean;
}

/** Outer to inner, as fractions of the drawing's width. */
const shellScales = [0.96, 0.74, 0.52] as const;
const shellOpacities = [0.12, 0.18, 0.26] as const;
const stripHeight = 2;

export function SeatLayerPickerLoadingSurface(
  props: SeatLayerPickerLoadingSurfaceProps,
): React.ReactElement {
  const slots = resolveSeatLayerPickerStyles(props.themeStyles, props.slots);
  const accent = props.theme.colors.accent;
  const lit = typeof props.progress === 'number' && Number.isFinite(props.progress)
    ? Math.max(0, Math.min(1, props.progress))
    : 0.35;
  return (
    <LoadingRoom
      look={[
        styles.root,
        { backgroundColor: props.theme.colors.background },
        slots.statusContainer,
        sanitizeSeatLayerPickerStyle(props.style),
      ]}
      shown={props.venueShown === true}
      slow={props.slow === true}
      strings={props.strings}
      theme={props.theme}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.strip}
      >
        <View
          style={{
            backgroundColor: seatLayerPickerColorAlpha(accent, 0.85),
            height: stripHeight,
            width: `${lit * 100}%`,
          }}
        />
      </View>
      <VenueSilhouette accent={accent} />
      {props.slow === true && props.venueShown !== true ? <Text
        accessible={false}
        style={[styles.slow, { color: props.theme.colors.mutedText, fontFamily: props.theme.fontFamily }]}
      >{props.strings.translate('loadingTakingLonger')}</Text> : null}
    </LoadingRoom>
  );
}

/** Three rows of seating round a stage. The box cuts the circles at the stage's foot. */
function VenueSilhouette({ accent }: Readonly<{ accent: string }>): React.ReactElement {
  const breath = useSeatLayerPickerLoadingBreath();
  return (
    <Animated.View
      accessible={false} pointerEvents="none" style={[styles.venue, { opacity: breath }]} testID="seatlayer-loading-venue"
    >
      <View style={styles.hall}>
        {shellScales.map((scale, index) => (
          <View
            key={scale}
            style={[
              styles.shell,
              {
                borderColor: seatLayerPickerColorAlpha(accent, shellOpacities[index]!),
                top: `${(1 - scale) * 100}%`,
                width: `${scale * 100}%`,
              },
            ]}
          />
        ))}
        <View style={[styles.stage, { backgroundColor: seatLayerPickerColorAlpha(accent, 0.34) }]} />
      </View>
    </Animated.View>
  );
}

/**
 * The surface itself, which takes the taps and has the sentence for a screen
 * reader for as long as the map loads.
 *
 * What is drawn on it leaves once the venue stands on the page. The words of a
 * slow load are then drawn on a pill, to be read over the venue.
 */
function LoadingRoom({ children, look, shown, slow, strings, theme }: Readonly<{
  children: React.ReactNode;
  look: StyleProp<ViewStyle>;
  shown: boolean;
  slow: boolean;
  strings: SeatLayerPickerStringResolver;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const wasDrawn = useRef(!shown);
  if (!shown) wasDrawn.current = true;
  const words = strings.translate(slow ? 'loadingTakingLonger' : 'loading');
  return (
    <View
      // A plain view with a label is no element for VoiceOver.
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={words}
      style={shown ? styles.root : look}
      testID="seatlayer-loading-surface"
    >
      {!shown ? children
        // Mounted after the venue, there is nothing to take away.
        : wasDrawn.current ? <SeatLayerLoadingGivesWay style={look}>{children}</SeatLayerLoadingGivesWay> : null}
      {shown && slow ? <View pointerEvents="none" style={styles.foot}>
        <View style={[styles.pill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.divider }]}>
          <Text accessible={false} style={[styles.pillWords, { color: theme.colors.text, fontFamily: theme.fontFamily }]}>{words}</Text>
        </View>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { alignItems: 'center', bottom: 24, left: 16, position: 'absolute', right: 16 },
  pill: {
    borderRadius: seatLayerPickerTokens.radius.pill,
    borderWidth: seatLayerPickerLineWidth,
    maxWidth: 312,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pillWords: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  slow: { bottom: 24, fontSize: 13, left: 24, lineHeight: 18, position: 'absolute', right: 24, textAlign: 'center' },
  root: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  strip: { left: 0, position: 'absolute', right: 0, top: 0 },
  // Its width is known here before `hall` makes a height of it: on one view the
  // height would come of 78% also where `maxWidth` cuts that, and show whole rings.
  venue: { maxHeight: '70%', maxWidth: 420, overflow: 'hidden', width: '78%' },
  hall: { alignItems: 'center', aspectRatio: 2, overflow: 'hidden', width: '100%' },
  shell: { aspectRatio: 1, borderRadius: 999, borderWidth: 16, position: 'absolute' },
  stage: { borderRadius: 4, bottom: 0, height: 14, position: 'absolute', width: '24%' },
});
