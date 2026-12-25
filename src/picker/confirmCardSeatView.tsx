import React from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerBezier } from './confirmCardArrival';
import { ConfirmViewGround, seatLayerPickerConfirmPlate, type ConfirmCardTheme } from './confirmCardParts';
import { resolveSeatLayerPickerMotion } from './motion';
import { seatLayerPickerSeatIdentity } from './pendingConfirmationState';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import type { SeatLayerPickerSeatEvidence } from './seatConfirmationRemoval';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import type { SelectedSeat } from '../types';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

/**
 * What the seat sees, at the top of its card in 3D.
 *
 * Over the map the card carries the photograph as a strip under the seat's
 * name. In 3D the question is "how is it from there", so the view comes first
 * and takes the card's whole width.
 */

/** The most of the window's height the view takes. */
const viewShare = 0.22;
/** The view's height where the card needs the room for something else. */
const viewShort = 84;
/** Under this much room for the card, the view takes `viewShort` of it. */
const viewFullRoom = 300;
const viewRatio = 9 / 16;

/** The most height the view may take in a card with `room`, on a window `windowHeight` tall. */
export function seatLayerPickerSeatViewMaxHeight(
  input: Readonly<{ room: number; severalTypes: boolean; windowHeight: number }>,
): number {
  return input.severalTypes || input.room < viewFullRoom ? viewShort : input.windowHeight * viewShare;
}

/** The two pictures of one question's seat: undefined until it is known, null where there is none. */
interface SeatViews {
  readonly question: string;
  readonly photo?: string | null;
  readonly still?: string | null;
}

export interface ConfirmSeatView {
  /** The venue's own photograph, or the picture the open 3D view draws. */
  readonly kind: 'photo' | 'still';
  /** Undefined while the picture is on its way. */
  readonly source: string | undefined;
  /** The picture came, and cannot be shown. */
  readonly onBroken: () => void;
}

/** The pictures of a card that went because the view from a seat covers the map. */
const covered = new WeakMap<object, SeatViews>();
const noSeatView = () => undefined;
const noSeatViewSubscription = () => () => undefined;

/**
 * The view for the card's frame, or undefined where the card has none: the
 * venue's own photograph, and without it the picture the page draws.
 *
 * Each is asked for once, when the card is up, and kept for as long as the card
 * asks about the same seat: a buyer back from the seat finds it on the card.
 */
export function useConfirmSeatView({ allowed, evidence, mayFly, scope, seat }: Readonly<{
  /** Whether this card may show the view now. */
  allowed: boolean;
  evidence: Pick<SeatLayerPickerSeatEvidence, 'assetLoader' | 'photoReference'>;
  /** Whether the card may take the buyer to the seat, which is what a drawn picture does. */
  mayFly: boolean;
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

  const loadPhoto = assetLoader === undefined || photoReference === undefined
    ? undefined : () => assetLoader.load(photoReference);
  const kind = !allowed || panorama !== undefined ? undefined
    : loadPhoto !== undefined && views.photo !== null ? 'photo'
      : mayFly && controller.supportsSeatStill && views.still !== null ? 'still' : undefined;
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

/**
 * The view's frame, edge to edge above the seat's name. All of it is one
 * button.
 *
 * It has its height from the start, so nothing under the buyer's thumb moves
 * when the picture lands. A picture that does not come takes the frame away.
 */
export function ConfirmSeatViewLead({ busy, label, maxHeight, name, onPress, theme, view, width }: Readonly<{
  busy: boolean;
  /** The words drawn on the picture. */
  label: string;
  maxHeight: number;
  /** What a screen reader calls the button. */
  name: string;
  onPress: () => void;
  theme: ConfirmCardTheme;
  view: ConfirmSeatView | undefined;
  /** The card's inner width as it is planned; the laid-out one takes its place. */
  width: number;
}>): React.ReactElement | null {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const up = view !== undefined;
  const [drawn, setDrawn] = React.useState(up);
  const [laidOut, setLaidOut] = React.useState<number>();
  /** How much of its height the frame has: it leaves, and comes back, in one move. */
  const share = React.useRef(new Animated.Value(up ? 1 : 0)).current;
  const restRef = React.useRef<boolean | undefined>(up);
  React.useEffect(() => {
    if (restRef.current === up) return undefined;
    restRef.current = undefined;
    const { curve, durationMs } = resolveSeatLayerPickerMotion('thumbOut', reducedMotion);
    const animation = Animated.timing(share, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: up ? 1 : 0, useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      restRef.current = up;
      setDrawn(up);
    });
    return () => animation.stop();
  }, [reducedMotion, share, up]);
  if (!up && !drawn) return null;
  // Worked out here and not by `aspectRatio`: a native layout makes a box that
  // meets its `maxHeight` narrower, to keep the ratio.
  const height = Math.min((laidOut ?? width) * viewRatio, maxHeight);
  return <Animated.View
    onLayout={(event: { nativeEvent: { layout: { width: number } } }) => {
      const next = event.nativeEvent.layout.width;
      if (next > 0) setLaidOut((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
    }}
    style={[styles.room, { height: share.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}
  >
    {view === undefined ? null : <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={[styles.frame, { height }]}
      testID="seatLayerConfirmView"
    >
      <ConfirmViewGround theme={theme} />
      <Picture onBroken={view.onBroken} reducedMotion={reducedMotion} source={view.source} />
      <View style={[styles.pill, { opacity: busy ? 0.5 : 1 }]}>
        <SeatLayerPickerUiGlyph color={plateInk} name="eye" size={pillMark} />
        <Text
          maxFontSizeMultiplier={seatLayerPickerTokens.type.scaleClamp.card}
          numberOfLines={1}
          style={[styles.pillText, { fontFamily: theme.fontFamily }]}
        >{label}</Text>
      </View>
    </Pressable>}
  </Animated.View>;
}

/** The picture, which fades in where it arrives after its frame. */
function Picture({ onBroken, reducedMotion, source }: Readonly<{
  onBroken: () => void; reducedMotion: boolean; source: string | undefined;
}>): React.ReactElement | null {
  const opacity = React.useRef(new Animated.Value(source === undefined ? 0 : 1)).current;
  const there = source !== undefined;
  const thereRef = React.useRef(there);
  React.useEffect(() => {
    if (thereRef.current === there) return undefined;
    thereRef.current = there;
    if (!there) { opacity.setValue(0); return undefined; }
    const { curve, durationMs } = resolveSeatLayerPickerMotion('crossfade', reducedMotion);
    if (durationMs === 0) { opacity.setValue(1); return undefined; }
    const animation = Animated.timing(opacity, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: 1, useNativeDriver: true,
    });
    animation.start();
    // A fade that is cut short still owes the buyer the picture.
    return () => { animation.stop(); opacity.setValue(1); };
  }, [opacity, reducedMotion, there]);
  if (source === undefined) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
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

const plateInk = '#FFFFFF';
const pillMark = 13;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  room: { overflow: 'hidden', width: '100%' },
  frame: { overflow: 'hidden', position: 'relative', width: '100%' },
  pill: {
    alignItems: 'center',
    backgroundColor: seatLayerPickerConfirmPlate,
    borderRadius: seatLayerPickerTokens.radius.pill,
    bottom: 8,
    flexDirection: 'row',
    gap: 5,
    height: seatLayerPickerTokens.size.confirmPillHeight,
    paddingHorizontal: 10,
    position: 'absolute',
    start: 8,
  },
  pillText: { color: plateInk, fontSize: seatLayerPickerTokens.size.confirmInspectChipFontSize, fontWeight: '800' },
}));
