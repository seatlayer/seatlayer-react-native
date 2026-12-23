import React from 'react';
import {
  AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View,
  findNodeHandle, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';

import type { SelectedSeat } from '../types';
import { invokeSeatLayerPickerCallback } from './callback';
import { chartSeatLayerPickerColor } from './chartColor';
import { blendSeatLayerPickerColor, parseSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import {
  ConfirmAnswerMark, ConfirmCategoryBand, ConfirmCubeGlyph, ConfirmIdentityGrid,
  ConfirmPhotoStrip, ConfirmSeatNotes, useSeatLayerPickerSeatPhoto, type ConfirmCardTheme,
} from './confirmCardParts';
import {
  ConfirmInspection, hasConfirmInspection, seatLayerPickerImmersiveAnswersPadding, seatLayerPickerImmersiveCard,
} from './confirmCardInspection';
import { seatLayerPickerSeatNotePalette, seatLayerPickerSeatNotes } from './seatNotes';
import {
  seatLayerPickerConfirmAnswerGap, seatLayerPickerConfirmAnswerLayout, seatLayerPickerConfirmCancelShare, seatLayerPickerConfirmCardSentence,
  seatLayerPickerConfirmIdentityCells,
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
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerScaledExtent, seatLayerPickerTypeScaleClamp } from './a11y';
import { useSeatLayerCartBarRuler } from './cartBarWidths';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerBoldStyles } from './boldText';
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

  const theme = cardTheme(scope);
  const category = scope.snapshot?.categories.find((item) => item.key === seat.categoryKey);
  const categoryColor = chartSeatLayerPickerColor(category?.color, theme.accent);
  const categoryName = category?.label?.trim() ?? '';
  // A seat of a whole suite stands for all of it.
  const suite = seatLayerConfirmSuiteWords(scope, seat, categoryName);
  // The remove card asks about a line in the cart: a party table names its party.
  const identityCells = suite?.cells ?? seatLayerPickerConfirmIdentityCells(seat, sectionId(scope, seat), scope.strings.translate, mode === 'remove');
  const selectedPrice = seatLayerPickerConfirmationPrice(seat, tierId);
  const price = suite !== undefined ? suite.price : selectedPrice
    ? scope.formatMoney(selectedPrice.amount, selectedPrice.currency ?? scope.snapshot?.currency ?? 'USD')
    : undefined;
  const sentence = suite?.sentence ?? seatLayerPickerConfirmCardSentence(
    seat, sectionId(scope, seat), scope.strings.translate, [categoryName, price], mode === 'remove',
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
    immersive ? seatLayerPickerImmersiveCard.maxWidth : seatLayerPickerTokens.size.confirmCardMaxWidth,
    viewportWidth - seatLayerPickerTokens.size.confirmCardGutter * 2 - safe.left - safe.right,
  ));
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const cardRef = React.useRef<View>(null);
  const primaryRef = React.useRef<View>(null);

  // The runtime paints the candidate the card is asking about (§3.8.1a). Both
  // questions focus: an add card and a remove card each stand over one seat.
  React.useEffect(() => {
    const controller = scope.controller;
    if (!controller.supportsSelectionFocus) return undefined;
    let live = true;
    void Promise.resolve().then(() => {
      if (live) void controller.setSelectionFocus(seat.id).catch(() => undefined);
    });
    return () => {
      live = false;
      void controller.setSelectionFocus(null).catch(() => undefined);
    };
  }, [scope.controller, seat.id]);

  useSeatLayerPickerOutsideAnswer(() => { if (!busy) run('cancel'); });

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

  // §4.10 — the card's action row is `base x the card's clamped scale`.
  const actionHeight = seatLayerPickerScaledExtent(
    seatLayerPickerTokens.size.confirmActionHeight,
    seatLayerPickerTypeScaleClamp('card'),
  );
  const remove = mode === 'remove';
  const primaryColor = remove ? theme.error : theme.accent;
  // The question the primary answer asks, and its receipt: the answers are
  // laid out for the wider of the two, so the row keeps its shape under the
  // press.
  const questionLabel = remove
    ? suite?.removeLabel ?? scope.strings.translate('removeSeat')
    : suite?.addLabel ?? scope.strings.translate(seat.objectType === 'seat' || seat.objectType === undefined ? 'addSeat' : 'select');
  const receiptLabel = scope.strings.translate('added');
  const primaryLabel = motion.answered && !remove ? receiptLabel : questionLabel;
  const cancelLabel = scope.strings.translate('cancel');
  const cancelWords = StyleSheet.flatten([nativeStyles.actionText, { fontFamily: theme.fontFamily }, styles.confirmCardSecondaryButtonText]) as TextStyle;
  const primaryWords = StyleSheet.flatten([nativeStyles.actionText, { fontFamily: theme.fontFamily }, styles.confirmCardPrimaryButtonText]) as TextStyle;
  // The answers' words, measured once at the size the card draws them.
  const ruler = useSeatLayerCartBarRuler([
    { text: cancelLabel, style: cancelWords },
    { text: questionLabel, style: primaryWords },
    { text: receiptLabel, style: primaryWords },
  ], [], seatLayerPickerTypeScaleClamp('card'));
  const [answerRow, setAnswerRow] = React.useState<number>();
  const measureAnswerRow = (event: { nativeEvent: { layout: { width: number } } }) => {
    const next = event.nativeEvent.layout.width - nativeStyles.actions.paddingHorizontal * 2;
    if (next > 0) setAnswerRow((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
  };
  const squareOnRow = !immersive && !hasPhoto && venue3D !== undefined;
  // §3.8.9 — every attribute the seat carries, from the one row model, in the
  // one fixed order. Never the card's own subset.
  const notes = suite?.notes ?? seatLayerPickerSeatNotes(seat, scope.strings);
  const notePalette = seatLayerPickerSeatNotePalette(scope.resolvedTheme.colors, scope.resolvedTheme.themeMode);
  // Whether anything stands between the band and the two answers. The
  // reference gives the action row 8 points of headroom over a bare card
  // and 10 over a body, so the gap under a body is not tighter than the
  // gap inside it.
  const bodyContent = candidate !== undefined || notes.length > 0;
  const inspect = {
    confidence: immersive ? evidence.confidence : undefined,
    onSeatView: immersive && seatViewPill !== undefined ? () => run('seatView') : undefined,
  };
  const inspectUp = hasConfirmInspection(inspect);
  const { onSeatConfidence } = props;
  // The parts that never scroll: everything above the body (the body's own
  // top in the card) and the answers under it, plus the card's lower edge.
  // Neither moves with the body's cap, so the cap settles at once; the card
  // less its body would not, as the two are reported apart and each changes
  // with the cap.
  const [measured, setMeasured] = React.useState<Readonly<{ above?: number; answers?: number; inspect?: number; row?: number }>>({});
  const remember = (key: 'above' | 'answers' | 'inspect' | 'row') =>
    (event: { nativeEvent: { layout: { y?: number; height: number } } }) => {
      const next = key === 'above' ? event.nativeEvent.layout.y ?? 0 : event.nativeEvent.layout.height;
      setMeasured((current) => Math.abs((current[key] ?? -1) - next) < .5 ? current : { ...current, [key]: next });
    };
  const room = props.maxHeight ?? viewportHeight * seatLayerPickerConfirmCardMaxHeightShare;
  const fixed = measured.above !== undefined && measured.answers !== undefined
    ? measured.above + measured.answers + (inspectUp ? measured.inspect ?? 0 : 0) + seatLayerPickerLineWidth
    : undefined;
  const bodyMax = seatLayerPickerConfirmCardBodyMax(room, fixed, measured.row, notes.length > 0);
  const answers = answerRow !== undefined && ruler.box === null
    ? seatLayerPickerConfirmAnswerLayout({
      available: answerRow,
      reservedFor3d: squareOnRow ? nativeStyles.square.width + seatLayerPickerConfirmAnswerGap : 0,
      cancelLabel: ruler.width(cancelLabel, cancelWords),
      primaryLabel: Math.max(ruler.width(questionLabel, primaryWords), ruler.width(receiptLabel, primaryWords)),
    })
    : undefined;
  const stacked = answers?.stacked === true;

  const squareAnswer = squareOnRow ? <Pressable
      accessibilityRole="button"
      accessibilityLabel={scope.strings.translate('seeItIn3D')}
      disabled={busy}
      onPress={() => run('venue3d')}
      style={[nativeStyles.square, {
        backgroundColor: blendSeatLayerPickerColor(theme.accent, theme.surface, 0.12, theme.surface),
        borderColor: theme.divider,
      }]}
      testID="seatLayerConfirm3dSquare"
    ><ConfirmCubeGlyph color={theme.text} fontFamily={theme.fontFamily} label={scope.strings.translate('venue3D')} /></Pressable> : null;
  const cancelAnswer = <Pressable
      accessibilityRole="button"
      accessibilityLabel={cancelLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={() => run('cancel')}
      style={[nativeStyles.action, stacked
        ? { flexGrow: 1, flexShrink: 1 }
        : answers
          ? { flexGrow: 0, flexShrink: 0, width: answers.cancelWidth }
          : { flexBasis: `${seatLayerPickerConfirmCancelShare * 100}%`, flexGrow: 0, flexShrink: 0 }]}
      testID="seatLayerConfirmCancel"
    ><View style={[nativeStyles.actionPaint, { height: actionHeight }, {
      // The divider's own colour at less than half strength — enough of a
      // ground to read as a button, never enough to compete for the press.
      // The card's surface is not a ground at all: on a white card the
      // quiet answer then disappears into it.
      backgroundColor: seatLayerPickerColorAlpha(
        theme.divider,
        (parseSeatLayerPickerColor(theme.divider)?.alpha ?? 1) * seatLayerPickerConfirmCancelGroundInk,
      ),
      borderColor: theme.divider,
      borderWidth: 1,
    }, styles.confirmCardSecondaryButton]}>
      <Text
        maxFontSizeMultiplier={seatLayerPickerTokens.type.scaleClamp.card}
        numberOfLines={1}
        style={[nativeStyles.actionText, { color: theme.mutedText, fontFamily: theme.fontFamily }, styles.confirmCardSecondaryButtonText]}
      >{cancelLabel}</Text>
    </View></Pressable>;
  const primaryAnswer = <Pressable
      accessibilityRole="button"
      accessibilityLabel={primaryLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onFocus={() => dispatch('engaged')}
      onPress={answer}
      ref={primaryRef as never}
      style={nativeStyles.primary}
      testID="seatLayerConfirmPrimary"
    >
      {/* OUTSIDE the paint, which clips: the halo is the button swelling
          past its own edge, and a ring drawn inside a box that hides its
          overflow is a ring nobody ever sees. */}
      <Animated.View pointerEvents="none" style={[nativeStyles.halo, {
        borderColor: primaryColor,
        opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, seatLayerPickerConfirmInviteHaloInk] }),
      }]} />
      <View style={[nativeStyles.actionPaint, { backgroundColor: primaryColor, height: actionHeight, overflow: 'hidden' }, styles.confirmCardPrimaryButton]}>
      <Animated.View
        pointerEvents="none"
        style={[nativeStyles.fill, {
          backgroundColor: blendSeatLayerPickerColor(theme.onAccent, primaryColor, 0.16, primaryColor),
          width: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }]}
      />
      <Animated.View pointerEvents="none" style={[nativeStyles.inviteBand, {
        backgroundColor: blendSeatLayerPickerColor(theme.onAccent, primaryColor, 0.22, primaryColor),
        transform: [{ translateX: invite.interpolate({ inputRange: [0, 1], outputRange: [-120, 320] }) }],
      }]} />
      {/* The mark stands in the button from the moment it is offered: it is
          the glyph slot of the answer, tick to accept and cross to release,
          not a confirmation drawn after the fact. */}
      <ConfirmAnswerMark color={theme.onAccent} mode={remove ? 'remove' : 'add'} />
      <Text
        adjustsFontSizeToFit
        maxFontSizeMultiplier={seatLayerPickerTokens.type.scaleClamp.card}
        minimumFontScale={0.7}
        numberOfLines={1}
        style={[nativeStyles.actionText, { color: theme.onAccent, fontFamily: theme.fontFamily }, styles.confirmCardPrimaryButtonText]}
      >{primaryLabel}</Text>
    </View></Pressable>;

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
    onStartShouldSetResponderCapture={() => { dispatch('engaged'); return false; }}
    ref={cardRef as never}
    onLayout={(event: { nativeEvent: { layout: { height: number } } }) => props.onBandChange?.(
      event.nativeEvent.layout.height + (immersive
        ? seatLayerPickerTokens.size.confirmCardImmersiveRestInset : seatLayerPickerTokens.size.confirmCardRestInset),
    )}
    style={[nativeStyles.hit, {
      marginEnd: safe.right, marginStart: safe.left, maxWidth,
      opacity: enter,
      transform: [
        { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
      ],
    }]}
    testID="seatLayerConfirmCard"
  >
    <View style={[nativeStyles.card, {
      backgroundColor: theme.surface,
      borderColor: blendSeatLayerPickerColor(theme.text, theme.divider, 0.14, theme.surface),
      borderRadius: seatLayerPickerTokens.radius.confirmCard,
      shadowColor: theme.text,
    }, styles.confirmCardContainer, sanitizeSeatLayerPickerStyle(props.style), { maxWidth, width: '100%' }]}
    testID="seatLayerConfirmCardSurface">
      <ConfirmIdentityGrid cells={identityCells} theme={theme} {...(immersive ? seatLayerPickerImmersiveCard.grid : null)} />
      <ConfirmCategoryBand color={categoryColor} name={suite?.bandName ?? categoryName} price={price} theme={theme} {...(immersive ? seatLayerPickerImmersiveCard.band : null)} />
      {hasPhoto ? <ConfirmPhotoStrip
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
      /> : null}
      {/* §3.8.3 item 6 — the note bands sit directly under the category band
          and ABOVE the tier chooser: below it they read as a footnote to the
          price list instead of as facts about the seat. */}
      {/* The notes and the tiers are the part that scrolls once the card
          reaches its height; the seat's name, its band and the answers stay. */}
      {bodyContent ? <ScrollView
        onLayout={remember('above')}
        style={[nativeStyles.body, bodyMax === undefined ? null : { maxHeight: bodyMax }]}
        testID="seatLayerConfirmCardBody"
      >
        <ConfirmSeatNotes fontFamily={theme.fontFamily} onFirstRowLayout={remember('row')} palette={notePalette} rows={notes} />
        {/* The bands reach both edges, so the CARD's body owns no padding of
            its own and the tier chooser carries the gutter itself. */}
        {candidate ? <View style={[nativeStyles.tiers, notes.length === 0 ? nativeStyles.tiersUnderBand : null]}>
          <SeatLayerPickerSeatTierSelector candidate={candidate} value={tierId} onValueChange={setTierId} slots={props.slots} />
        </View> : null}
      </ScrollView> : null}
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
      <View
        onLayout={(event: { nativeEvent: { layout: { width: number; height: number } } }) => {
          remember('answers')(event);
          measureAnswerRow(event);
        }}
        style={[nativeStyles.actions, immersive ? seatLayerPickerImmersiveAnswersPadding(bodyContent || inspectUp)
          : bodyContent ? nativeStyles.actionsUnderBody : null, stacked ? nativeStyles.actionsStacked : null]}
        testID="seatLayerConfirmCardAnswers"
      >
        {ruler.box}
        {stacked
          // The primary answer on top at full width, then the way out with
          // the 3D square in front of it.
          ? <>
            {primaryAnswer}
            <View style={nativeStyles.answerLine}>{squareAnswer}{cancelAnswer}</View>
          </>
          : <>{squareAnswer}{cancelAnswer}{primaryAnswer}</>}
      </View>
    </View>
  </Animated.View>;
}

function bezier(curve: readonly number[]): ReturnType<typeof Easing.bezier> {
  return Easing.bezier(curve[0] ?? 0.2, curve[1] ?? 0.8, curve[2] ?? 0.2, curve[3] ?? 1);
}

function cardTheme(scope: SeatLayerPickerConfirmationModel['scope']): ConfirmCardTheme {
  const colors = scope.resolvedTheme.colors;
  return Object.freeze({
    accent: colors.accent,
    divider: colors.divider,
    error: colors.error ?? colors.accent,
    fontFamily: scope.resolvedTheme.fontFamily,
    mutedText: colors.mutedText ?? colors.text,
    onAccent: colors.onAccent,
    surface: colors.surface,
    text: colors.text,
    warning: colors.warning ?? colors.text,
  });
}

function sectionId(
  scope: { snapshot?: { sections: readonly { id: string; label: string; displayLabel?: string }[] } },
  seat: { sectionLabel?: string },
): string | undefined {
  const label = seat.sectionLabel?.trim();
  if (!label) return undefined;
  const normalized = label.toLocaleLowerCase();
  return scope.snapshot?.sections.find((section) =>
    section.label.toLocaleLowerCase() === normalized ||
    section.displayLabel?.toLocaleLowerCase() === normalized)?.id;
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

/** How much of the divider's own strength the quiet answer's ground keeps. */
const seatLayerPickerConfirmCancelGroundInk = 0.44;

/** How far the invite's halo reaches past the button, at full breath. */
const seatLayerPickerConfirmInviteHalo = 6;

/** How deep its colour goes. */
const seatLayerPickerConfirmInviteHaloInk = 0.35;

const nativeStyles = seatLayerPickerBoldStyles(StyleSheet.create({
  hit: { alignSelf: 'center', width: '100%' },
  card: {
    borderWidth: seatLayerPickerLineWidth,
    elevation: seatLayerPickerTokens.elevation.confirmCard,
    overflow: 'hidden',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
  },
  // `EdgeInsets.fromLTRB(10, bodyContent ? 10 : 8, 10, 10)` — the card's
  // OWN inset, not the gutter it keeps from the screen's edges.
  actions: { flexDirection: 'row', gap: 8, paddingBottom: 10, paddingHorizontal: 10, paddingTop: 8 },
  actionsUnderBody: { paddingTop: 10 },
  actionsStacked: { flexDirection: 'column' },
  answerLine: { flexDirection: 'row', gap: 8 },
  body: { flexGrow: 0, flexShrink: 1 },
  tiers: { paddingHorizontal: 10, paddingTop: 10 },
  tiersUnderBand: { paddingTop: 8 },
  action: { justifyContent: 'center', minHeight: seatLayerPickerTokens.size.minimumHitTarget },
  primary: { flexGrow: 1, flexShrink: 1, justifyContent: 'center', minHeight: seatLayerPickerTokens.size.minimumHitTarget },
  actionPaint: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.button,
    flexDirection: 'row',
    gap: 6,
    height: seatLayerPickerTokens.size.confirmActionHeight,
    justifyContent: 'center',
    paddingHorizontal: 8,
    position: 'relative',
    width: '100%',
  },
  square: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.button,
    borderWidth: seatLayerPickerLineWidth,
    height: seatLayerPickerTokens.size.minimumHitTarget,
    justifyContent: 'center',
    width: seatLayerPickerTokens.size.minimumHitTarget,
  },
  fill: { bottom: 0, left: 0, position: 'absolute', top: 0 },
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
  inviteBand: { bottom: 0, position: 'absolute', top: 0, width: 60 },
  actionText: { fontSize: seatLayerPickerTokens.type.confirmAction.size, fontWeight: '800' },
}));
