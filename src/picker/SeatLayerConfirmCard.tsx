import React from 'react';
import {
  AccessibilityInfo, Animated, Easing, StyleSheet, View,
  findNodeHandle, useWindowDimensions, type GestureResponderEvent, type StyleProp, type ViewStyle,
} from 'react-native';

import type { SelectedSeat } from '../types';
import { useSeatLayerPickerBesideSeatRoom } from './besideSeat';
import { invokeSeatLayerPickerCallback } from './callback';
import { SeatLayerPickerCardScroll } from './cardScroll';
import { chartSeatLayerPickerColor } from './chartColor';
import {
  ConfirmCardAnswers, ConfirmPrimaryAnswer, ConfirmPrimaryFill, type ConfirmCardLook,
} from './confirmCardAnswers';
import { useSeatLayerPickerCardDrag } from './confirmCardDrag';
import { ConfirmCardHead, ConfirmCardSurface } from './confirmCardFace';
import {
  ConfirmPhotoStrip, ConfirmSeatNotes, seatLayerPickerConfirmCardTheme, useSeatLayerPickerSeatPhoto,
} from './confirmCardParts';
import {
  ConfirmInspection, hasConfirmInspection, seatLayerPickerImmersiveAnswersPadding,
} from './confirmCardInspection';
import { seatLayerPickerSeatNotePalette, seatLayerPickerSeatNotes } from './seatNotes';
import {
  seatLayerPickerConfirmCardSentence, seatLayerPickerConfirmPlace, seatLayerPickerSeatSectionId,
} from './confirmCardIdentity';
import {
  seatLayerPickerConfirmAcceptsPress, seatLayerPickerConfirmMotionInitial,
  seatLayerPickerConfirmMotionPlan, seatLayerPickerConfirmMotionReduce,
} from './confirmCardMotion';
import { seatLayerConfirmSuiteWords } from './confirmCardSuite';
import { SeatLayerPickerSeatTierSelector } from './SeatLayerPickerDecisionPrompts';
import { useSeatLayerPickerOutsideAnswer } from './promptOutside';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import {
  SeatLayerPickerConfirmationState, seatLayerPickerConfirmationPrice,
  type SeatLayerPickerConfirmationActionEvent, type SeatLayerPickerConfirmationActions,
  type SeatLayerPickerConfirmationModel, type SeatLayerPickerDeepReadonly,
} from './seatConfirmationState';
import {
  seatLayerPickerConfirmCardModel, useSeatLayerPickerConfirmCardRemoval,
  useSeatLayerPickerSeatEvidence, type SeatLayerPickerConfirmCardModel,
} from './seatConfirmationRemoval';
import { useSeatLayerPickerSelectionFocus } from './selectionFocusEffect';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerHasTierContent } from './tierGuidance';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerLineWidth } from './lineWidth';

type ConfirmSlots = Pick<SeatLayerPickerStyles,
  'confirmCardContainer' | 'confirmCardIdentityText' | 'confirmCardPrimaryButton' |
  'confirmCardPrimaryButtonText' | 'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;

/** Horizontal only: this fixed sheet does not claim vertical safe-area space. */
export interface SeatLayerConfirmCardInsets { readonly right?: number; readonly left?: number; }
export type SeatLayerConfirmCardActionEvent = SeatLayerPickerConfirmationActionEvent;
export interface SeatLayerConfirmCardProps extends SeatLayerPickerConfirmationActions {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: ConfirmSlots;
  readonly safeAreaInsets?: SeatLayerConfirmCardInsets;
  /** Internal composition hook: records where a confirmed card should fly from. */
  readonly onConfirmOrigin?: (origin: Readonly<{ x: number; y: number }>) => void;
  /**
   * The band the card covers, measured from the map's foot (§3.8.2). The
   * layout folds it into `picker.frameSeat` so the map pans out from under
   * the sheet; 0 once the card has gone.
   */
  readonly onBandChange?: (band: number) => void;
  /**
   * The most height the card may take: what the map leaves once its top
   * chrome, a strip for the seat and the card's resting inset are taken
   * ({@link seatLayerPickerConfirmCardRoom}). Past it the notes and tiers
   * scroll. Without it, 72% of the window.
   */
  readonly maxHeight?: number;
  /**
   * Opens the seat's passport. With it, the card inside the 3D venue draws the
   * passport as a chip; without it, what the model is based on is plain text.
   */
  readonly onSeatConfidence?: (seat: SeatLayerPickerDeepReadonly<SelectedSeat>) => void | Promise<void>;
}

/**
 * §3.8 — the picker's one native moment, as a fixed bottom sheet.
 *
 * It has ONE home, `confirmCardRestInset` above the foot of whatever the
 * chrome has left of the map, on every tap and for every seat. Keeping the
 * seat and its card together is the map's job (§3.8.2), never the card's.
 */
export function SeatLayerConfirmCard(props: SeatLayerConfirmCardProps): React.ReactElement | null {
  const { width, height } = useWindowDimensions();
  const removal = useSeatLayerPickerConfirmCardRemoval(props);
  return <>
    <SeatLayerPickerConfirmationState {...props}>
      {(model) => <Card model={seatLayerPickerConfirmCardModel(model)} props={props} viewportHeight={height} viewportWidth={width} />}
    </SeatLayerPickerConfirmationState>
    {removal === undefined ? null : <Card model={removal} props={props} viewportHeight={height} viewportWidth={width} />}
  </>;
}

/** The share of the window a card may take when no room is given. */
export const seatLayerPickerConfirmCardMaxHeightShare = 0.72;
/** The map left above the card for the seat it asks about: two hit targets. */
export const seatLayerPickerConfirmCardSeatStrip = seatLayerPickerTokens.size.minimumHitTarget * 2;

/**
 * The room a card has on a map `mapHeight` tall: under its top chrome, over
 * the dock and its resting inset, with the seat strip kept free above it.
 */
export function seatLayerPickerConfirmCardRoom(mapHeight: number, chromeTop: number, dock: number): number | undefined {
  if (!(mapHeight > 0)) return undefined;
  return Math.max(0, mapHeight - Math.max(0, chromeTop) - Math.max(0, dock)
    - seatLayerPickerConfirmCardSeatStrip - seatLayerPickerTokens.size.confirmCardRestInset);
}

/**
 * The most the scrolling part may take: the room less the parts that never
 * scroll, and never less than one note row (one hit target with no notes).
 */
export function seatLayerPickerConfirmCardBodyMax(
  room: number, fixed: number | undefined, firstRow: number | undefined, hasNotes: boolean,
): number | undefined {
  if (fixed === undefined) return undefined;
  const floor = hasNotes ? firstRow ?? 0 : seatLayerPickerTokens.size.minimumHitTarget;
  return Math.max(floor, room - fixed);
}

function Card({ model, props, viewportHeight, viewportWidth }: Readonly<{
  model: SeatLayerPickerConfirmCardModel;
  props: SeatLayerConfirmCardProps;
  viewportHeight: number;
  viewportWidth: number;
}>): React.ReactElement {
  const { scope, seat, mode, candidate, tierId, setTierId, busy, inspection, run } = model;
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const plan = React.useMemo(() => seatLayerPickerConfirmMotionPlan(reducedMotion), [reducedMotion]);
  const [motion, setMotion] = React.useState(() => seatLayerPickerConfirmMotionInitial(plan));
  const motionRef = React.useRef(motion);
  motionRef.current = motion;
  const dispatch = React.useCallback((kind: Parameters<typeof seatLayerPickerConfirmMotionReduce>[1]['kind']) => {
    setMotion((current) => seatLayerPickerConfirmMotionReduce(current, { kind } as never, plan));
  }, [plan]);

  const theme = seatLayerPickerConfirmCardTheme(scope);
  const category = scope.snapshot?.categories.find((item) => item.key === seat.categoryKey);
  const categoryColor = chartSeatLayerPickerColor(category?.color, theme.accent);
  const categoryName = category?.label?.trim() ?? '';
  // A seat of a whole suite stands for all of it.
  const suite = seatLayerConfirmSuiteWords(scope, seat, categoryName);
  // The remove card asks about a line in the cart: a party table names its party.
  const place = suite?.place ?? seatLayerPickerConfirmPlace(seat, seatLayerPickerSeatSectionId(scope, seat), scope.strings.translate, mode === 'remove');
  const selectedPrice = seatLayerPickerConfirmationPrice(seat, tierId);
  const price = suite !== undefined ? suite.price : selectedPrice
    ? scope.formatMoney(selectedPrice.amount, selectedPrice.currency ?? scope.snapshot?.currency ?? 'USD')
    : undefined;
  const sentence = suite?.sentence ?? seatLayerPickerConfirmCardSentence(
    seat, seatLayerPickerSeatSectionId(scope, seat), scope.strings.translate, [categoryName, price], mode === 'remove',
  );

  // Inside the 3D venue the scene is the picture: no photograph is fetched and
  // the card takes its own, smaller dimensions (§3.8.8).
  const immersive = scope.snapshot?.map.buyerView === 'venue3d';
  const evidence = useSeatLayerPickerSeatEvidence(scope, seat);
  const photo = useSeatLayerPickerSeatPhoto(evidence.assetLoader, immersive ? undefined : evidence.photoReference);
  const hasPhoto = !immersive && evidence.photoReference !== undefined && photo.state !== 'missing';
  const seatViewPill = inspection.find((action) => action.kind === 'seatView');
  const venue3D = inspection.find((action) => action.kind === 'venue3d');
  const sightline = hasPhoto && evidence.sightlineMetres !== undefined
    ? scope.strings.translate('sightline', { values: { m: String(evidence.sightlineMetres) } })
    : undefined;

  const safe = insets(props.safeAreaInsets);
  const maxWidth = Math.max(0, Math.min(
    immersive ? seatLayerPickerTokens.size.confirmCardImmersiveMaxWidth : seatLayerPickerTokens.size.confirmCardMaxWidth,
    viewportWidth - seatLayerPickerTokens.size.confirmCardGutter * 2 - safe.left - safe.right,
  ));
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const cardRef = React.useRef<View>(null);
  const primaryRef = React.useRef<View>(null);

  // The runtime paints the candidate the card is asking about (§3.8.1a). Both
  // questions focus: an add card and a remove card each stand over one seat.
  useSeatLayerPickerSelectionFocus(scope.controller, seat.id);

  useSeatLayerPickerOutsideAnswer(() => { if (!busy) run('cancel'); });
  const drag = useSeatLayerPickerCardDrag({ busy, onClose: () => run('cancel'), reducedMotion });

  // The focus lands on the answer the card exists to collect, not on Cancel.
  React.useEffect(() => {
    try {
      const handle = findNodeHandle(primaryRef.current);
      if (typeof handle === 'number') AccessibilityInfo.setAccessibilityFocus(handle);
    } catch { /* Optional platform surface. */ }
  }, []);

  const enter = React.useRef(new Animated.Value(plan.enterMs > 0 ? 0 : 1)).current;
  React.useEffect(() => {
    if (plan.enterMs === 0) { enter.setValue(1); dispatch('entered'); return undefined; }
    const animation = Animated.timing(enter, {
      duration: plan.enterMs, easing: bezier(seatLayerPickerTokens.motion.curve.spring.cubicBezier),
      toValue: 1, useNativeDriver: true,
    });
    animation.start(() => dispatch('entered'));
    return () => animation.stop();
  }, [dispatch, enter, plan.enterMs]);

  const invite = React.useRef(new Animated.Value(0)).current;
  const breathe = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (!motion.inviting || plan.inviteDelayMs === undefined) return undefined;
    const sweep = Animated.sequence([
      Animated.delay(plan.inviteDelayMs),
      Animated.timing(invite, {
        duration: plan.inviteSweepMs ?? 0, easing: bezier(seatLayerPickerTokens.motion.curve.easeEnter.cubicBezier),
        toValue: 1, useNativeDriver: true,
      }),
    ]);
    const halo = Animated.sequence([
      Animated.delay(plan.inviteBreatheDelayMs ?? 0),
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { duration: (plan.inviteBreatheMs ?? 0) / 2, easing: Easing.inOut(Easing.ease), toValue: 1, useNativeDriver: true }),
        Animated.timing(breathe, { duration: (plan.inviteBreatheMs ?? 0) / 2, easing: Easing.inOut(Easing.ease), toValue: 0, useNativeDriver: true }),
      ])),
    ]);
    sweep.start();
    halo.start();
    return () => { sweep.stop(); halo.stop(); invite.setValue(0); breathe.setValue(0); };
  }, [breathe, invite, motion.inviting, plan]);

  const sweep = React.useRef(new Animated.Value(0)).current;
  const answer = () => {
    if (!seatLayerPickerConfirmAcceptsPress(motionRef.current) || busy) return;
    dispatch('press');
    const commit = () => {
      const card = cardRef.current;
      if (card === null || props.onConfirmOrigin === undefined || !plan.flight) { run('confirm'); return; }
      card.measureInWindow((x, y, width, height) => {
        if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
          props.onConfirmOrigin?.(Object.freeze({ x: x + width / 2, y: y + height / 2 }));
        }
        run('confirm');
      });
    };
    // The cart, the totals and every snapshot-derived surface update on the
    // press tick; only the DEPARTURE waits for the sweep.
    commit();
    if (plan.pressSweepMs === 0) return;
    Animated.timing(sweep, {
      duration: plan.pressSweepMs, easing: bezier(seatLayerPickerTokens.motion.curve.easeEnter.cubicBezier),
      toValue: 1, useNativeDriver: false,
    }).start(() => dispatch('swept'));
  };

  const remove = mode === 'remove';
  // The question the primary answer asks, and its receipt: the answers are
  // laid out for the wider of the two, so the row keeps its shape under the
  // press.
  const questionLabel = remove
    ? suite?.removeLabel ?? scope.strings.translate('removeSeat')
    : suite?.addLabel ?? scope.strings.translate(seat.objectType === 'seat' || seat.objectType === undefined ? 'addSeat' : 'select');
  const receiptLabel = scope.strings.translate('added');
  const primaryLabel = motion.answered && !remove ? receiptLabel : questionLabel;
  const cancelLabel = scope.strings.translate('cancel');
  // §3.8.9 — every attribute the seat carries, from the one row model, in the
  // one fixed order. Never the card's own subset.
  const notes = suite?.notes ?? seatLayerPickerSeatNotes(seat, scope.strings);
  const notePalette = seatLayerPickerSeatNotePalette(scope.resolvedTheme.colors, scope.resolvedTheme.themeMode);
  // A choice between several ticket types, or the one type's guidance.
  const tierContent = seatLayerPickerHasTierContent(scope, candidate);
  const [typesScroll, setTypesScroll] = React.useState(false);
  const bodyContent = tierContent || notes.length > 0;
  const passportUp = immersive && evidence.confidence !== undefined && props.onSeatConfidence !== undefined;
  const seatView = immersive && seatViewPill !== undefined ? () => run('seatView') : undefined;
  const inspect = {
    confidence: immersive ? evidence.confidence : undefined,
    // Beside the passport the view from the seat is a chip; without it, it is
    // the middle answer.
    onSeatView: passportUp ? seatView : undefined,
  };
  const inspectUp = hasConfirmInspection(inspect);
  // A photograph carries the way into the 3D venue on itself.
  const look: ConfirmCardLook | undefined = immersive
    ? seatView === undefined || passportUp ? undefined : {
      icon: 'eye', label: scope.strings.translate('viewFromHere'), name: scope.strings.translate('viewFromThisSeat'),
      onPress: seatView, nodeID: 'seatLayerConfirmSeatView',
    }
    : venue3D === undefined || hasPhoto ? undefined : {
      icon: 'cube', label: scope.strings.translate('seeItIn3D'), name: scope.strings.translate('seeItIn3D'),
      onPress: () => run('venue3d'), nodeID: 'seatLayerConfirm3dSquare',
    };
  const { onSeatConfidence } = props;
  // The parts that never scroll: everything above the body (the body's own
  // top in the card) and the answers under it, plus the card's two edges.
  // Neither moves with the body's cap, so the cap settles at once; the card
  // less its body would not, as the two are reported apart and each changes
  // with the cap.
  const [measured, setMeasured] = React.useState<Readonly<{ above?: number; answers?: number; inspect?: number; row?: number }>>({});
  const remember = (key: 'above' | 'answers' | 'inspect' | 'row') =>
    (event: { nativeEvent: { layout: { y?: number; height: number } } }) => {
      const next = key === 'above' ? event.nativeEvent.layout.y ?? 0 : event.nativeEvent.layout.height;
      setMeasured((current) => Math.abs((current[key] ?? -1) - next) < .5 ? current : { ...current, [key]: next });
    };
  const besideRoom = useSeatLayerPickerBesideSeatRoom();
  const room = besideRoom ?? props.maxHeight ?? viewportHeight * seatLayerPickerConfirmCardMaxHeightShare;
  const fixed = measured.above !== undefined && measured.answers !== undefined
    ? measured.above + measured.answers + (inspectUp ? measured.inspect ?? 0 : 0) + seatLayerPickerLineWidth * 2
    : undefined;
  const bodyMax = seatLayerPickerConfirmCardBodyMax(room, fixed, measured.row, notes.length > 0);
  const primaryAnswer = <ConfirmPrimaryAnswer
    buttonRef={primaryRef}
    busy={busy}
    destructive={remove}
    fill={<ConfirmPrimaryFill destructive={remove} invite={invite} sweep={sweep} theme={theme} />}
    // Outside the paint, which clips: the halo is the button swelling past its
    // own edge, and a ring inside a box that hides its overflow is never seen.
    halo={<Animated.View pointerEvents="none" style={[nativeStyles.halo, {
      borderColor: remove ? theme.error : theme.accent,
      opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, seatLayerPickerConfirmInviteHaloInk] }),
    }]} />}
    label={primaryLabel}
    onFocus={() => dispatch('engaged')}
    onPress={answer}
    paintStyle={styles.confirmCardPrimaryButton}
    nodeID="seatLayerConfirmPrimary"
    textStyle={styles.confirmCardPrimaryButtonText}
    theme={theme}
  />;

  return <Animated.View
    accessibilityViewIsModal
    accessibilityLabel={sentence}
    accessibilityActions={[
      Object.freeze({ name: 'activate', label: primaryLabel }),
      Object.freeze({ name: 'cancel', label: cancelLabel }),
    ]}
    onAccessibilityAction={(event: { nativeEvent: { actionName: string } }) => {
      if (event.nativeEvent.actionName === 'activate') answer();
      if (event.nativeEvent.actionName === 'cancel') run('cancel');
    }}
    onStartShouldSetResponderCapture={(event: GestureResponderEvent) => { dispatch('engaged'); drag.begin(event); return false; }}
    {...drag.responder}
    ref={cardRef as never}
    onLayout={(event: { nativeEvent: { layout: { height: number } } }) => props.onBandChange?.(
      event.nativeEvent.layout.height + (immersive
        ? seatLayerPickerTokens.size.confirmCardImmersiveRestInset : seatLayerPickerTokens.size.confirmCardRestInset),
    )}
    style={[nativeStyles.hit, {
      marginEnd: safe.right, marginStart: safe.left, maxWidth,
      opacity: enter,
      transform: [
        { translateY: drag.offset },
        { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
      ],
    }]}
    testID="seatLayerConfirmCard"
  >
    <ConfirmCardSurface
      style={[styles.confirmCardContainer, sanitizeSeatLayerPickerStyle(props.style), { maxWidth, width: '100%' }]}
      nodeID="seatLayerConfirmCardSurface"
      theme={theme}
    >
      <ConfirmCardHead
        categoryName={suite?.bandName ?? categoryName}
        color={categoryColor}
        identityStyle={styles.confirmCardIdentityText}
        place={place}
        // Several ticket types carry a price each, and the first line none,
        // unless some of them are out of view.
        price={candidate !== undefined && (seat.tiers?.length ?? 0) > 1 && !typesScroll ? undefined : price}
        spoken={scope.strings.translate('seatIdentity', { values: { parts: [place.section, place.place].filter(Boolean).join(' \u00b7 ') } })}
        theme={theme}
      />
      {hasPhoto ? <View style={nativeStyles.part}><ConfirmPhotoStrip
        disabled={busy}
        photo={photo}
        pills={[
          ...(seatViewPill ? [{ kind: 'seatView', label: seatViewPill.label, onPress: () => run('seatView') }] : []),
          ...(venue3D ? [{
            kind: 'venue3d', label: venue3D.label,
            accessibilityLabel: scope.strings.translate('seeItIn3D'),
            onPress: () => run('venue3d'),
          }] : []),
        ]}
        sightline={sightline}
        theme={theme}
      /></View> : null}
      {/* §3.8.3 item 6 — the note bands sit right under the seat's name and
          ABOVE the tier chooser: below it they read as a footnote to the
          price list instead of as facts about the seat. */}
      {/* The notes and the tiers are the part that scrolls once the card
          reaches its height; the seat's name and the answers stay. */}
      {bodyContent ? <SeatLayerPickerCardScroll
        ground={theme.surface}
        maxHeight={bodyMax}
        nodeID="seatLayerConfirmCardBody"
        onLayout={remember('above')}
        onOverflow={setTypesScroll}
      >
        {notes.length === 0 ? null : <View style={nativeStyles.part}>
          <ConfirmSeatNotes fontFamily={theme.fontFamily} onFirstRowLayout={remember('row')} palette={notePalette} rows={notes} />
        </View>}
        {/* The bands reach both edges, so the CARD's body owns no padding of
            its own and the tier chooser carries the gutter itself. */}
        {tierContent ? <View style={nativeStyles.tiers}>
          <SeatLayerPickerSeatTierSelector candidate={candidate} value={tierId} onValueChange={setTierId} slots={props.slots} />
        </View> : null}
      </SeatLayerPickerCardScroll> : null}
      {inspectUp ? <ConfirmInspection
        {...inspect}
        disabled={busy}
        onLayout={remember('inspect')}
        onPassport={onSeatConfidence === undefined ? undefined
          : () => invokeSeatLayerPickerCallback(onSeatConfidence, model.observedSeat, scope.reportError)}
        passportLabel={scope.strings.translate('passport')}
        theme={theme}
        underBody={bodyContent}
        viewLabel={scope.strings.translate('viewFromHere')}
        viewSpokenLabel={scope.strings.translate('viewFromThisSeat')}
      /> : null}
      <ConfirmCardAnswers
        busy={busy}
        closeLabel={cancelLabel}
        closePaintStyle={styles.confirmCardSecondaryButton}
        closeTextStyle={styles.confirmCardSecondaryButtonText}
        look={look}
        onClose={() => run('cancel')}
        onLayout={remember('answers')}
        primary={primaryAnswer}
        primaryLabels={remove ? [questionLabel] : [questionLabel, receiptLabel]}
        primaryTextStyle={styles.confirmCardPrimaryButtonText}
        style={immersive ? seatLayerPickerImmersiveAnswersPadding(bodyContent || inspectUp) : undefined}
        nodeID="seatLayerConfirmCardAnswers"
        theme={theme}
      />
    </ConfirmCardSurface>
  </Animated.View>;
}

function bezier(curve: readonly number[]): ReturnType<typeof Easing.bezier> {
  return Easing.bezier(curve[0] ?? 0.2, curve[1] ?? 0.8, curve[2] ?? 0.2, curve[3] ?? 1);
}

function insets(value: unknown): Required<SeatLayerConfirmCardInsets> {
  const read = (key: 'left' | 'right'): number => {
    try {
      const descriptor = value && typeof value === 'object' && !Array.isArray(value)
        ? Object.getOwnPropertyDescriptor(value, key) : undefined;
      const number = descriptor && 'value' in descriptor ? descriptor.value : undefined;
      return typeof number === 'number' && Number.isFinite(number) ? Math.max(0, number) : 0;
    } catch { return 0; }
  };
  return { left: read('left'), right: read('right') };
}

/** How far the invite's halo reaches past the button, at full breath. */
const seatLayerPickerConfirmInviteHalo = 6;

/** How deep its colour goes. */
const seatLayerPickerConfirmInviteHaloInk = 0.35;

const nativeStyles = StyleSheet.create({
  hit: { alignSelf: 'center', width: '100%' },
  // The room between the seat's name and what stands under it.
  part: { marginTop: seatLayerPickerTokens.size.confirmHeadGapBelow },
  tiers: { paddingHorizontal: 10, paddingTop: seatLayerPickerTokens.size.confirmHeadGapBelow },
  // The breath is the button SWELLING, not a ripple leaving it: the
  // reference strokes a ring `inviteHaloSpread` wide over a box inflated by
  // half of it, so the halo reaches a full six points past the button's own
  // edge and stops there. A two-point ring reads as a focus outline.
  halo: {
    borderRadius: seatLayerPickerTokens.radius.button + seatLayerPickerConfirmInviteHalo,
    borderWidth: seatLayerPickerConfirmInviteHalo,
    bottom: -seatLayerPickerConfirmInviteHalo,
    left: -seatLayerPickerConfirmInviteHalo,
    position: 'absolute',
    right: -seatLayerPickerConfirmInviteHalo,
    top: -seatLayerPickerConfirmInviteHalo,
  },
});
