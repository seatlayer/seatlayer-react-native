import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { SeatLayerPickerBuyerAssetLoader } from './buyerAssetLoader';
import { blendSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import { SeatLayerPickerSeatIcon } from './seatIcons';
import {
  seatLayerPickerSeatNoteHairline, seatLayerPickerSeatNoteToneColors,
  type SeatLayerPickerSeatNote, type SeatLayerPickerSeatNotePalette,
} from './seatNotes';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerFontWeight } from './fontWeight';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerLineStart } from './drawnShape';

/** §3.8.3 — the parts the seat card is assembled from. */

const clamp = seatLayerPickerTokens.type.scaleClamp.card;

export interface ConfirmCardTheme {
  readonly surface: string;
  readonly text: string;
  readonly mutedText: string;
  readonly divider: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly warning: string;
  readonly error: string;
  readonly fontFamily?: string;
}

/** The picker's colours, as the seat card uses them. */
export function seatLayerPickerConfirmCardTheme(
  scope: { readonly resolvedTheme: Pick<SeatLayerPickerThemeData, 'colors' | 'fontFamily'> },
): ConfirmCardTheme {
  const { colors, fontFamily } = scope.resolvedTheme;
  return Object.freeze({
    accent: colors.accent,
    divider: colors.divider,
    error: colors.error ?? colors.accent,
    fontFamily,
    mutedText: colors.mutedText ?? colors.text,
    onAccent: colors.onAccent,
    surface: colors.surface,
    text: colors.text,
    warning: colors.warning ?? colors.text,
  });
}

export type SeatLayerPickerSeatPhotoState = 'loading' | 'ready' | 'missing';

export interface SeatLayerPickerSeatPhoto {
  readonly state: SeatLayerPickerSeatPhotoState;
  readonly source?: string;
}

/**
 * The photograph's bytes for one reference.
 *
 * `undefined` from the loader is "no photograph" for every reason at once, and
 * the reference is evicted on a miss so reopening the seat tries again.
 */
export function useSeatLayerPickerSeatPhoto(
  loader: SeatLayerPickerBuyerAssetLoader | undefined,
  reference: string | undefined,
): SeatLayerPickerSeatPhoto {
  const [photo, setPhoto] = useState<SeatLayerPickerSeatPhoto>(
    () => reference === undefined || loader === undefined ? { state: 'missing' } : { state: 'loading' },
  );
  const liveRef = useRef(0);
  useEffect(() => {
    const generation = ++liveRef.current;
    if (reference === undefined || loader === undefined) {
      setPhoto({ state: 'missing' });
      return () => { liveRef.current += 1; };
    }
    setPhoto({ state: 'loading' });
    void loader.load(reference).then((source) => {
      if (generation !== liveRef.current) return;
      if (typeof source === 'string' && source.length > 0) setPhoto({ state: 'ready', source });
      else {
        loader.evict(reference);
        setPhoto({ state: 'missing' });
      }
    });
    return () => { liveRef.current += 1; };
  }, [loader, reference]);
  return photo;
}

/** What a view's frame shows until its picture is there. */
export function ConfirmViewGround({ theme }: Readonly<{ theme: ConfirmCardTheme }>): React.ReactElement {
  const start = blendSeatLayerPickerColor(theme.accent, theme.surface, 0.22, theme.surface);
  const end = blendSeatLayerPickerColor(theme.text, theme.surface, 0.12, theme.surface);
  return <View pointerEvents="none" style={styles.stripGround}>
    {Array.from({ length: 16 }, (_, index) => <View
      key={index}
      style={{ backgroundColor: blendSeatLayerPickerColor(end, start, index / 15, theme.surface), flex: 1 }}
    />)}
  </View>;
}

/**
 * The strip: the neutral gradient while the bytes are in flight, the image
 * over it on arrival, the pills in the trailing bottom corner and the sight
 * line in the trailing top one. A miss takes the whole slot away.
 */
export function ConfirmPhotoStrip(props: Readonly<{
  photo: SeatLayerPickerSeatPhoto;
  theme: ConfirmCardTheme;
  sightline?: string;
  pills: readonly Readonly<{ kind: string; label: string; accessibilityLabel?: string; onPress: () => void }>[];
  disabled?: boolean;
}>): React.ReactElement {
  const { theme } = props;
  return <View style={styles.strip} testID="seatLayerConfirmPhotoStrip">
    <ConfirmViewGround theme={theme} />
    {props.photo.state === 'ready' && props.photo.source !== undefined
      ? <Image
        accessibilityElementsHidden
        importantForAccessibility="no"
        resizeMode="cover"
        source={{ uri: props.photo.source }}
        style={StyleSheet.absoluteFill}
        testID="seatLayerConfirmPhoto"
      />
      : null}
    {props.sightline === undefined ? null : <View style={[styles.sightPill, { backgroundColor: seatLayerPickerConfirmPlate }]} testID="seatLayerConfirmSightline">
      <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[styles.sightText, { fontFamily: theme.fontFamily }]}>{props.sightline}</Text>
    </View>}
    <View style={styles.stripPills}>
      {props.pills.map((pill) => <Pressable
        accessibilityRole="button"
        accessibilityLabel={pill.accessibilityLabel ?? pill.label}
        accessibilityState={{ disabled: props.disabled === true }}
        disabled={props.disabled}
        key={pill.kind}
        onPress={pill.onPress}
        style={[styles.pill, { backgroundColor: seatLayerPickerConfirmPlate, opacity: props.disabled === true ? 0.5 : 1 }]}
        testID={`seatLayerConfirmPill-${pill.kind}`}
      >
        <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[styles.pillText, { fontFamily: theme.fontFamily }]}>{pill.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}

/**
 * §3.8.9 — a seat's notes, as full-bleed BANDS under the seat's name.
 *
 * No radius, no border and no inset: a band is the card's full width or it is
 * a plate again — four rounded plates inset inside the card's padding read as
 * four small cards floating inside a card. The hairline lives on the JOIN
 * between two bands.
 *
 * `compact` is the wide layout's tap card — a narrower popup floating over the
 * map — so the type comes down a rung and the text inset moves to that card's
 * own leading inset. The bands stay bands.
 */
export function ConfirmSeatNotes(props: Readonly<{
  rows: readonly SeatLayerPickerSeatNote[];
  palette: SeatLayerPickerSeatNotePalette;
  compact?: boolean;
  fontFamily?: string;
  /** The first band's laid-out size: one row is the least a card body shows. */
  onFirstRowLayout?: (event: { nativeEvent: { layout: { height: number } } }) => void;
}>): React.ReactElement | null {
  if (props.rows.length === 0) return null;
  const compact = props.compact === true;
  const hairline = seatLayerPickerSeatNoteHairline(props.palette.divider);
  const size = seatLayerPickerTokens.size;
  const type = seatLayerPickerTokens.type;
  const title = compact ? type.noteTitleCompact : type.noteTitle;
  const body = compact ? type.noteBodyCompact : type.noteBody;
  return <View testID="seatLayerConfirmSeatNotes">
    {props.rows.map((row, index) => {
      const tone = seatLayerPickerSeatNoteToneColors(props.palette, row.tone);
      return <View
        key={row.key}
        onLayout={index === 0 ? props.onFirstRowLayout : undefined}
        style={[styles.noteBand, {
          backgroundColor: tone.ground,
          borderTopColor: hairline,
          // Only BETWEEN bands: the first one's tint is its own edge.
          borderTopWidth: index === 0 ? 0 : seatLayerPickerLineWidth,
          paddingBottom: compact ? size.noteCompactPadY : size.notePadY,
          paddingEnd: compact ? size.noteCompactPadX : size.notePadX,
          paddingStart: compact ? size.noteCompactPadLeading : size.notePadX,
          paddingTop: compact ? size.noteCompactPadY : size.notePadY,
        }]}
        testID={`seatLayerConfirmSeatNote-${row.key}`}
      >
        <SeatLayerPickerSeatIcon
          color={tone.iconInk}
          iconKey={row.iconKey}
          size={compact ? size.noteCompactIconSize : size.noteIconSize}
          style={styles.noteIcon}
        />
        <View style={styles.noteText}>
          <Text
            maxFontSizeMultiplier={clamp}
            style={[styles.noteTitle, {
              color: tone.ink, fontFamily: props.fontFamily,
              fontSize: title.size, fontWeight: seatLayerPickerFontWeight(title.weight),
            }]}
          >{row.title}</Text>
          {row.note === undefined ? null : <Text
            maxFontSizeMultiplier={clamp}
            style={[styles.noteBody, {
              color: tone.bodyInk, fontFamily: props.fontFamily,
              fontSize: body.size, lineHeight: body.size * 1.4,
              fontWeight: seatLayerPickerFontWeight(body.weight),
            }]}
          >{row.note}</Text>}
        </View>
      </View>;
    })}
  </View>;
}

/** The dark plate the words on a photograph stand on, in BOTH themes. */
export const seatLayerPickerConfirmPlate = seatLayerPickerColorAlpha('#0B0F19', 0.62);

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  strip: { height: seatLayerPickerTokens.size.confirmPhotoHeight, overflow: 'hidden', position: 'relative' },
  stripGround: { bottom: 0, flexDirection: 'row', left: 0, position: 'absolute', right: 0, top: 0 },
  stripPills: { bottom: 6, end: 6, flexDirection: 'row', gap: 6, position: 'absolute' },
  pill: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.pill,
    height: seatLayerPickerTokens.size.confirmPillHeight,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  pillText: { color: '#FFFFFF', fontSize: seatLayerPickerTokens.size.confirmInspectChipFontSize, fontWeight: '800' },
  sightPill: {
    borderRadius: seatLayerPickerTokens.radius.pill,
    end: 6,
    paddingHorizontal: seatLayerPickerTokens.size.confirmSightPadX,
    paddingVertical: seatLayerPickerTokens.size.confirmSightPadY,
    position: 'absolute',
    top: 6,
  },
  sightText: { color: '#FFFFFF', fontSize: seatLayerPickerTokens.size.confirmSightFont, fontWeight: '700' },
  noteBand: { alignItems: 'flex-start', flexDirection: 'row' },
  // A point down, matching the reference: the glyph's own box is taller
  // than its cap height, so a flush top reads as a point high.
  noteIcon: { marginEnd: seatLayerPickerTokens.size.noteIconGap, marginTop: 1 },
  noteText: { flexGrow: 1, flexShrink: 1 },
  noteTitle: { ...seatLayerPickerLineStart },
  noteBody: { ...seatLayerPickerLineStart, marginTop: 2 },
}));
