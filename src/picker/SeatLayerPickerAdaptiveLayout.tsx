import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { I18nManager, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { canRenderSeatLayerPickerAccessibilityFilters, SeatLayerPickerAccessibilityFilters } from './accessibility';
import {
  seatLayerPickerAccessibilityOrder,
  seatLayerPickerFocusOn,
  seatLayerPickerReadingOrderId,
  seatLayerPickerScaledExtent,
  seatLayerPickerTypeScaleClamp,
} from './a11y';
import { ordered, underDialog } from './adaptiveOrder';
import { useSeatLayerPickerAdaptiveInteraction } from './adaptiveInteraction';
import {
  planSeatLayerPickerAdaptiveLayout,
  planSeatLayerPickerPhoneBands,
  seatLayerPickerAdaptiveInteractionBlocked,
  seatLayerPickerPendingCandidateEpochFor,
} from './adaptiveLayoutState';
import { useSeatLayerPickerAdaptiveSheetOpening } from './adaptiveSheetOpening';
import type { SeatLayerPickerBuilders } from './builders';
import { SeatLayerConfirmCard, seatLayerPickerConfirmCardRoom, type SeatLayerConfirmCardProps } from './SeatLayerConfirmCard';
import { SeatLayerPickerSeatConfirmation } from './SeatLayerPickerSeatConfirmation';
import { useSeatLayerPickerConfirmAddChoreography } from './confirmAddChoreography';
import { SeatLayerCartLandingProvider } from './cartLanding';
import { SeatLayerPickerBesideSeat } from './besideSeat';
import { SpotlightGlass } from './SpotlightGlass';
import { useSeatLayerPickerSeatRemovalSeat } from './seatConfirmationRemoval';
import { useSeatLayerPickerSeatRemovalPrompt } from './seatRemovalPrompt';
import { useSeatLayerPickerSeatLiftBinding } from './seatLiftBinding';
import { SeatLayerPickerToastLayer, useSeatLayerPickerToastQueue } from './SeatLayerPickerToast';
import { useSeatLayerPickerHoldLapseMessages } from './holdLapseMessages';
import { SeatLayerHoldOwnershipNotice } from './SeatLayerHoldOwnershipNotice';
import { SeatLayerPickerSalesClosedStatement } from './SeatLayerPickerAccessPanel';
import { SeatLayerPickerSoldOutOverlay } from './SeatLayerPickerStateOverlays';
import type { SeatLayerPickerSelectedSeat } from './models';
import { SeatLayerBestSeatsForm } from './SeatLayerBestSeatsForm';
import { SeatLayerBookButton, SeatLayerCartSheet } from './SeatLayerCartSheet';
import { SeatLayerCartList } from './SeatLayerCartList';
import { SeatLayerDockBar } from './SeatLayerDockBar';
import { SeatLayerMeasuredFloorStrip } from './SeatLayerFloorStrip';
import { SeatLayerPickerFloorSelector } from './SeatLayerPickerFloorSelector';
import { SeatLayerPickerWidePanel } from './SeatLayerPickerWidePanel';
import { SeatLayerPickerSectionNavigator } from './SeatLayerPickerSectionNavigator';
import { SeatLayerMapControls, seatLayerPickerMapControlsEdgeInset } from './SeatLayerMapControls';
import { useSeatLayerPickerPhoneCorner } from './phoneCorner';
import { SeatLayerPickerChart } from './SeatLayerPickerChart';
import { SeatLayerPickerGAPrompt, SeatLayerPickerTablePrompt } from './SeatLayerPickerDecisionPrompts';
import { createSeatLayerPickerTableCandidate } from './decisionPrompts';
import { isSeatLayerPickerSnapshotEmpty, isSeatLayerPickerSoldOut } from './emptyState';
import { SeatLayerPickerHeader } from './header';
import { SeatLayerPickerStatusBarGround } from './headerGround';
import { SeatLayerPickerHoldCountdown } from './SeatLayerPickerHoldCountdown';
import { SeatLayerPickerHaptics } from './SeatLayerPickerHaptics';
import type { SeatLayerPickerHapticAdapter } from './hapticPlayer';
import { SeatLayerHoldLapseNotice } from './SeatLayerHoldLapseNotice';
import { useSeatLayerPickerMapInsets } from './insetLeaseLifecycle';
import { SeatLayerPriceLegend } from './SeatLayerPriceLegend';
import { SeatLayerPickerWidePriceList } from './SeatLayerPickerWidePriceList';
import { useSeatLayerPickerMapReadable } from './mapReader';
import { useSeatLayerPickerScreenReader } from './screenReader';
import { SeatLayerSeatPanoramaChrome } from './SeatLayerSeatPanoramaChrome';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { SeatLayerPickerScopeBackHandler } from './scopeBackHandler';
import { SeatLayerPickerActionError } from './actionError';
import { invokeSeatLayerPickerCallback } from './callback';
import type { SeatLayerPickerCallbacks } from './callbacks';
import { SeatLayerPickerPromptTransition } from './SeatLayerPickerPromptTransition';
import { useSeatLayerPickerRetirePendingSeat } from './retirePendingSeat';
import {
  SeatLayerSelectionFlight,
  type SeatLayerSelectionFlightMoment,
} from './SeatLayerSelectionFlight';
import { planSeatLayerSelectionFlight } from './selectionFlightState';
import { SeatLayerPickerStatusCover } from './loadingGivesWay';
import { SeatLayerPickerEmptyView, SeatLayerPickerErrorView, SeatLayerPickerLoadingView, SeatLayerPickerTestModeIndicator } from './status';
import { planSeatLayerPickerPhoneTop } from './phoneTop';
import { SeatLayerPickerSystemStatusBar } from './systemStatusBar';
import { SeatLayerVenue3DChrome } from './SeatLayerVenue3DChrome';
import { SeatLayerVenue3DBackSizeContext } from './venue3DBackSize';
import { seatLayerPickerColorAlpha } from './mapChromeTheme';
import { chartSeatLayerPickerColor } from './chartColor';
import { renderSeatLayerPickerAdaptivePart as part } from './adaptiveParts';
import { SeatLayerPickerAdaptiveStates } from './adaptiveStates';
import { seatLayerPickerAdaptiveStyles as styles, seatLayerPickerMapTopLine } from './adaptiveStyles';
import { SeatLayerPickerControlsWhileAsking, seatLayerPickerLevelButtonFoot, seatLayerPickerSceneRowRise } from './controlsWhileAsking';
import { seatLayerVenue3DCornerTaken } from './immersiveChrome';
import { resolveSeatLayerPickerAdaptiveChromeEligibility } from './adaptiveChromeEligibility';
import { seatLayerPickerScreenSides } from './drawnShape';
import type { SeatLayerPickerCheckoutHandoff } from './models';
import type { SelectedSeat } from '../types';
import { seatLayerPickerAsksForSuites, type SeatLayerPickerOptions } from './options';
import {
  resolveSeatLayerPickerAdaptiveSafeLayout,
  type SeatLayerPickerAdaptiveMeasuredBounds,
} from './adaptiveSafeLayout';
import type { SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import { sanitizeSeatLayerPickerStyle } from './styles';
import { seatLayerPickerSceneChoice, seatLayerPickerScenePlaces } from './venuePlaces';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerConnectionStatus, seatLayerPickerWideConnectionPlace } from './connectionStatus';
import { useSeatLayerPickerConnectionMessages } from './connectionMessages';
import { useSeatLayerPickerPageMessages } from './pageMessages';
import { SeatLayerPickerStillSize } from './stillSize';
import { SeatLayerSuiteAskingContext } from './suiteAsking';
import { useSeatLayerSuiteRequestOf } from './suiteRequestHooks';
import { seatLayerSuiteStandsAside, useSeatLayerSuiteRequestLayout } from './suiteRequestLayout';
import { SeatLayerVenueSketchContext } from './venueSketch';
import { seatLayerReadyMadeVenueSketch } from './venueSketchLayout';

const noSeatView = () => undefined;
const noSeatViewSubscription = () => () => undefined;

export interface SeatLayerPickerAdaptiveLayoutProps {
  readonly options?: SeatLayerPickerOptions;
  readonly builders?: SeatLayerPickerBuilders;
  readonly style?: StyleProp<ViewStyle>;
  readonly onClose?: () => void | Promise<void>;
  /** Checkout ownership is supplied to the cart composition when that part is mounted. */
  readonly onCheckout: (handoff: SeatLayerPickerCheckoutHandoff) => void | Promise<void>;
  readonly onSnapshotChanged?: () => unknown;
  readonly onReady?: SeatLayerPickerCallbacks['onReady'];
  readonly onSeatSelected?: SeatLayerPickerCallbacks['onSeatSelected'];
  readonly onSeatViewOpened?: SeatLayerPickerCallbacks['onSeatViewOpened'];
  readonly onSeatConfidence?: SeatLayerPickerCallbacks['onSeatConfidence'];
  readonly onSectionFocused?: SeatLayerPickerCallbacks['onSectionFocused'];
  readonly onSeatRemoved?: SeatLayerPickerCallbacks['onSeatRemoved'];
  /** §3.13.3: the host has been told and may be running its own recovery. */
  readonly hostOwnsAccessRecovery?: boolean;
  readonly hapticAdapter?: SeatLayerPickerHapticAdapter;
  /** Host safe geometry for the measured ready-made surface. */
  readonly safeAreaInsets?: SeatLayerPickerSafeAreaInsetInput;
  /** Controlled modal cleanup must surrender global native ownership before unmount. */
  readonly presentationActive?: boolean;
}

/** Lets adaptive forward accepted modal-safe geometry while standalone parts remain optional. */
function withSafeArea(
  Component: React.ElementType,
  safeAreaInsets: SeatLayerPickerSafeAreaInsetInput,
  props?: Readonly<Record<string, unknown>>,
): React.ReactElement {
  return React.createElement(Component, { ...props, safeAreaInsets });
}

/** Inner adaptive composition. The outer route, provider, and page lifecycle remain host-owned. */
export function SeatLayerPickerAdaptiveLayout({
  builders,
  onClose,
  onCheckout,
  onSeatRemoved,
  hostOwnsAccessRecovery = false,
  onSectionFocused,
  onSeatConfidence,
  onSeatSelected,
  onSeatViewOpened,
  onSnapshotChanged,
  onReady,
  options,
  style,
  hapticAdapter,
  safeAreaInsets,
  presentationActive = true,
}: SeatLayerPickerAdaptiveLayoutProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const rootRef = useRef<View>(null);
  /** §4.10 — where focus returns when a decision surface hands the screen back. */
  const mapRegionRef = useRef<View>(null);
  const confirmOriginRef = useRef<Readonly<{ x: number; y: number }> | undefined>(undefined);
  const flightSequenceRef = useRef(0);
  const [selectionFlight, setSelectionFlight] = useState<SeatLayerSelectionFlightMoment | undefined>(undefined);
  // §3.8.2 — `picker.frameSeat` is camera only and publishes no snapshot, so a
  // seat's reported `screenPoint` is where it sat BEFORE the lift. The hole
  // adds this, or it lands a whole lift band below the seat.
  const [anchorDy, setAnchorDy] = useState(0);
  // The lift reports its pan from a `useLayoutEffect` that runs on EVERY
  // render, so an unconditional write here would re-render, re-sync and report
  // again. The value is a pixel offset that settles; only a move is news.
  const reportAnchorDy = useCallback((dy: number) => {
    setAnchorDy((current) => Math.abs(current - dy) < .5 ? current : dy);
  }, []);
  const [bounds, setBounds] = useState<SeatLayerPickerAdaptiveMeasuredBounds | undefined>(undefined);
  const [mapHeight, setMapHeight] = useState(0);
  // The band the seat card covers, measured from the map's foot (§3.8.2).
  const [cardBand, setCardBand] = useState(0);
  const safeLayout = useMemo(
    () => resolveSeatLayerPickerAdaptiveSafeLayout(bounds, safeAreaInsets),
    [bounds, safeAreaInsets],
  );
  const windowSize = useWindowDimensions();
  const screenReader = useSeatLayerPickerScreenReader();
  const shortestSide = Math.min(windowSize.width, windowSize.height);
  const plan = useMemo(
    () => planSeatLayerPickerAdaptiveLayout(safeLayout.usableWidth, options, shortestSide),
    [options, safeLayout.usableWidth, shortestSide],
  );
  const wide = plan.layout === 'wide';
  const openingKey = seatLayerPickerPendingCandidateEpochFor({
    id: 'adaptive-sheet', controller: scope.controller, scopeSessionId: scope.sessionId, runtimeSessionId: scope.snapshot?.sessionId,
  });
  useSeatLayerPickerAdaptiveSheetOpening(
    scope, openingKey, plan.options.chrome.cartSheet, plan.options.panelInitiallyCollapsed,
  );
  const gaClick = useSyncExternalStore(
    scope.controller.subscribeGACandidate,
    scope.controller.getGACandidate,
    scope.controller.getGACandidate,
  );
  const snapshot = scope.snapshot;
  const nativeChrome = scope.controller.mapController.isReady &&
    scope.controller.mapController.supportsPickerCapability('native-chrome-contract-v1');
  const seatView = useSyncExternalStore(
    scope.controller.subscribeSeatView ?? noSeatViewSubscription,
    scope.controller.getSeatView ?? noSeatView,
    scope.controller.getSeatView ?? noSeatView,
  );
  const focusedSectionId = snapshot?.map.focusedSectionId ?? scope.presentation.focusedSection?.sectionId;
  const focusedSection = typeof focusedSectionId === 'string'
    ? snapshot?.sections.find((section) => section.id === focusedSectionId)
    : snapshot?.map.focusedSection;
  const chromeEligibility = resolveSeatLayerPickerAdaptiveChromeEligibility({
    controller: scope.controller, snapshot, seatView,
    enable3D: plan.options.enable3D, enableSeatView: plan.options.enableSeatView,
    fit: plan.options.chrome.fit, hasFocusedSection: focusedSection !== undefined,
    map3D: plan.options.chrome.map3D, overview: plan.options.chrome.overview,
  });
  const panoramaVisible = chromeEligibility.panorama;
  // Full native panorama chrome requires the negotiated contract. A legacy
  // runtime may still report the exact open seat view; that is sufficient to
  // stand map chrome down while this pending seat is being inspected.
  const removalSeat = useSeatLayerPickerSeatRemovalSeat();
  const suiteAsked = useSeatLayerSuiteRequestOf(scope.controller);
  const askedSeatId = suiteAsked?.seatId ?? scope.pendingSeat?.id ?? removalSeat?.id;
  const panoramaUp = panoramaVisible || (askedSeatId !== undefined && seatView?.seatId === askedSeatId);
  const venueMode = snapshot?.map.buyerView === 'venue3d';
  const mapReadable = useSeatLayerPickerMapReadable(scope, !venueMode && !panoramaUp);
  // The 3D view names its places: the map's own buttons stand over it while no seat is the target.
  const scenePlaces = panoramaUp ? undefined : seatLayerPickerScenePlaces(snapshot);
  const sceneControls = scenePlaces !== undefined && plan.options.chrome.mapControls;
  const dockVisible = !venueMode && !panoramaUp && plan.options.chrome.showDockBar && nativeChrome &&
    snapshot?.map.rung === 'seats' && focusedSection !== undefined;
  const phoneControls = !wide && !panoramaUp && plan.options.chrome.mapControls
    ? Object.freeze({
      bottom: chromeEligibility.canFit,
      left: chromeEligibility.canOverview,
      right: chromeEligibility.canSwitchView,
    })
    : Object.freeze({ bottom: false, left: false, right: false });
  const [viewModeWidth, setViewModeWidth] = useState<number | undefined>(undefined);
  const [back, setBack] = useState<{ readonly width: number; readonly height: number } | undefined>(undefined);
  const [floorWidth, setFloorWidth] = useState<number | undefined>(undefined);
  const categoriesVisible = nativeChrome && (snapshot?.categories.some((category) => !category.notForSale) ?? false);
  const floorsVisible = (snapshot?.map.floors.length ?? 0) > 1;
  const venueVisible = venueMode && !panoramaUp && plan.options.chrome.venue3D && plan.options.enable3D && nativeChrome &&
    snapshot?.capabilities.includes('venue3d') === true && scope.controller.mapController.supportsPickerCapability('venue-3d-v1') &&
    scope.controller.mapController.supportsPickerCommand('picker.setBuyerView');
  // An app's own strip is drawn wherever the app has not turned the strip off.
  const ownFloorStrip = !wide && builders?.floorStrip !== undefined && options?.chrome?.floorStrip !== false;
  const floorStripVisible = !venueMode && !panoramaUp && (plan.options.chrome.floorStrip || ownFloorStrip) && floorsVisible && nativeChrome &&
    scope.controller.mapController.supportsPickerCommand('picker.setFloor');
  // The strip is the map's alone, so in 3D the button is there beside it too.
  const floorSelectorVisible = !panoramaUp && plan.options.chrome.floorSelector &&
    (venueMode ? seatLayerPickerSceneChoice(scenePlaces) !== undefined
      : (!plan.options.chrome.floorStrip || ownFloorStrip) && floorsVisible) &&
    scope.controller.mapController.isReady && nativeChrome &&
    scope.controller.mapController.supportsPickerCommand('picker.setFloor');
  const testBadgeVisible = snapshot?.event.mode === 'test' && nativeChrome;
  const [testBadgeWidth, setTestBadgeWidth] = useState<number | undefined>(undefined);
  const measureBadge = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    if (Number.isFinite(next) && next > 0) setTestBadgeWidth((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
  };
  // §3.5, 0.9.1: the disc HEADS the map's control column on both compositions,
  // so it is drawn BY that column and cannot outlive it. A host that turns the
  // column off turns the disc off with it — and, decisively, stops the phone
  // leasing the runtime a bottom band for a control nobody drew.
  //
  // The disc is not a camera control, though, so it is its own reason for the
  // column to exist: a runtime that answers no zoom, fit or overview command
  // still filters seats, and gating the disc on the camera's eligibility took
  // the filter off that buyer's map entirely.
  const accessibilityVisible = (!venueMode || sceneControls) && !panoramaUp && nativeChrome && plan.options.chrome.accessibility &&
    plan.options.chrome.mapControls &&
    canRenderSeatLayerPickerAccessibilityFilters(scope.controller, snapshot);
  const priceRailAvailable = plan.options.chrome.priceLegend && categoriesVisible;
  // A band between the header and the map cannot collide with the Map / 3D
  // control, so it no longer waits for that control to be measured: the wait
  // was what kept the rail off the phone entirely when the measurement never
  // arrived. It stays over the 3D venue too; only the view from a seat, which
  // takes the whole surface, has none.
  const legendVisible = !panoramaUp && priceRailAvailable;
  // The scene's way back stands on the map, not under the prices: the band is a
  // row above the map, so its height never counts here.
  const immersiveTopInset = seatLayerPickerMapControlsEdgeInset;
  const backPillDrawn = venueMode && venueVisible;
  const badgeCleared = backPillDrawn && seatLayerVenue3DCornerTaken(snapshot, scope.bridgeConfig);
  const { backTop, badgeTop, connection, floorBottom, floorRail, topHeight } = planSeatLayerPickerPhoneTop({
    backPillDrawn, badgeCleared, floorStripVisible, immersiveTopInset, testBadgeVisible,
    ownFloorStrip: builders?.floorStrip !== undefined,
    controls: phoneControls.left || phoneControls.right, viewModeVisible: phoneControls.right,
    sideways: windowSize.width > windowSize.height, mapWidth: safeLayout.usableWidth ?? 0,
    badgeWidth: testBadgeWidth, viewModeWidth, back, floorWidth,
  });
  // §4.10 — the dock's reported band has to be the height it DRAWS, or a
  // focused section lands under a dock that grew with the buyer's type.
  const drawnDockHeight = seatLayerPickerScaledExtent(
    seatLayerPickerTokens.size.dockBarHeight,
    seatLayerPickerTypeScaleClamp('dock'),
  );
  const bottomInset = dockVisible ? drawnDockHeight : 0;
  const phoneBands = planSeatLayerPickerPhoneBands({ topHeight, dockHeight: bottomInset });
  const fatal = !scope.isReady && scope.error !== undefined;
  const emptySnapshot = scope.isReady && isSeatLayerPickerSnapshotEmpty(snapshot);
  // On a phone the sold-out statement covers the map alone, and the row stays.
  const phoneSoldOut = !wide && scope.isReady && isSeatLayerPickerSoldOut(snapshot);
  const ticketPanelVisible = plan.options.chrome.cartSheet && (phoneSoldOut || !emptySnapshot);
  const pendingId = typeof scope.pendingSeat?.id === 'string' ? scope.pendingSeat.id : undefined;
  const candidateEpoch = pendingId === undefined ? undefined : seatLayerPickerPendingCandidateEpochFor({
    id: pendingId,
    controller: scope.controller,
    scopeSessionId: scope.sessionId,
    runtimeSessionId: snapshot?.sessionId,
  });
  const tableCandidate = pendingId !== undefined && candidateEpoch !== undefined && (snapshot?.revision ?? 0) > 0
    ? createSeatLayerPickerTableCandidate({
      controller: scope.controller, snapshot, sessionId: scope.sessionId,
      readOnly: scope.readOnly, isBusy: scope.isBusy,
    }, pendingId, candidateEpoch)
    : undefined;
  const gaActive = scope.isReady && !scope.readOnly && gaClick !== undefined;
  // §3.13.19 — a suite without a price is no seat of the cart: its card stands at
  // the foot of the map on both widths, over a map that keeps its touches.
  const suite = scope.isReady && !scope.readOnly && !gaActive && !panoramaUp ? suiteAsked : null;
  const cardRoom = () => seatLayerPickerConfirmCardRoom(mapHeight, wide ? 0 : phoneBands.top, bottomInset);
  const suiteCard = useSeatLayerSuiteRequestLayout(scope, builders, suite, suite === null ? {} : {
    maxHeight: cardRoom(), onBandChange: setCardBand, safeAreaInsets: safeLayout.insets,
    show3D: plan.options.enable3D, showSeatView: plan.options.enableSeatView,
  });
  const tableActive = scope.isReady && !scope.readOnly && !gaActive && suite === null && tableCandidate !== undefined;
  // §3.8/§3.8.4a — the card asks one of two questions about one seat. The add
  // is a pending confirmation; the remove is a retap of a carted seat, which
  // has no pending confirmation at all, so gating the card on one hid it.
  // Only the view from a seat takes the card off, as it covers the whole map;
  // the 3D venue is where a seat is chosen, and asks there (§3.8.8).
  const cardEligible = scope.isReady && !scope.readOnly && !gaActive && suite === null && !tableActive &&
    !panoramaUp && plan.options.chrome.confirmCard;
  const removeActive = cardEligible && removalSeat !== null;
  const seatActive = cardEligible && scope.pendingSeat !== null && plan.options.confirmSelection;
  const cardActive = seatActive || removeActive;
  const cardUp = cardActive || suite !== null;
  const cardSeat = (scope.pendingSeat ?? removalSeat) as SeatLayerPickerSelectedSeat | null;
  const cardSeatId = typeof cardSeat?.id === 'string' && cardActive ? cardSeat.id : null;
  const dismissRemoval = useSeatLayerPickerSeatRemovalPrompt(scope, removeActive ? removalSeat?.id : undefined);
  // A tap beside the card: an added seat goes back, a carted one stays (§3.8.5).
  const onOutsidePress = seatActive
    ? () => { if (!scope.isBusy) void scope.cancelPending(); }
    : removeActive ? dismissRemoval : undefined;
  // The panel's own card is laid out for the open map. Inside the venue, and
  // for the remove question, both widths ask with the one compact card.
  const wideMapCard = wide && seatActive && !venueMode;
  // On the open map beside the panel either question stands beside its seat and
  // leaves the map its colours; without a place for the seat an add is asked in
  // the middle, over a wash.
  const besideSeat = wide && cardActive && !venueMode ? cardSeat?.screenPoint : undefined;
  const cardAtFoot = suite !== null || (cardActive && !wideMapCard && besideSeat === undefined);
  const confirmationAction = ({ action, seat }: { action: string; seat: unknown }) => {
    if (action === 'confirm') invokeSeatLayerPickerCallback(onSeatSelected, seat as never, scope.reportError);
    if (action === 'seatView' || action === 'venue3d') invokeSeatLayerPickerCallback(onSeatViewOpened, seat as never, scope.reportError);
    if (action !== 'confirm') return;
    advanceAdd({ kind: 'press' });
    const origin = confirmOriginRef.current;
    confirmOriginRef.current = undefined;
    const root = rootRef.current;
    if (wide || !ticketPanelVisible || origin === undefined || root === null) return;
    const selected = seat as SelectedSeat;
    const category = scope.snapshot?.categories.find((item) => item.key === selected.categoryKey);
    const color = chartSeatLayerPickerColor(category?.color, scope.resolvedTheme.colors.accent);
    const sessionId = scope.sessionId;
    root.measureInWindow((x, y, width, height) => {
      if (scope.sessionId !== sessionId) return;
      const path = planSeatLayerSelectionFlight({ x, y, width, height }, origin, safeLayout.insets.bottom);
      if (!path) return;
      setSelectionFlight(Object.freeze({ id: ++flightSequenceRef.current, color, ...path }));
    });
  };
  // The table prompt answers the pending table: Update confirms it, Remove or a
  // dismissal takes it back. Once its lease has closed it stays mounted for that
  // dismissal but no longer owns the screen, and the seat is not auto-confirmed.
  const tableKey = tableActive ? `table:${pendingId ?? ''}:${candidateEpoch ?? ''}` : undefined;
  const tableLeaseLive = scope.presentation.prompt?.kind === 'tableDecision';
  const openedTableRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => { if (tableKey !== undefined && tableLeaseLive) openedTableRef.current = tableKey; }, [tableKey, tableLeaseLive]);
  const tableEnded = tableKey !== undefined && openedTableRef.current === tableKey && !tableLeaseLive;
  const cancelTable = () => { void scope.cancelPending(); };
  // A builder for the panel's add card knows nothing of the remove question.
  const removeCardBuilders = builders?.confirmCard === undefined ? undefined : builders;
  const promptPart = gaActive
    ? part(builders, scope, 'generalAdmissionPrompt', <SeatLayerPickerGAPrompt safeAreaInsets={safeLayout.insets} />)
    : suiteCard !== undefined ? suiteCard.part : tableActive
      ? part(builders, scope, 'tablePrompt', <SeatLayerPickerTablePrompt candidate={tableCandidate} safeAreaInsets={safeLayout.insets} onConfirm={() => scope.confirmPending()} onRemoved={cancelTable} onDismiss={cancelTable} />)
      : wideMapCard
        ? part(builders, scope, 'seatConfirmation', <SeatLayerPickerSeatConfirmation showSeatView={plan.options.enableSeatView} show3D={plan.options.enable3D} onAction={confirmationAction} />)
        : cardActive
          ? part(wide && removeActive ? removeCardBuilders : builders, scope, wide && seatActive ? 'seatConfirmation' : 'confirmCard', <SeatLayerConfirmCard
            showSeatView={plan.options.enableSeatView}
            show3D={plan.options.enable3D}
            onAction={confirmationAction}
            onConfirmOrigin={(origin) => { confirmOriginRef.current = origin; }}
            onBandChange={setCardBand}
            onSeatConfidence={onSeatConfidence as SeatLayerConfirmCardProps['onSeatConfidence']}
            maxHeight={cardRoom()}
          />)
          : null;
  const prompt = promptPart === null || besideSeat === undefined ? promptPart
    : <SeatLayerPickerBesideSeat at={besideSeat} focusPoints={scope.controller.focusPoints} seatId={cardSeat?.id}>{promptPart}</SeatLayerPickerBesideSeat>;
  const promptVisible = prompt !== null && !tableEnded;
  // A card, a general-admission prompt or a table prompt: any of them owns the
  // screen while it is up.
  const decisionUp = promptVisible || scope.presentation.prompt !== null;
  const promptKey = gaActive ? `ga:${gaClick?.areaId ?? ''}:${gaClick?.clickEpoch ?? ''}`
    : suiteCard !== undefined ? suiteCard.promptKey : tableActive ? `table:${pendingId ?? ''}:${candidateEpoch ?? ''}`
      : seatActive ? `seat:${pendingId ?? ''}:${candidateEpoch ?? ''}`
        : removeActive ? `remove:${removalSeat?.label ?? ''}` : null;
  const shouldRetirePending = scope.pendingSeat !== null && !gaActive && !panoramaUp && !promptVisible &&
    !tableEnded && scope.presentation.prompt === null;
  useSeatLayerPickerRetirePendingSeat(
    scope, shouldRetirePending, pendingId === undefined || candidateEpoch === undefined ? undefined : `${pendingId}:${candidateEpoch}`,
  );
  useLayoutEffect(() => { if (!cardUp) setCardBand(0); }, [cardUp]);
  // §3.8.4/§3.9 — the add choreography is one sentence, and this is its only
  // tense: press launches the chip and HOLDS the lift, the landing swells the
  // foot, the swell ending releases the map. Three surfaces read it; none of
  // them times itself off the press.
  const { advance: advanceAdd, landing: addLanding, stage: addStage } =
    useSeatLayerPickerConfirmAddChoreography(cardActive, scope.sessionId);
  // §4.10 — a decision surface that hands the screen back, accepted or
  // cancelled, returns focus to the map region. Falling to the top of the tree
  // would put a buyer back at the header after every seat. The page's own
  // buttons take it themselves, on the seat that was pressed.
  const focusOnMap = () => { if (!mapReadable) seatLayerPickerFocusOn(mapRegionRef.current); };
  const decisionWasUp = useRef(false);
  useEffect(() => {
    if (decisionWasUp.current && !decisionUp) focusOnMap();
    decisionWasUp.current = decisionUp;
  }, [decisionUp]);
  // §3.8.2 — one lift per session: the runtime pans the map out from under the
  // card where it can, and is given the card's band as a viewport inset where
  // it cannot. Never both.
  // The lift is held past the card's own life while the chip is still flying:
  // releasing it on the press slid the seat out from under the chip mid-air.
  const heldLiftSeatRef = useRef<string | null>(null);
  if (cardSeatId !== null) heldLiftSeatRef.current = cardSeatId;
  // The lift is the flat map's: the 3D venue has its own camera, and a lift
  // that was up when the buyer went into it is let go.
  const liftSeatId = venueMode ? null : suite?.seatId ?? (wide ? null : cardSeatId ?? (addStage.liftHeld ? heldLiftSeatRef.current : null));
  const liftInset = useSeatLayerPickerSeatLiftBinding({
    bottom: wide ? 0 : phoneBands.bottom,
    controller: scope.controller,
    mapHeight,
    onAnchorDy: reportAnchorDy,
    revision: snapshot?.revision ?? 0,
    seatId: liftSeatId,
    sessionId: scope.sessionId,
    sheet: wide && suite === null ? 0 : cardBand,
    top: wide ? 0 : phoneBands.top,
  });
  // Not before the snapshot, as for all that stands on the map. A host's own
  // controls stand where the host puts them.
  const corner = useSeatLayerPickerPhoneCorner(
    !wide && snapshot !== undefined && builders?.mapControls === undefined, plan.options.chrome,
  );
  const [bandTop, bandBottom] = [phoneBands.top, Math.max(phoneBands.bottom, liftInset)];
  const leaseBands = useMemo(
    () => ({ top: bandTop, bottom: bandBottom, ...(corner === undefined ? {} : { corner }) }),
    [bandBottom, bandTop, corner],
  );
  const phoneInsetsVisible = !wide && (leaseBands.top > 0 || leaseBands.bottom > 0 || corner !== undefined);
  const blocked = seatLayerPickerAdaptiveInteractionBlocked(
    scope.isReady,
    fatal ? scope.error : undefined,
    (!panoramaUp && suite === null && (promptVisible || !seatLayerSuiteStandsAside(scope))) || emptySnapshot,
  );
  useSeatLayerPickerAdaptiveInteraction(scope, blocked);
  useSeatLayerPickerMapInsets(scope, phoneInsetsVisible ? leaseBands : undefined);
  // §4.7 reveal-after-framing. A wide layout, or a phone with no chrome over
  // the map, has nothing to report and so is framed as soon as it is ready.
  const [framed, setFramed] = useState(false);
  useLayoutEffect(() => { setFramed(false); }, [scope.controller, scope.sessionId]);
  useLayoutEffect(() => {
    if (scope.isReady && !framed) setFramed(true);
  }, [framed, leaseBands, scope.isReady]);
  const rungRef = useRef<Readonly<{ controller: typeof scope.controller; sessionId: number; rung: string | undefined }>>({
    controller: scope.controller,
    sessionId: scope.sessionId,
    rung: scope.presentation.mapRung,
  });
  useLayoutEffect(() => {
    const previous = rungRef.current;
    const descended = previous.controller === scope.controller && previous.sessionId === scope.sessionId &&
      previous.rung === 'seats' && scope.presentation.mapRung === 'overview';
    if ((promptVisible || scope.presentation.prompt !== null || descended) && scope.presentation.sheet !== 'collapsed') {
      scope.setPresentation({ type: 'setSheet', sheet: 'collapsed' });
    }
    rungRef.current = { controller: scope.controller, sessionId: scope.sessionId, rung: scope.presentation.mapRung };
  }, [promptVisible, scope.controller, scope.presentation.mapRung, scope.presentation.prompt, scope.presentation.sheet, scope.sessionId, scope.setPresentation]);
  useLayoutEffect(() => {
    try { void Promise.resolve(onSnapshotChanged?.()).catch(() => undefined); } catch { /* Observation is isolated. */ }
  }, [onSnapshotChanged, scope.snapshot]);
  const onLayout = (event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    if (!Number.isFinite(width) || width < 0 || !Number.isFinite(height) || height < 0) return;
    setBounds((previous) => previous?.width === width && previous.height === height ? previous : Object.freeze({ width, height }));
  };
  // §4.10 — the page's own buttons over the seats, or else ONE node that says
  // where the controls that pick a seat are: a canvas has nothing to explore.
  const venueName = snapshot?.event?.venue ?? snapshot?.event?.name ?? plan.options.eventName ??
    scope.strings.translate('venueView');
  const chart = <View
    {...mapReadable ? {} : {
      accessible: true, accessibilityRole: 'image',
      accessibilityHint: scope.strings.translate('venueMapHint'),
      accessibilityLabel: scope.strings.translate('venueMap', { values: { venue: venueName } }),
    }}
    collapsable={false}
    nativeID={seatLayerPickerReadingOrderId('map')}
    pointerEvents={blocked ? 'none' : 'auto'}
    ref={mapRegionRef}
    style={styles.chartOwner}
    {...suiteCard?.touches}
    {...underDialog(decisionUp)}
    testID="seatlayer-chart-owner"
  >
    <View {...underDialog(!mapReadable)} style={styles.chartOwner}><SeatLayerSuiteAskingContext.Provider value={!scope.readOnly && seatLayerPickerAsksForSuites(plan.options, true)}>
      <SeatLayerVenueSketchContext.Provider value={seatLayerReadyMadeVenueSketch({ builders, options: plan.options, shortestSide, width: safeLayout.usableWidth ?? windowSize.width })}>
        {part(builders, scope, 'map', <SeatLayerPickerChart onReady={onReady} />)}
      </SeatLayerVenueSketchContext.Provider>
    </SeatLayerSuiteAskingContext.Provider></View>
  </View>;
  const holdCountdown = plan.options.chrome.header && plan.options.chrome.holdPill && plan.options.showHoldPill
    ? part(builders, scope, 'holdCountdown', <SeatLayerPickerHoldCountdown />)
    : null;
  const header = plan.options.chrome.header
    ? part(builders, scope, 'header', <SeatLayerPickerHeader
      compact={!wide}
      holdCountdown={holdCountdown}
      onClose={onClose}
      options={{
        eventName: plan.options.eventName,
        hideEventDetails: plan.options.hideEventDetails,
        showHoldPill: plan.options.chrome.holdPill && plan.options.showHoldPill,
      }}
      reserveInset={false}
      showEventDetails={!plan.options.hideEventDetails}
      showHoldPill={plan.options.chrome.holdPill && plan.options.showHoldPill}
    />)
    : null;
  const legend = legendVisible
    // A panel beside the map has the room to name every price.
    ? part(builders, scope, 'legend', wide ? <SeatLayerPickerWidePriceList /> : <SeatLayerPriceLegend
      compact
      edgeFadeColor={panoramaUp ? seatLayerPickerTokens.color.dark.mapBackground : undefined}
      reserveInset={false}
    />)
    : null;
  const floors = floorStripVisible
    ? part(builders, scope, 'floorStrip', <SeatLayerMeasuredFloorStrip compact={!wide} onWidth={setFloorWidth} reserveInset={false} />)
    : null;
  const floorSelector = floorSelectorVisible
    ? part(builders, scope, 'floorSelector', withSafeArea(SeatLayerPickerFloorSelector, safeLayout.insets))
    : null;
  const sections = wide && nativeChrome &&
    (plan.options.chrome.sectionNavigator || builders?.sectionNavigator !== undefined || screenReader)
    ? part(builders, scope, 'sectionNavigator', <SeatLayerPickerSectionNavigator onSectionFocused={onSectionFocused} />)
    : null;
  const accessibility = accessibilityVisible
    ? part(builders, scope, 'accessibilityFilters', withSafeArea(SeatLayerPickerAccessibilityFilters, safeLayout.insets, { compact: true }))
    : null;
  // Panorama owns the complete gesture surface and its web close button. The
  // Map / 3D switch occupies that same top-right slot, so leaving it mounted
  // hides the buyer's only exit behind native chrome.
  const controls = !panoramaUp && plan.options.chrome.mapControls &&
    (chromeEligibility.mapControls || accessibilityVisible)
    ? part(builders, scope, 'mapControls', <SeatLayerMapControls
      compact={!wide}
      topInset={wide ? undefined : floorBottom}
      enable3D={plan.options.enable3D && plan.options.chrome.map3D}
      showAccessibilityControl
      showOverviewControl={plan.options.chrome.overview}
      showZoomControls={plan.options.chrome.zoom}
      showStepOutControl={plan.options.chrome.zoom}
      showZoomToFitControl={plan.options.chrome.fit}
      zoomInLabel={scope.strings.translate('zoomIn')}
      zoomOutLabel={scope.strings.translate('zoomOut')}
      // §3.5, 0.9.1: the accessibility disc HEADS the column. It used to be
      // anchored bottom-left on its own, which put two ways to reach the same
      // filter on the same map once the column grew one.
      accessibilityControl={accessibility}
      // Map | 3D is drawn in the top rail by this same component on both
      // compositions, and it is not a member of the disc column, so there is
      // nothing to withhold on a phone.
      includeViewModeControl
      cardAsking={cardUp}
      onViewModeLayout={setViewModeWidth}
      bottomInset={dockVisible ? drawnDockHeight : 0}
      reserveInset={false}
    />)
    : null;
  // §3.12 — one toast at a time.
  const toasts = useSeatLayerPickerToastQueue();
  useSeatLayerPickerHoldLapseMessages(scope, toasts.show);
  useSeatLayerPickerConnectionMessages(scope, toasts.show);
  useSeatLayerPickerPageMessages(scope, toasts.show);
  // An app's own is asked for only while there is a message.
  const toastLayer = part(toasts.queue.current === null ? undefined : builders, scope, 'toast', <SeatLayerPickerToastLayer
    lift={wide ? undefined : bottomInset + seatLayerPickerTokens.size.toastCardLift}
    onFocusReturn={focusOnMap}
    queue={toasts.queue}
  />);
  const loading = !fatal && (!scope.isReady || !framed);
  const status = fatal
    ? part(builders, scope, 'error', <SeatLayerPickerErrorView />)
    : loading
      ? part(builders, scope, 'loading', <SeatLayerPickerLoadingView framed={framed} />)
      : emptySnapshot && !phoneSoldOut
        ? part(builders, scope, 'empty', <SeatLayerPickerEmptyView />)
        : null;
  // §3.13.13 — the hand-off notice is its own inline statement, never the
  // command error: a hold the host owns is a state, not a failure.
  const actionError = ticketPanelVisible
    ? part(builders, scope, 'actionError', <>
      <SeatLayerHoldOwnershipNotice />
      <SeatLayerPickerActionError />
    </>)
    : null;
  const dock = dockVisible
    ? part(builders, scope, 'dockBar', <SeatLayerDockBar onSectionChanged={onSectionFocused} reserveBottomInset={false} />)
    : null;
  const holdLapse = plan.options.announceHoldLapse && ticketPanelVisible
    ? part(builders, scope, 'holdLapse', <SeatLayerHoldLapseNotice />)
    : null;
  const cartList = ticketPanelVisible
    ? part(builders, scope, 'cartList', <SeatLayerCartList
      onSeatRemoved={onSeatRemoved === undefined ? undefined : (line) =>
        invokeSeatLayerPickerCallback(onSeatRemoved, line.label, scope.reportError)}
    />)
    : null;
  const bestAvailable = plan.options.enableBestAvailable
    ? part(builders, scope, 'bestAvailable', withSafeArea(SeatLayerBestSeatsForm, safeLayout.insets))
    : null;
  const checkout = ticketPanelVisible
    ? part(builders, scope, 'checkoutBar', <SeatLayerBookButton onCheckout={onCheckout} />)
    : null;
  const cartSheet = !wide && ticketPanelVisible
    ? part(builders, scope, 'cartSheet', withSafeArea(SeatLayerCartSheet, safeLayout.insets, {
      expanded: scope.presentation.sheet === 'expanded',
      onExpandedChanged: (expanded: boolean) => scope.setPresentation({ type: 'setSheet', sheet: expanded ? 'expanded' : 'collapsed' }),
      onCheckout, reserveBottomInset: true, cartList, bestSeats: bestAvailable,
      checkoutBar: checkout, actionError, holdLapse,
      salesClosed: <SeatLayerPickerSalesClosedStatement />,
    }))
    : null;

  // §4.10 — the ONE reading order, declared here and nowhere else. Sibling
  // surfaces are all ordered or none are, so every surface that is mounted
  // appears: a group with some ordered members falls back to geometry for the
  // rest, which is how the map came to be read before the prices.
  const readingOrder = seatLayerPickerAccessibilityOrder([
    { rung: 'header', mounted: header !== null },
    { rung: 'rail', mounted: !wide && legend !== null },
    { rung: 'map', mounted: true },
    { rung: 'mapChrome', mounted: true },
    { rung: 'mapChrome', mounted: venueVisible, suffix: 'venue3d' },
    { rung: 'mapChrome', mounted: plan.options.chrome.seatViewChrome && chromeEligibility.panorama, suffix: 'seat-view' },
    { rung: 'dock', mounted: dock !== null },
    { rung: 'prompt', mounted: status === null && !panoramaUp },
    { rung: 'notice', mounted: !wide, suffix: 'sold-out' },
    { rung: 'notice', mounted: toastLayer !== null, suffix: 'toast' },
    { rung: 'notice', mounted: status !== null, suffix: 'status' },
    { rung: 'notice', mounted: !wide, suffix: 'foot' },
    { rung: 'notice', mounted: true, suffix: 'states' },
    { rung: 'sheet', mounted: !wide && cartSheet !== null },
    { rung: 'sheet', mounted: wide, suffix: 'wide' },
  ]);

  return (
    <SeatLayerCartLandingProvider landing={addLanding}>
    <View
      ref={rootRef}
      onLayout={onLayout}
      style={[styles.root, sanitizeSeatLayerPickerStyle(style)]}
      testID={`seatlayer-adaptive-${plan.layout}`}
      {...readingOrder}
    >
      <SeatLayerPickerStillSize controller={scope.controller}>
      {presentationActive && plan.options.chrome.systemBars ? <SeatLayerPickerSystemStatusBar /> : null}
      {presentationActive && plan.options.haptics && hapticAdapter ? <SeatLayerPickerHaptics adapter={hapticAdapter} /> : null}
      {presentationActive ? <SeatLayerPickerScopeBackHandler /> : null}
      <View style={[styles.safeAreaContent, {
        backgroundColor: scope.resolvedTheme.colors.surface,
        paddingBottom: wide ? safeLayout.insets.bottom : 0,
        ...seatLayerPickerScreenSides(safeLayout.insets),
        paddingTop: safeLayout.insets.top,
      }]} testID="seatlayer-adaptive-safe-content">
        {header === null ? null : <SeatLayerPickerStatusBarGround height={safeLayout.insets.top} styles={scope.styles} theme={scope.resolvedTheme} />}
        {ordered('header', header, { hidden: decisionUp })}
        {wide || legend === null ? null : <View style={[styles.legendBand, {
          backgroundColor: scope.resolvedTheme.colors.surface,
          borderBottomColor: scope.resolvedTheme.colors.divider,
          height: seatLayerPickerScaledExtent(seatLayerPickerTokens.size.topRailHeight, seatLayerPickerTypeScaleClamp('rail')),
        }]} nativeID={seatLayerPickerReadingOrderId('rail')} testID="seatlayer-price-band" {...underDialog(decisionUp)}>{legend}</View>}
        <View style={wide ? styles.wide : styles.phone}>
        {/* On a short screen the open list gives way before the map loses its
            line of controls. */}
        <View onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          if (!Number.isFinite(next) || next < 0) return;
          setMapHeight((current) => Math.abs(current - next) < .5 ? current : next);
        }} style={[styles.map, !wide && cartSheet !== null ? { minHeight: seatLayerPickerMapTopLine } : null]}>
          {chart}
          {wide ? null : <View collapsable={false} nativeID={seatLayerPickerReadingOrderId('mapChrome')} pointerEvents="box-none" style={styles.phoneOverlays} {...underDialog(decisionUp)}>
            <View pointerEvents="box-none" style={styles.controlsOverlay}>{controls}</View>
            {venueMode ? null : <View pointerEvents="box-none" style={[styles.floorRail, floorRail]}>{floors}</View>}
            {testBadgeVisible ? <View onLayout={measureBadge} pointerEvents="box-none" style={[styles.testRail, { top: badgeTop }]}><SeatLayerPickerTestModeIndicator compact /></View> : null}
            {venueMode || panoramaUp ? null : <SeatLayerPickerConnectionStatus place={connection} />}
            {/* The accessibility disc has moved into the control column, so
                the corner opposite is the level button's alone. */}
            {floorSelector === null ? null : <SeatLayerPickerControlsWhileAsking asking={cardUp} style={[styles.floorSelectorRail, { bottom: bottomInset + seatLayerPickerLevelButtonFoot + (venueMode && !sceneControls ? seatLayerPickerSceneRowRise : 0) }]}>{floorSelector}</SeatLayerPickerControlsWhileAsking>}
          </View>}
          {/* Over the controls as well: they rest with the map while a card asks. */}
          {wide ? null : <SpotlightGlass anchorDy={anchorDy} focusPoints={scope.controller.focusPoints} screenPoint={cardSeat?.screenPoint} seatId={cardSeat?.id} visible={cardActive && !venueMode} />}
          {/* §4.10 — the dock is its own rung, so it is never read between two
              halves of the map's chrome. It is absolutely positioned either
              way, so lifting it out of the overlay stack paints identically. */}
          {dock === null ? null : <View collapsable={false} nativeID={seatLayerPickerReadingOrderId('dock')} pointerEvents="box-none" style={styles.dockRail} {...suiteCard?.touches} {...underDialog(decisionUp)}>{dock}</View>}
          {wide ? <View collapsable={false} nativeID={seatLayerPickerReadingOrderId('mapChrome')} pointerEvents="box-none" style={styles.wideMapOverlays} {...underDialog(decisionUp)}>
            {testBadgeVisible ? <View onLayout={measureBadge} pointerEvents="box-none" style={[styles.wideTestRail, { top: badgeCleared ? 62 : 12 }]}><SeatLayerPickerTestModeIndicator compact={false} /></View> : null}
            {venueMode || panoramaUp ? null : <SeatLayerPickerConnectionStatus place={seatLayerPickerWideConnectionPlace(badgeCleared ? 62 : 12, testBadgeVisible ? testBadgeWidth : 0, 0)} />}
            <View pointerEvents="box-none" style={[styles.wideControlsRail, !venueMode || sceneControls ? null : I18nManager.isRTL ? styles.wideControlsOverPlan : styles.wideControlsOverDeck]}>{controls}</View>
            <SeatLayerPickerControlsWhileAsking asking={cardUp} style={styles.wideFloorSelectorRail}>{floorSelector}</SeatLayerPickerControlsWhileAsking>
          </View> : null}
          {ordered('mapChrome', venueVisible ? <SeatLayerVenue3DBackSizeContext.Provider value={setBack}>{part(builders, scope, 'venue3D', <SeatLayerVenue3DChrome cardAsking={cardUp} showSceneControls={!sceneControls} bottomInset={wide ? 10 : seatLayerPickerMapControlsEdgeInset + bottomInset} reserveInset={!wide} topInset={wide ? 10 : backTop} />)}</SeatLayerVenue3DBackSizeContext.Provider> : null, { hidden: decisionUp, overlay: true, suffix: 'venue3d' })}
          {ordered('mapChrome', plan.options.chrome.seatViewChrome && chromeEligibility.panorama ? part(builders, scope, 'seatViewChrome', <SeatLayerSeatPanoramaChrome bottomInset={wide ? 12 : seatLayerPickerMapControlsEdgeInset + bottomInset} reserveInset={!wide} topInset={wide ? 12 : immersiveTopInset} />) : null, { overlay: true, suffix: 'seat-view' })}
          {ordered('prompt', status === null && !panoramaUp ? <SeatLayerPickerPromptTransition
            anchor={cardAtFoot ? 'foot' : 'centre'}
            // The card rests over the DOCK's band, not over the whole bottom
            // band the runtime is told about. The floating discs and the
            // accessibility key are drawn ON the map and the card is allowed
            // to pass in front of them; measuring the card's home against them
            // instead pushed it 56 points up the map, half a card away from
            // where the reference puts it.
            bottomInset={bottomInset}
            mapStaysLive={suite !== null}
            onOutsidePress={onOutsidePress}
            prompt={prompt}
            promptKey={promptKey}
            restInset={venueMode ? seatLayerPickerTokens.size.confirmCardImmersiveRestInset : undefined}
            // Nothing is washed over the 3D venue: the scene is what the buyer
            // is choosing from.
            scrimColor={venueMode || suite !== null || (!wide && cardActive) || besideSeat !== undefined
              ? 'transparent'
              : seatLayerPickerColorAlpha(scope.resolvedTheme.colors.surface, .64)}
            sessionId={`${scope.sessionId}:${snapshot?.sessionId ?? ''}`}
          /> : null, { overlay: true })}
          {wide ? null : ordered('notice', <SeatLayerPickerSoldOutOverlay />, { overlay: true, suffix: 'sold-out' })}
          {ordered('notice', toastLayer, { overlay: true, suffix: 'toast' })}
          {status === null ? null : <SeatLayerPickerStatusCover
            color={seatLayerPickerColorAlpha(scope.resolvedTheme.colors.background, fatal ? .98 : .94)}
            controller={scope.controller}
            loading={loading}
            nativeID={seatLayerPickerReadingOrderId('notice', 'status')}
          >{status}</SeatLayerPickerStatusCover>}
        </View>
        {wide ? <SeatLayerPickerWidePanel
          actionError={actionError} bestAvailable={bestAvailable} cartList={cartList} checkout={checkout}
          floors={floors} holdLapse={holdLapse} legend={legend} loading={snapshot === undefined && !fatal} sections={sections}
          tickets={ticketPanelVisible} width={plan.sideRailWidth}
        /> : <>{ordered('sheet', cartSheet, { shrinks: true })}<View collapsable={false} nativeID={seatLayerPickerReadingOrderId('notice', 'foot')} pointerEvents="box-none" style={[styles.phoneFooter, { paddingBottom: cartSheet === null ? safeLayout.insets.bottom : 0 }]} testID="seatlayer-phone-footer">{cartSheet === null ? <>{holdLapse}{actionError}</> : null}</View></>}
        </View>
      </View>
      <View collapsable={false} nativeID={seatLayerPickerReadingOrderId('notice', 'states')} pointerEvents="box-none" style={styles.phoneOverlays}>
        <SeatLayerPickerAdaptiveStates
          builders={builders} hostOwnsAccessRecovery={hostOwnsAccessRecovery} onClose={onClose}
          showBookedOverlay={plan.options.showBookedOverlay} showSoldOut={wide}
        />
      </View>
      {selectionFlight === undefined ? null : <SeatLayerSelectionFlight
        key={selectionFlight.id}
        moment={selectionFlight}
        onComplete={(id) => {
          setSelectionFlight((current) => current?.id === id ? undefined : current);
          advanceAdd({ kind: 'landed' });
        }}
      />}
      </SeatLayerPickerStillSize>
    </View>
    </SeatLayerCartLandingProvider>
  );
}
