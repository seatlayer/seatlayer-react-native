import React from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerBezier } from './cardPresence';
import { ConfirmLookButton, type ConfirmCardLook } from './confirmCardAnswers';
import { seatLayerPickerPicturePlate, seatLayerPickerPlateInk, type ConfirmCardTheme } from './confirmCardTheme';
import { resolveSeatLayerPickerMotion } from './motion';
import { seatLayerPickerSeatIdentity } from './pendingConfirmationState';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import type { SeatLayerPickerSeatEvidence } from './seatConfirmationRemoval';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import type { SelectedSeat } from '../types';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * The view from the seat, at the top of its card.
 *
 * "How is it from there" is the question behind the question, so the view comes
 * first and takes the card's whole width: the venue's own photograph, or the
 * picture that the page draws.
 */

/** The two pictures of one question's seat: undefined until it is known, null where there is none. */
interface SeatViews {
  readonly question: string;
  readonly photo?: string | null;
  readonly still?: string | null;
}

export interface ConfirmSeatView {
  /** The venue's own photograph, or the picture the page draws. */
  readonly kind: 'photo' | 'still';
  /** Undefined while the picture is on its way. */
  readonly source: string | undefined;
  /** The picture came, and cannot be shown. */
  readonly onBroken: () => void;
}

/** The pictures of a card that went because the view from a seat covers the map. */
const covered = new WeakMap<object, SeatViews>();
const noSeatView = () => undefined;
const ignore = () => undefined;
const noSeatViewSubscription = () => () => undefined;

/**
 * The view for the card's frame, or undefined where the card has none: the
 * venue's own photograph, and without it the picture the page draws.
 *
 * Each is asked for once, when the card is up, and kept for as long as the card
 * asks about the same seat: a buyer back from the seat finds it on the card.
 */
export function useConfirmSeatView({ evidence, photo, scope, seat, still }: Readonly<{
  evidence: Pick<SeatLayerPickerSeatEvidence, 'assetLoader' | 'photoReference'>;
  /** Whether this card may show the venue's photograph now. */
  photo: boolean;
  /** Whether it may show the picture that the page draws. */
  still: boolean;
  scope: SeatLayerPickerScopeValue;
  seat: SelectedSeat;
}>): ConfirmSeatView | undefined {
  const { controller } = scope;
  const { assetLoader, photoReference } = evidence;
  const panorama = React.useSyncExternalStore(
    controller.subscribeSeatView ?? noSeatViewSubscription,
    controller.getSeatView ?? noSeatView,
    controller.getSeatView ?? noSeatView,
  );
  const question = JSON.stringify([scope.sessionId, scope.snapshot?.sessionId, seatLayerPickerSeatIdentity(seat)]);
  const [kept, setKept] = React.useState<SeatViews>(() => covered.get(controller) ?? { question });
  const views: SeatViews = kept.question === question ? kept : { question };
  const viewsRef = React.useRef(views);
  viewsRef.current = views;
  const settle = (kind: ConfirmSeatView['kind'], picture: string | null) => setKept((current) =>
    ({ ...(current.question === question ? current : { question }), [kind]: picture }));

  const loadPhoto = !photo || assetLoader === undefined || photoReference === undefined
    ? undefined : () => assetLoader.load(photoReference);
  const kind = panorama !== undefined ? undefined
    : loadPhoto !== undefined && views.photo !== null ? 'photo'
      : still && views.still !== null ? 'still' : undefined;
  const source = kind === undefined ? undefined : views[kind] ?? undefined;

  // The question this card still asks: an answer for another one is dropped.
  const liveRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    liveRef.current = question;
    return () => {
      liveRef.current = undefined;
      if ((controller.getSeatView ?? noSeatView)() === undefined) covered.delete(controller);
      else covered.set(controller, viewsRef.current);
    };
  }, [controller, question]);

  const askedRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    const load: (() => Promise<string | null | undefined>) | undefined = kind === 'photo'
      ? loadPhoto : () => controller.seatStill(seat.id);
    const asking = `${kind}:${question}`;
    if (kind === undefined || load === undefined || source !== undefined || askedRef.current === asking) return;
    askedRef.current = asking;
    void load().then((picture) => picture || null, () => null).then((picture) => {
      if (liveRef.current === question) settle(kind, picture);
    });
  }, [controller, kind, question, source]);

  if (kind === undefined) return undefined;
  return {
    kind, source,
    onBroken: () => {
      // The next card asks for the photograph again, not for its broken copy.
      if (kind === 'photo' && photoReference !== undefined) assetLoader?.evict(photoReference);
      settle(kind, null);
    },
  };
}

export interface ConfirmViewFold {
  /** How much of its height the frame has: it leaves, and comes back, in one move. */
  readonly share: Animated.Value;
  /** Whether the frame is drawn: also while it folds. */
  readonly drawn: boolean;
}

/**
 * Folds the frame of a picture that does not come. With `atOnce` it is gone in
 * the same moment: the card has only just been measured, and has no room for it.
 */
export function useConfirmViewFold(up: boolean, atOnce: boolean): ConfirmViewFold {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const [drawn, setDrawn] = React.useState(up);
  const share = React.useRef(new Animated.Value(up ? 1 : 0)).current;
  const rest = React.useRef<boolean | undefined>(up);
  React.useLayoutEffect(() => {
    if (rest.current === up) return undefined;
    rest.current = undefined;
    const settle = () => { rest.current = up; setDrawn(up); };
    const { curve, durationMs } = resolveSeatLayerPickerMotion('thumbOut', reducedMotion, 'easeExit');
    if (atOnce || durationMs === 0) { share.setValue(up ? 1 : 0); settle(); return undefined; }
    if (up) setDrawn(true);
    const animation = Animated.timing(share, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: up ? 1 : 0, useNativeDriver: false,
    });
    animation.start(({ finished }) => { if (finished) settle(); });
    return () => animation.stop();
  }, [atOnce, reducedMotion, share, up]);
  return { drawn: up || (drawn && !atOnce), share };
}

/**
 * The view's frame, edge to edge above the seat's name. All of it is one
 * button, and the way to look stands on it.
 *
 * It has its height from the start, so nothing under the buyer's thumb moves
 * when the picture lands. A picture that does not come takes the frame away.
 */
export function ConfirmSeatViewLead({ busy, fold, height, look, name, onPress, resting, sightline, theme, view }: Readonly<{
  busy: boolean;
  fold: ConfirmViewFold;
  height: number;
  look: ConfirmCardLook | undefined;
  /** What a screen reader calls the picture. */
  name: string;
  onPress: () => void;
  resting: boolean;
  /** How far the seat is from the stage, in words. */
  sightline: string | undefined;
  theme: ConfirmCardTheme;
  view: ConfirmSeatView | undefined;
}>): React.ReactElement | null {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  // The picture stays in its frame while that folds: a buyer who has gone to
  // the seat is looking at it already.
  const last = React.useRef(view);
  if (view !== undefined) last.current = view;
  if (!fold.drawn) return null;
  const source = last.current?.source;
  return <Animated.View style={[styles.room, {
    backgroundColor: theme.quiet, height: fold.share.interpolate({ inputRange: [0, 1], outputRange: [0, height] }),
  }]} testID="seatLayerConfirmViewFrame">
    {view === undefined ? source === undefined ? null
      : <View pointerEvents="none" style={[styles.frame, { height }]}>
        <Picture onBroken={ignore} reducedMotion={reducedMotion} source={source} />
      </View> : <View style={[styles.frame, { height }]}>
      <Pressable
        accessibilityLabel={name}
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={onPress}
        style={StyleSheet.absoluteFill}
        testID="seatLayerConfirmView"
      >
        <Picture onBroken={view.onBroken} reducedMotion={reducedMotion} source={view.source} />
      </Pressable>
      {sightline === undefined || view.kind !== 'photo' ? null : <View pointerEvents="none" style={styles.sight} testID="seatLayerConfirmSight">
        <Text
          maxFontSizeMultiplier={seatLayerPickerTokens.type.scaleClamp.card}
          numberOfLines={1}
          style={[styles.sightText, { fontFamily: theme.fontFamily }]}
        >{sightline}</Text>
      </View>}
      {look === undefined ? null : <View pointerEvents="box-none" style={styles.look}>
        <ConfirmLookButton busy={busy} look={look} onPicture resting={resting} theme={theme} />
      </View>}
    </View>}
  </Animated.View>;
}

/** The picture, which fades in where it arrives after its frame. */
function Picture({ onBroken, reducedMotion, source }: Readonly<{
  onBroken: () => void; reducedMotion: boolean; source: string | undefined;
}>): React.ReactElement | null {
  const opacity = React.useRef(new Animated.Value(source === undefined ? 0 : 1)).current;
  const there = source !== undefined;
  const thereRef = React.useRef(there);
  // At rest without the animated value: one that was cut short is not to be
  // drawn again with the strength it had then.
  const [full, setFull] = React.useState(there);
  React.useEffect(() => {
    if (thereRef.current === there) return undefined;
    thereRef.current = there;
    if (!there) { opacity.setValue(0); setFull(false); return undefined; }
    const { curve, durationMs } = resolveSeatLayerPickerMotion('crossfade', reducedMotion);
    if (durationMs === 0) { opacity.setValue(1); setFull(true); return undefined; }
    const animation = Animated.timing(opacity, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: 1, useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished) setFull(true); });
    // A fade that is cut short still owes the buyer the picture.
    return () => { animation.stop(); opacity.setValue(1); setFull(true); };
  }, [opacity, reducedMotion, there]);
  if (source === undefined) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, full ? null : { opacity }]}>
    <Image
      accessibilityElementsHidden
      fadeDuration={0}
      importantForAccessibility="no"
      onError={onBroken}
      resizeMode="cover"
      source={{ uri: source }}
      style={StyleSheet.absoluteFill}
      testID="seatLayerConfirmViewPicture"
    />
  </Animated.View>;
}

const inset = seatLayerPickerTokens.size.confirmViewInset;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  // The frame keeps its height where the card is short of room, and its words scroll.
  room: { flexShrink: 0, overflow: 'hidden', width: '100%' },
  frame: { overflow: 'hidden', position: 'relative', width: '100%' },
  sight: {
    backgroundColor: seatLayerPickerPicturePlate,
    borderRadius: seatLayerPickerTokens.radius.pill,
    // Clear of the way out, in the corner opposite.
    maxWidth: '70%',
    paddingHorizontal: seatLayerPickerTokens.size.confirmSightPadX,
    paddingVertical: seatLayerPickerTokens.size.confirmSightPadY,
    position: 'absolute',
    start: inset,
    top: inset,
  },
  sightText: { color: seatLayerPickerPlateInk, fontSize: seatLayerPickerTokens.size.confirmSightFont, fontWeight: '700' },
  look: { alignItems: 'flex-end', bottom: inset, end: inset, position: 'absolute', start: inset },
}));
