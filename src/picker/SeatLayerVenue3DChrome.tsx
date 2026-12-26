import React, { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import {
  planSeatLayerVenue3DAction,
  dispatchSeatLayerVenue3DAction,
  dispatchSeatLayerVenue3DBackOverride,
  dispatchSeatLayerVenue3DCameraAction,
  dispatchSeatLayerVenue3DNavigationMode,
  dispatchSeatLayerVenue3DSeatView,
  resolveSeatLayerPickerImmersiveTheme,
  seatLayerImmersiveDuration,
  seatLayerImmersiveInsetPlan,
  seatLayerImmersiveRequestIsCurrent,
  seatLayerVenue3DCaption,
  seatLayerVenue3DCaptionInRoom,
  seatLayerVenue3DCornerTaken,
  seatLayerVenue3DIsOwned,
  seatLayerVenue3DNavigationIsOwned,
  seatLayerVenue3DNeighbours,
  type SeatLayerVenue3DAction,
} from './immersiveChrome';
import {
  seatLayerPickerImmersiveCaptionGlass,
  seatLayerPickerImmersiveGlass,
} from './immersiveGlass';
import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerDrawnShape } from './drawnShape';
import { useSeatLayerPickerInsetLease } from './insetLeaseLifecycle';
import { usePickerSingleFlight } from './pickerNavigation';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { supportsSeatLayerPickerSurface } from './surfaces';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerScenePlaces } from './venuePlaces';
import { seatLayerPickerBold } from './boldText';
import { useSeatLayerPickerPressedThroughCard } from './pressedThroughCard';
import { SeatLayerVenue3DBackSizeContext } from './venue3DBackSize';

type VenueSlots = Pick<
  SeatLayerPickerStyles,
  'immersiveChromeContainer' | 'immersiveChromeButton' | 'immersiveChromeButtonText'
>;

export interface SeatLayerVenue3DChromeProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: VenueSlots;
  readonly topInset?: number;
  readonly bottomInset?: number;
  /** Replacement for the built-in map return only. */
  readonly onBackToVenue?: () => Promise<unknown> | unknown;
  /** Opt in only when this standalone component owns the immersive band. */
  readonly reserveInset?: boolean;
  /**
   * True while a seat card is asking its question inside the venue. The
   * caption and the scene's buttons stand down: the card has their place.
   */
  readonly cardAsking?: boolean;
  /**
   * False where the map's own buttons stand beside this: with a page that names
   * the scene's places they stand over the scene too, and the row of zoom buttons
   * is left out while no seat is the target. True by default.
   */
  readonly showSceneControls?: boolean;
}

export interface SeatLayerVenue3DChromeViewProps {
  readonly cardAsking?: boolean;
  /** False leaves out the zoom buttons that stand here without a target. */
  readonly showSceneControls?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: VenueSlots;
  readonly theme: ReturnType<typeof useSeatLayerPickerScope>['resolvedTheme'];
  readonly topInset: number;
  readonly bottomInset: number;
  readonly caption?: string;
  readonly captionView?: string;
  readonly backVisible: boolean;
  readonly backLabel: string;
  readonly targeted: boolean;
  readonly primaryVisible: boolean;
  readonly primaryLabel: string;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly recentreLabel: string;
  readonly zoomInLabel: string;
  readonly zoomOutLabel: string;
  readonly navigationLabel?: string;
  readonly previousEnabled: boolean;
  readonly nextEnabled: boolean;
  readonly recentreEnabled: boolean;
  readonly navigationEnabled?: boolean;
  readonly disabled: boolean;
  readonly onBack: () => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onPrimary: () => void;
  readonly onRecentre: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onNavigation?: () => void;
}

const size = seatLayerPickerTokens.size;
const target = size.minimumHitTarget;
const paint = size.immersiveNavChipHeight;
/** The row's width without the worded button's letters, and the letters' at
 *  text size 1. Where both do not fit, the worded button stands over the rest. */
const deckWidth = 212;
const deckLetters = 88;
/** The scene's buttons grow as far as the map's own, so all of them stay on the screen. */
const deckClamp = seatLayerPickerTypeScaleClamp('rail');
/** The caption's share of the width, and what its own sides take of that. A map
 *  beside a panel is narrower than the window, so a wide one counts as this. */
const captionShare = 0.9;
const captionSides = 26;
const captionMaxWidth = 430;
const glass = seatLayerPickerImmersiveGlass;
const captionGlass = seatLayerPickerImmersiveCaptionGlass;

function inset(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 10;
}

function canOwnVenue(
  controller: ReturnType<typeof useSeatLayerPickerScope>['controller'],
  snapshot: ReturnType<typeof useSeatLayerPickerScope>['snapshot'],
): boolean {
  return seatLayerVenue3DIsOwned({
    buyerView: snapshot?.map.buyerView,
    hasSnapshotFeature: snapshot?.capabilities.includes('venue3d') === true,
    nativeContract: supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1'], []),
    setBuyerView: supportsSeatLayerPickerSurface(
      controller, ['native-chrome-contract-v1', 'venue-3d-v1'], ['picker.setBuyerView'],
    ),
  });
}

function canChangeNavigationMode(
  controller: ReturnType<typeof useSeatLayerPickerScope>['controller'],
  snapshot: ReturnType<typeof useSeatLayerPickerScope>['snapshot'],
): boolean {
  return seatLayerVenue3DNavigationIsOwned({
    buyerView: snapshot?.map.buyerView,
    hasSnapshotFeature: snapshot?.capabilities.includes('venue3d') === true,
    nativeContract: supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1'], []),
    setBuyerView: supportsSeatLayerPickerSurface(
      controller, ['native-chrome-contract-v1', 'venue-3d-v1'], ['picker.setBuyerView'],
    ),
    navigationCapability: supportsSeatLayerPickerSurface(
      controller, ['native-chrome-contract-v1', 'venue-3d-controls-v1'], [],
    ),
    setNavigationMode: supportsSeatLayerPickerSurface(
      controller, ['native-chrome-contract-v1', 'venue-3d-controls-v1'], ['picker.setVenue3DNavigationMode'],
    ),
  });
}

function OrbitIcon({ color }: { readonly color: string }): React.ReactElement {
  return <View style={[seatLayerPickerDrawnShape, styles.orbitIcon]}>
    <View style={[styles.orbitTopArc, { borderColor: color }]} />
    <View style={[styles.orbitBottomArc, { borderColor: color }]} />
    <View style={[styles.orbitArrowLeft, { borderRightColor: color }]} />
    <View style={[styles.orbitArrowRight, { borderLeftColor: color }]} />
  </View>;
}

function FocusIcon({ color }: { readonly color: string }): React.ReactElement {
  return <View style={[seatLayerPickerDrawnShape, styles.focusIcon]}>
    <View style={[styles.focusCorner, { borderColor: color, left: 0, top: 0 }]} />
    <View style={[styles.focusCorner, { borderColor: color, right: 0, top: 0, transform: [{ rotate: '90deg' }] }]} />
    <View style={[styles.focusCorner, { borderColor: color, bottom: 0, right: 0, transform: [{ rotate: '180deg' }] }]} />
    <View style={[styles.focusCorner, { borderColor: color, bottom: 0, left: 0, transform: [{ rotate: '270deg' }] }]} />
  </View>;
}

function PanIcon({ color }: { readonly color: string }): React.ReactElement {
  return <View style={[seatLayerPickerDrawnShape, styles.panIcon]}>
    <View style={[styles.panHorizontal, { backgroundColor: color }]} />
    <View style={[styles.panVertical, { backgroundColor: color }]} />
    <View style={[styles.panArrowUp, { borderBottomColor: color }]} />
    <View style={[styles.panArrowRight, { borderLeftColor: color }]} />
    <View style={[styles.panArrowDown, { borderTopColor: color }]} />
    <View style={[styles.panArrowLeft, { borderRightColor: color }]} />
  </View>;
}

function Icon({ kind, color, rtl }: { readonly kind: 'back' | 'previous' | 'next' | 'seatView' | 'fit' | 'recentre' | 'navigation' | 'zoomIn' | 'zoomOut'; readonly color: string; readonly rtl: boolean }): React.ReactElement {
  if (kind === 'seatView') return <OrbitIcon color={color} />;
  if (kind === 'fit' || kind === 'recentre') return <FocusIcon color={color} />;
  if (kind === 'navigation') return <PanIcon color={color} />;
  if (kind === 'zoomIn' || kind === 'zoomOut') {
    return <Text style={{ color, fontSize: 22, fontWeight: seatLayerPickerBold(500), lineHeight: 24 }}>{kind === 'zoomIn' ? '+' : '−'}</Text>;
  }
  const pointsRight = (kind === 'next') !== rtl;
  return <View style={[seatLayerPickerDrawnShape, styles.chevron, { borderColor: color, transform: [{ rotate: pointsRight ? '135deg' : '-45deg' }] }]} />;
}

function VenueButton({
  label, kind, enabled, onPress, theme, slots, rtl, labelled = false,
}: {
  readonly label: string;
  readonly kind: 'back' | 'previous' | 'next' | 'seatView' | 'fit' | 'recentre' | 'navigation' | 'zoomIn' | 'zoomOut';
  readonly enabled: boolean;
  readonly onPress: () => void;
  readonly theme: SeatLayerVenue3DChromeViewProps['theme'];
  readonly slots: VenueSlots | undefined;
  readonly rtl: boolean;
  readonly labelled?: boolean;
}): React.ReactElement {
  return <Pressable
    accessibilityLabel={label}
    accessibilityRole="button"
    accessibilityState={{ disabled: !enabled }}
    disabled={!enabled}
    onPress={onPress}
    style={({ pressed }) => ({ alignItems: 'center', flexShrink: labelled ? 1 : 0, justifyContent: 'center', minHeight: target, minWidth: target, opacity: enabled ? (pressed ? 0.72 : 1) : 0.48 })}
  >
    <View style={[
      styles.button,
      labelled ? styles.labelButton : undefined,
      // One dark glass, drawn once by the shared recipe (§3.14).
      { backgroundColor: glass.ground, borderColor: glass.border, borderRadius: seatLayerPickerTokens.radius.pill },
      slots?.immersiveChromeButton,
      {
        minHeight: kind === 'back' ? size.immersiveBackPillHeight : paint,
        minWidth: labelled ? target : Math.max(paint, size.immersiveNavCloseSize),
      },
    ]}>
      <Icon color={glass.ink} kind={kind} rtl={rtl} />
      {labelled ? <Text maxFontSizeMultiplier={deckClamp} numberOfLines={kind === 'back' ? 2 : undefined} style={[styles.buttonText, { color: glass.ink, fontFamily: theme.fontFamily, fontSize: kind === 'back' ? size.immersiveBackFontSize : size.immersiveNavChipFontSize }, slots?.immersiveChromeButtonText]}>{label}</Text> : null}
    </View>
  </Pressable>;
}

/** Context-free immersive chrome; the runtime remains the sole scene owner. */
export function SeatLayerVenue3DChromeView(props: SeatLayerVenue3DChromeViewProps): React.ReactElement {
  const rtl = I18nManager.isRTL;
  const slots = resolveSeatLayerPickerStyles({}, props.slots);
  const { fontScale, width } = useWindowDimensions();
  const onBackSize = useContext(SeatLayerVenue3DBackSizeContext);
  const back = useSeatLayerPickerPressedThroughCard(props.backVisible && !props.disabled ? props.onBack : undefined);
  const primaryAbove = width < deckWidth + deckLetters * Math.min(fontScale, deckClamp);
  const primary = !props.targeted || props.primaryVisible
    ? <VenueButton enabled={!props.disabled} kind={props.targeted ? 'seatView' : 'fit'} label={props.primaryLabel} labelled onPress={props.onPrimary} rtl={rtl} slots={slots} theme={props.theme} />
    : null;
  return <View pointerEvents="box-none" style={[styles.root, slots?.immersiveChromeContainer, sanitizeSeatLayerPickerStyle(props.style), styles.rootSafety]}>
    <View onLayout={(event) => {
      const { height, width: drawn } = event.nativeEvent.layout;
      if (!Number.isFinite(drawn) || !Number.isFinite(height)) return;
      onBackSize?.({ height, width: drawn });
    }} pointerEvents="box-none" style={[styles.backRail, { top: props.topInset }]}>
      {props.backVisible ? <View collapsable={false} ref={back} style={styles.back}>
        <VenueButton enabled={!props.disabled} kind="back" label={props.backLabel} labelled onPress={props.onBack} rtl={rtl} slots={slots} theme={props.theme} />
      </View> : null}
      {props.navigationLabel && props.onNavigation ? <VenueButton enabled={!props.disabled && props.navigationEnabled === true} kind="navigation" label={props.navigationLabel} onPress={props.onNavigation} rtl={rtl} slots={slots} theme={props.theme} /> : null}
    </View>
    {props.cardAsking === true || !props.targeted && props.showSceneControls === false ? null : <View pointerEvents="box-none" style={[styles.deck, { bottom: props.bottomInset }]}>
      {props.caption ? <View pointerEvents="none" style={[styles.caption, { backgroundColor: captionGlass.ground, borderColor: captionGlass.border }]}>
        <Text accessibilityLabel={props.caption} style={[styles.captionText, { color: captionGlass.ink, fontFamily: props.theme.fontFamily }]}>{
          seatLayerVenue3DCaptionInRoom(
            props.caption, props.captionView ?? '',
            Math.min(width, captionMaxWidth) * captionShare - captionSides, fontScale,
          )
        }</Text>
      </View> : null}
      {primaryAbove ? <View pointerEvents="box-none" style={styles.controls}>{primary}</View> : null}
      <View pointerEvents="box-none" style={styles.controls}>
        {props.targeted ? <>
          <VenueButton enabled={!props.disabled && props.previousEnabled} kind="previous" label={props.previousLabel} onPress={props.onPrevious} rtl={rtl} slots={slots} theme={props.theme} />
          {primaryAbove ? null : primary}
          <VenueButton enabled={!props.disabled && props.nextEnabled} kind="next" label={props.nextLabel} onPress={props.onNext} rtl={rtl} slots={slots} theme={props.theme} />
          <VenueButton enabled={!props.disabled && props.recentreEnabled} kind="recentre" label={props.recentreLabel} onPress={props.onRecentre} rtl={rtl} slots={slots} theme={props.theme} />
        </> : <>
          <VenueButton enabled={!props.disabled} kind="zoomOut" label={props.zoomOutLabel} onPress={props.onZoomOut} rtl={rtl} slots={slots} theme={props.theme} />
          {primaryAbove ? null : primary}
          <VenueButton enabled={!props.disabled} kind="zoomIn" label={props.zoomInLabel} onPress={props.onZoomIn} rtl={rtl} slots={slots} theme={props.theme} />
        </>}
      </View>
    </View>}
  </View>;
}

/** Scoped venue-3D controls. It never renders, fetches, or gestures the scene itself. */
export function SeatLayerVenue3DChrome(props: SeatLayerVenue3DChromeProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const snapshot = scope.snapshot;
  const visible = canOwnVenue(scope.controller, snapshot);
  const topInset = inset(props.topInset);
  const bottomInset = inset(props.bottomInset);
  const theme = useMemo(() => resolveSeatLayerPickerImmersiveTheme(scope.resolvedTheme), [scope.resolvedTheme]);
  const slots = useMemo(() => resolveSeatLayerPickerStyles(scope.styles, props.slots), [props.slots, scope.styles]);
  const requestRef = useRef<Readonly<{
    action: SeatLayerVenue3DAction | 'backOverride' | 'navigation' | 'seatView' | 'zoomIn' | 'zoomOut' | 'fit';
    controller: ReturnType<typeof useSeatLayerPickerScope>['controller'];
    mode?: string;
    seatId?: string;
    onBackToVenue?: () => Promise<unknown> | unknown;
    sessionId: number;
    runtimeSession?: string;
  }> | undefined>(undefined);
  const [busy, run] = usePickerSingleFlight(scope.sessionId, scope.reportError, async () => {
    const request = requestRef.current;
    const controller = scope.controller;
    const current = controller.getSnapshot();
    if (!request || !seatLayerImmersiveRequestIsCurrent(
      { controller: request.controller, scopeSessionId: request.sessionId, runtimeSessionId: request.runtimeSession },
      { controller, scopeSessionId: scope.sessionId, runtimeSessionId: current?.sessionId },
    )) return undefined;
    if (request.action === 'backOverride') {
      if (!request.onBackToVenue || !canOwnVenue(controller, current)) return undefined;
      await dispatchSeatLayerVenue3DBackOverride(request.onBackToVenue);
    } else if (request.action === 'navigation') {
      if (!request.mode || !canChangeNavigationMode(controller, current)) return undefined;
      await dispatchSeatLayerVenue3DNavigationMode(controller, request.mode);
    } else if (request.action === 'seatView') {
      if (!current || !request.seatId || current.map.view3DTargetSeatId !== request.seatId ||
        current.capabilities.includes('seatView') !== true ||
        !supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1', 'seat-view-v1'], ['picker.openSeatView'])) return undefined;
      await dispatchSeatLayerVenue3DSeatView(controller, request.seatId);
    } else if (request.action === 'zoomIn' || request.action === 'zoomOut' || request.action === 'fit') {
      const command = request.action === 'zoomIn' ? 'picker.zoomIn'
        : request.action === 'zoomOut' ? 'picker.zoomOut' : 'picker.zoomToFit';
      if (!canOwnVenue(controller, current) ||
        !supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1', 'zoom'], [command])) return undefined;
      await dispatchSeatLayerVenue3DCameraAction(controller, request.action);
    } else {
      if (!canOwnVenue(controller, current)) return undefined;
      const plan = planSeatLayerVenue3DAction(request.action, current);
      if (!plan || !supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1', 'venue-3d-v1'], ['picker.setBuyerView'])) return undefined;
      await dispatchSeatLayerVenue3DAction(controller, plan);
    }
    if (!seatLayerImmersiveRequestIsCurrent(
      { controller: request.controller, scopeSessionId: request.sessionId, runtimeSessionId: request.runtimeSession },
      { controller, scopeSessionId: scope.sessionId, runtimeSessionId: controller.getSnapshot()?.sessionId },
    )) return undefined;
    return undefined;
  });
  const lease = useMemo(() => props.reserveInset && visible ? scope.claimViewportInsetBand('immersive') : undefined, [props.reserveInset, scope.claimViewportInsetBand, scope.sessionId, visible]);
  // With the map's own buttons over the scene, nothing of this stands on it without a target.
  const showSceneControls = props.showSceneControls !== false || seatLayerPickerScenePlaces(snapshot) === undefined;
  useSeatLayerPickerInsetLease(lease, seatLayerImmersiveInsetPlan(visible, topInset, bottomInset,
    !showSceneControls
      ? { corner: seatLayerVenue3DCornerTaken(snapshot, scope.bridgeConfig), deck: false } : undefined));
  const opacity = useRef(new Animated.Value(0)).current;
  useLayoutEffect(() => {
    const animation = Animated.timing(opacity, { duration: seatLayerImmersiveDuration(reducedMotion), easing: Easing.bezier(...theme.motion.curve.easeEnter.cubicBezier), toValue: visible ? 1 : 0, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [opacity, reducedMotion, theme.motion.curve.easeEnter.cubicBezier, visible]);
  if (!visible || !snapshot) return null;
  const seats = seatLayerVenue3DNeighbours(snapshot);
  const act = (action: SeatLayerVenue3DAction) => () => {
    requestRef.current = Object.freeze({
      action: action === 'back' && props.onBackToVenue ? 'backOverride' : action,
      controller: scope.controller,
      onBackToVenue: action === 'back' ? props.onBackToVenue : undefined,
      sessionId: scope.sessionId,
      runtimeSession: snapshot.sessionId,
    });
    run();
  };
  // With the `map` gestures the fingers already move and turn the venue, so the
  // mode control is drawn for the earlier gestures alone.
  const navigationAvailable = scope.bridgeConfig?.touchNavigation3D === 'classic' &&
    canChangeNavigationMode(scope.controller, snapshot);
  const seatViewAvailable = seats.targetSeatId !== undefined && snapshot.capabilities.includes('seatView') &&
    supportsSeatLayerPickerSurface(scope.controller, ['native-chrome-contract-v1', 'seat-view-v1'], ['picker.openSeatView']);
  const moving = snapshot.map.view3DNavigationMode === 'pan';
  const sectionId = seats.target === undefined ? undefined : snapshot.sections.find((section) =>
    section.label === seats.target?.sectionLabel || section.displayLabel === seats.target?.sectionLabel,
  )?.id;
  const changeNavigation = () => {
    requestRef.current = Object.freeze({
      action: 'navigation',
      controller: scope.controller,
      mode: moving ? 'orbit' : 'pan',
      sessionId: scope.sessionId,
      runtimeSession: snapshot.sessionId,
    });
    run();
  };
  const camera = (action: 'zoomIn' | 'zoomOut' | 'fit') => () => {
    requestRef.current = Object.freeze({
      action, controller: scope.controller, sessionId: scope.sessionId,
      runtimeSession: snapshot.sessionId,
    });
    run();
  };
  const openSeatView = () => {
    requestRef.current = Object.freeze({
      action: 'seatView', controller: scope.controller, seatId: seats.targetSeatId,
      sessionId: scope.sessionId, runtimeSession: snapshot.sessionId,
    });
    run();
  };
  const targeted = seats.targetSeatId !== undefined;
  return <Animated.View style={[styles.animatedRoot, { opacity }]} pointerEvents="box-none">
    <SeatLayerVenue3DChromeView
      backVisible={targeted}
      cardAsking={props.cardAsking}
      showSceneControls={showSceneControls}
      backLabel={scope.strings.translate(snapshot?.map.view3DReturnsTo === 'list' ? 'back' : 'backToVenue')}
      bottomInset={bottomInset}
      caption={seatLayerVenue3DCaption(seats.target, sectionId, scope.strings.translate, scope.strings.translate('viewFromYourSeat'))}
      captionView={scope.strings.translate('viewFromYourSeat')}
      disabled={scope.isBusy || busy}
      nextEnabled={seats.nextSeatId !== undefined}
      nextLabel={scope.strings.translate('nextSeat')}
      onBack={act('back')}
      onNext={act('next')}
      onPrevious={act('previous')}
      onRecentre={act('recentre')}
      onPrimary={targeted ? openSeatView : camera('fit')}
      onZoomIn={camera('zoomIn')}
      onZoomOut={camera('zoomOut')}
      navigationEnabled={navigationAvailable}
      navigationLabel={navigationAvailable ? scope.strings.translate(moving ? 'moveVenue' : 'rotateVenue') : undefined}
      onNavigation={navigationAvailable ? changeNavigation : undefined}
      previousEnabled={seats.previousSeatId !== undefined}
      previousLabel={scope.strings.translate('previousSeat')}
      recentreEnabled={targeted}
      recentreLabel={scope.strings.translate('recentre')}
      primaryVisible={!targeted || seatViewAvailable}
      primaryLabel={scope.strings.translate(targeted ? 'viewFromHere' : 'fitWholeVenue')}
      targeted={targeted}
      zoomInLabel={scope.strings.translate('zoomIn')}
      zoomOutLabel={scope.strings.translate('zoomOut')}
      slots={slots}
      style={props.style}
      theme={theme}
      topInset={topInset}
    />
  </Animated.View>;
}

/** Alias for the scoped venue-3D chrome. */
export const SeatLayerVenue3D = SeatLayerVenue3DChrome;

const styles = {
  animatedRoot: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 } as ViewStyle,
  back: { flexShrink: 1 } as ViewStyle,
  backRail: { flexDirection: 'row', gap: 8, maxWidth: '94%', position: 'absolute', start: 10 } as ViewStyle,
  button: { alignItems: 'center', borderWidth: 1, flexDirection: 'row', gap: 6, justifyContent: 'center', overflow: 'hidden', paddingHorizontal: size.immersiveNavChipPaddingX } as ViewStyle,
  buttonText: { flexShrink: 1, fontSize: size.immersiveNavChipFontSize, fontWeight: seatLayerPickerBold(800) } as TextStyle,
  caption: { borderRadius: seatLayerPickerTokens.radius.chip, borderWidth: 1, marginBottom: 8, maxWidth: '90%', paddingHorizontal: 12, paddingVertical: 7 } as ViewStyle,
  captionText: { textAlign: 'center', fontSize: size.immersiveCaptionFontSize, fontWeight: seatLayerPickerBold(700) } as TextStyle,
  chevron: { borderLeftWidth: 2, borderTopWidth: 2, height: size.immersiveBackIconSize / 2, width: size.immersiveBackIconSize / 2 } as ViewStyle,
  controls: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'center', maxWidth: '100%', paddingHorizontal: 4 } as ViewStyle,
  deck: { alignItems: 'center', left: 0, position: 'absolute', right: 0 } as ViewStyle,
  focusCorner: { borderLeftWidth: 2, borderTopWidth: 2, height: 6, position: 'absolute', width: 6 } as ViewStyle,
  focusIcon: { height: 16, width: 16 } as ViewStyle,
  labelButton: { paddingHorizontal: size.immersiveNavChipPaddingX } as ViewStyle,
  orbitArrowLeft: { borderBottomColor: 'transparent', borderBottomWidth: 3, borderRightWidth: 4, borderTopColor: 'transparent', borderTopWidth: 3, bottom: 0, height: 0, left: 0, position: 'absolute', width: 0 } as ViewStyle,
  orbitArrowRight: { borderBottomColor: 'transparent', borderBottomWidth: 3, borderLeftWidth: 4, borderTopColor: 'transparent', borderTopWidth: 3, height: 0, position: 'absolute', right: 0, top: 0, width: 0 } as ViewStyle,
  orbitBottomArc: { borderBottomWidth: 2, borderRadius: 9, bottom: 1, height: 10, left: 1, position: 'absolute', width: 16 } as ViewStyle,
  orbitIcon: { height: 16, width: 18 } as ViewStyle,
  orbitTopArc: { borderRadius: 9, borderTopWidth: 2, height: 10, left: 1, position: 'absolute', top: 1, width: 16 } as ViewStyle,
  panArrowDown: { borderLeftColor: 'transparent', borderLeftWidth: 3, borderRightColor: 'transparent', borderRightWidth: 3, borderTopWidth: 4, bottom: 0, height: 0, left: 6, position: 'absolute', width: 0 } as ViewStyle,
  panArrowLeft: { borderBottomColor: 'transparent', borderBottomWidth: 3, borderRightWidth: 4, borderTopColor: 'transparent', borderTopWidth: 3, height: 0, left: 0, position: 'absolute', top: 6, width: 0 } as ViewStyle,
  panArrowRight: { borderBottomColor: 'transparent', borderBottomWidth: 3, borderLeftWidth: 4, borderTopColor: 'transparent', borderTopWidth: 3, height: 0, position: 'absolute', right: 0, top: 6, width: 0 } as ViewStyle,
  panArrowUp: { borderBottomWidth: 4, borderLeftColor: 'transparent', borderLeftWidth: 3, borderRightColor: 'transparent', borderRightWidth: 3, height: 0, left: 6, position: 'absolute', top: 0, width: 0 } as ViewStyle,
  panHorizontal: { height: 2, left: 3, position: 'absolute', top: 8, width: 12 } as ViewStyle,
  panIcon: { height: 18, width: 18 } as ViewStyle,
  panVertical: { height: 12, left: 8, position: 'absolute', top: 3, width: 2 } as ViewStyle,
  root: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 } as ViewStyle,
  rootSafety: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 } as ViewStyle,
} as const;
