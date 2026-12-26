import React, { useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  canRenderSeatLayerPickerAccessibilityFilters,
  SeatLayerPickerAccessibilityFilters,
} from './accessibility';
import { useSeatLayerPickerInsetLease } from './insetLeaseLifecycle';
import { focusedPickerSection, usePickerSingleFlight } from './pickerNavigation';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerViewCapability, supportsSeatLayerPickerSurface } from './surfaces';
import { seatLayerPickerViewOf, seatLayerPickerViewsBesideTheMap, type SeatLayerPickerView } from './buyerViews';
import { SeatLayerPickerAccessibleStepper } from './SeatLayerPickerAccessibleStepper';
import { SeatLayerPickerBlockedRegion } from './blockedRegionsContext';
import { useSeatLayerPickerMapPlate } from './mapPlate';
import {
  SeatLayerPickerBackIcon,
  SeatLayerPickerFocusCornersIcon,
  SeatLayerPickerMinusIcon,
  SeatLayerPickerPlusIcon,
} from './mapControlIcons';
import {
  seatLayerPickerViewModeTrackInset,
  SeatLayerPickerViewModeControlView,
} from './mapViewModeControl';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerScenePlaces } from './venuePlaces';

export {
  SeatLayerPickerBackIcon,
  SeatLayerPickerFocusCornersIcon,
  SeatLayerPickerMinusIcon,
  SeatLayerPickerPlusIcon,
} from './mapControlIcons';
export {
  seatLayerPickerViewModeTrackInset,
  SeatLayerPickerViewModeControlView,
} from './mapViewModeControl';

export interface SeatLayerMapControlsProps {
  readonly compact?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: Pick<
    SeatLayerPickerStyles,
    | 'mapControlsContainer'
    | 'mapControlButton'
    | 'mapControlLabel'
    | 'accessibilityControlsContainer'
    | 'accessibilityControlButton'
    | 'accessibilityControlLabel'
  >;
  readonly edgeInset?: number;
  readonly bottomInset?: number;
  /** How far down something else stands at the top of a phone's map; the column stays under it. */
  readonly topInset?: number;
  readonly enable3D?: boolean;
  readonly showZoomControls?: boolean;
  /** On compact layouts, replace Fit with one level of map return while zoomed in. */
  readonly showStepOutControl?: boolean;
  readonly showZoomToFitControl?: boolean;
  readonly showOverviewControl?: boolean;
  readonly showAccessibilityControl?: boolean;
  readonly includeViewModeControl?: boolean;
  /**
   * The column steps out of the way while a card asks about a seat: none of its
   * buttons may be pressed then. The card's owner reports that it asks.
   */
  readonly cardAsking?: boolean;
  /**
   * The control drawn at the HEAD of the map's control column. Undefined draws
   * the picker's own accessibility disc, so a host that replaces the filter
   * control still has it placed here rather than rebuilding the column. Null
   * draws none.
   */
  readonly accessibilityControl?: ReactNode;
  /** Hosts may supply localized zoom labels when generated copy is unavailable. */
  readonly zoomInLabel?: string;
  readonly zoomOutLabel?: string;
  readonly reserveInset?: boolean;
  /** Measures the rendered Map/3D control so a sibling rail can reserve its localized width. */
  readonly onViewModeLayout?: (width: number) => void;
}

/** §3.5 anchor regions: `size.mapAnchorGap` between members of one region. */
const controlGap = seatLayerPickerTokens.size.mapAnchorGap;
/** The zoom column is a column, not an anchor region; it carries its own gap. */
const zoomColumnGap = seatLayerPickerTokens.size.zoomColumnGap;
/** §3.5: every floating control is inset `size.mapAnchorInset` from the map's edges. */
export const seatLayerPickerMapControlsEdgeInset = seatLayerPickerTokens.size.mapAnchorInset;
/**
 * The top-corner band. The map's own corners are inset by `mapAnchorInset`, but
 * the band along its top edge — the Map/3D control and the test chip — sits
 * higher: they share a line with the price rail above them rather than floating
 * in the map's corner, and the corner inset put them a rung too low.
 */
export const seatLayerPickerMapControlsRailTop = 8;
/**
 * The air a corner disc carries around itself so its press target clears the
 * touch floor. The anchor takes it back: the region's inset is measured to the
 * DISC, and counting the reach as well set the disc a bed in from its corner.
 */
export const seatLayerPickerMapControlsDiscBed =
  (seatLayerPickerTokens.size.minimumHitTarget -
    seatLayerPickerTokens.size.mapControlSize) / 2;

type BottomControlPlan = Readonly<{ height: number }>;

/**
 * The bottom-right column's own height: one target per member, the token gap
 * between them. Every member is laid out at the touch target rather than at
 * the disc, so the reach is the same for the head of the column and its foot.
 */
export function planSeatLayerMapBottomControls(
  members: number,
  target: number,
): BottomControlPlan {
  const count = Number.isFinite(members) ? Math.max(0, Math.trunc(members)) : 0;
  if (count === 0) return Object.freeze({ height: 0 });
  return Object.freeze({ height: count * target + (count - 1) * zoomColumnGap });
}

/**
 * How many discs one column of them has room for: those over the first stand in
 * a second column beside it, so none is drawn over the Map/3D control. A map too
 * short for one disc has none.
 */
export function seatLayerMapDiscsPerColumn(input: Readonly<{
  /** Not known before the first layout. */
  mapHeight: number | undefined;
  bottom: number;
  viewControl: boolean;
  topInset?: number;
  discSize: number;
}>): number {
  if (input.mapHeight === undefined) return Number.POSITIVE_INFINITY;
  const ceiling = Math.max(
    input.viewControl
      ? seatLayerPickerMapControlsRailTop + seatLayerPickerTokens.size.viewModeControlHeight + controlGap
      : seatLayerPickerMapControlsEdgeInset,
    input.topInset === undefined ? 0 : input.topInset + controlGap,
  );
  const room = input.mapHeight - input.bottom - ceiling;
  return Math.max(0, Math.floor((room + zoomColumnGap) / (input.discSize + zoomColumnGap)));
}

type MapCameraReading = Readonly<{
  focusedSectionId?: string;
  rung?: string;
  atVenueFit?: boolean;
  canZoomIn?: boolean;
  canZoomOut: boolean;
}>;

/**
 * §3.5 "the reading behind both back-out discs is one reading". A framed
 * section always has a rung left — leaving it is a step even at the fit pose,
 * card and dim included. Otherwise `map.atVenueFit` decides: the fit pose is
 * the one camera with nothing left to offer. Where the runtime does not report
 * it the field is ABSENT, never `false`, and `map.canZoomOut` is the older,
 * coarser fallback (§4.9) — an absent reading is never read as a pose.
 */
export function seatLayerPickerMapCanStepBack(map: MapCameraReading): boolean {
  if (map.focusedSectionId !== undefined) return true;
  if (map.atVenueFit !== undefined) return !map.atVenueFit;
  return map.canZoomOut;
}

/**
 * §3.5 `\u2212`, which exists on the WIDE composition and in a host's own
 * composition only. Live once the buyer is in among the seats and the ladder
 * still has a rung: at a section's own frame the only step back is the whole
 * venue, and that is a different control. Two discs for
 * one move read as a puzzle.
 */
export function seatLayerPickerMapCanStepOut(map: MapCameraReading): boolean {
  return map.rung === 'seats' && seatLayerPickerMapCanStepBack(map);
}

/**
 * §3.5: `+` keeps its place and dims once the buyer is among the seats or at
 * the zoom ceiling. `canZoomIn` is present-only, so only an explicit `false`
 * dims it; an absent reading means the engine cannot say, which is not a
 * ceiling.
 */
export function seatLayerPickerMapZoomInRetired(map: MapCameraReading): boolean {
  return map.rung === 'seats' || map.canZoomIn === false;
}

function inset(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, value)
    : fallback;
}

/** Scoped map controls. Its view layer takes already-gated availability and callbacks. */
export function SeatLayerMapControls(props: SeatLayerMapControlsProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const snapshot = scope.snapshot;
  const styles = useMemo(
    () => resolveSeatLayerPickerStyles(scope.styles, props.slots),
    [props.slots, scope.styles],
  );
  const requestedAction = useRef<Readonly<{
    kind: 'overview' | 'wholeVenue' | 'zoomIn' | 'zoomOut' | 'fit' | SeatLayerPickerView;
    sessionId: number;
  }> | undefined>(undefined);
  const [actionBusy, runAction] = usePickerSingleFlight(
    scope.sessionId, scope.reportError, async () => {
      const request = requestedAction.current;
      const action = request?.kind;
      const controller = scope.controller;
      const sessionId = scope.sessionId;
      const latest = controller.getSnapshot();
      const currentView = seatLayerPickerViewOf(latest);
      if (!action || request?.sessionId !== sessionId || latest === undefined || controller !== scope.controller ||
        currentView === undefined) return undefined;
      // The same buttons stand over the 3D view, where the camera has no rungs.
      const inScene = seatLayerPickerScenePlaces(latest) !== undefined;
      const execute = async (command: string, capabilities: readonly string[], run: () => Promise<unknown>) => {
        if (!supportsSeatLayerPickerSurface(controller, ['native-chrome-contract-v1', ...capabilities], [command])) {
          return;
        }
        await run();
        if (controller !== scope.controller || sessionId !== scope.sessionId) return;
      };
      if (action === 'overview') {
        if (currentView !== 'map' || focusedPickerSection(latest) === undefined) return undefined;
        await execute('picker.overview', [], () => controller.overview());
      } else if (action === 'wholeVenue') {
        // ALWAYS LIVE, and always `picker.overview` rather than
        // `picker.zoomToFit`: it has to land on exactly the camera the ladder's
        // last rung lands on — a framed section released, its card closed, its
        // dim cleared — so the two can never disagree about where the whole
        // venue is. The camera facts in a snapshot are only as fresh as the
        // last state change and a pinch changes none, so gating this disc on
        // one strands a buyer on a stale reading; at the venue already the
        // press is a harmless no-op.
        if (currentView !== 'map' && !inScene) return undefined;
        await execute('picker.overview', [], () => controller.overview());
      } else if (action === 'fit') {
        if (currentView !== 'map') return undefined;
        await execute('picker.zoomToFit', ['zoom'], () => controller.zoomToFit());
      } else if (action === 'zoomIn') {
        // Absent is not "no": only an explicit `false` is the zoom ceiling.
        if (!inScene && (currentView !== 'map' || latest.map.canZoomIn === false)) return undefined;
        await execute('picker.zoomIn', ['zoom'], () => controller.zoomIn());
      } else if (action === 'zoomOut') {
        if (!inScene && (currentView !== 'map' || !seatLayerPickerMapCanStepOut(latest.map))) return undefined;
        await execute('picker.zoomOut', ['zoom'], () => controller.zoomOut());
      } else {
        if (action === 'venue3d' && !latest.capabilities.includes('venue3d') || currentView === action) return undefined;
        await execute(
          'picker.setBuyerView', [seatLayerPickerViewCapability(action, controller.supportsVenue3D)],
          () => controller.setBuyerView(action),
        );
      }
      return undefined;
    },
  );
  const compact = props.compact ?? true;
  const edgeInset = inset(props.edgeInset, seatLayerPickerMapControlsEdgeInset);
  const bottomInset = inset(props.bottomInset, 0);
  const target = scope.resolvedTheme.layout.minimumHitTarget;
  const supports = (command: string, capabilities: readonly string[] = []) =>
    supportsSeatLayerPickerSurface(
      scope.controller,
      ['native-chrome-contract-v1', ...capabilities],
      [command],
    );
  const buyerView = seatLayerPickerViewOf(snapshot);
  const inScene = seatLayerPickerScenePlaces(snapshot) !== undefined;
  const columnShown = buyerView === 'map' || inScene;
  const views = seatLayerPickerViewsBesideTheMap(scope.controller, snapshot, props.enable3D !== false);
  const viewAvailable = props.includeViewModeControl !== false && (views.venue3D || views.list);
  const zoomInLabel = typeof props.zoomInLabel === 'string' && props.zoomInLabel.trim()
    ? props.zoomInLabel.trim() : scope.strings.translate('zoomIn');
  const zoomOutLabel = typeof props.zoomOutLabel === 'string' && props.zoomOutLabel.trim()
    ? props.zoomOutLabel.trim() : scope.strings.translate('zoomOut');
  // The wide rail keeps `+` and `-`; the phone's column carries `+` alone,
  // because pinch already steps the camera out and the disc below goes home.
  const zoomPairAvailable = snapshot !== undefined && columnShown && !compact &&
    props.showZoomControls === true &&
    supports('picker.zoomIn', ['zoom']) && supports('picker.zoomOut', ['zoom']);
  // §3.5 phone column. `+` steps in and the framed dot puts the whole venue on
  // screen from any depth; there is no `-` between them: a
  // `-` that only sometimes had a step to take read as a control that
  // sometimes worked.
  const zoomInSlotAvailable = snapshot !== undefined && columnShown && compact &&
    props.showStepOutControl !== false && supports('picker.zoomIn', ['zoom']);
  // It dims in its place: a disc that left would move, or leave a gap under,
  // the accessibility disc that heads the column.
  const zoomInRetired = snapshot !== undefined && !inScene &&
    seatLayerPickerMapZoomInRetired(snapshot.map);
  // The phone's whole-venue disc. The wide layout draws NO fit control of its
  // own any more (2026-09-06): two ways to frame the same flat venue on one
  // composition is one too many, and the one that went is the one a pinch
  // already does. `SeatLayerPickerZoomToFitButton` stays public for a host.
  // Over the 3D view it heads the wide column, where the way back stands on the map.
  const wholeVenueAvailable = snapshot !== undefined && columnShown && (compact || inScene) &&
    props.showZoomToFitControl !== false && supports('picker.overview');
  const fitAvailable = false;
  const showOverview = props.showOverviewControl ?? !compact;
  const overviewAvailable = snapshot !== undefined && buyerView === 'map' &&
    showOverview && focusedPickerSection(snapshot) !== undefined &&
    supports('picker.overview');
  // The list has no camera: of the column, only the disc that filters seats stays over it.
  const accessAvailable = (columnShown || buyerView === 'list') &&
    props.showAccessibilityControl !== false &&
    (props.accessibilityControl === undefined
      ? canRenderSeatLayerPickerAccessibilityFilters(scope.controller, snapshot)
      : props.accessibilityControl !== null);
  const ownsVisibleControl = viewAvailable || wholeVenueAvailable || zoomInSlotAvailable ||
    zoomPairAvailable || overviewAvailable || accessAvailable;
  const bottomPlan = planSeatLayerMapBottomControls(
    (accessAvailable ? 1 : 0) + (zoomInSlotAvailable ? 1 : 0) + (wholeVenueAvailable ? 1 : 0),
    target,
  );
  const insetLease = useMemo(
    () => props.reserveInset ? scope.claimViewportInsetBand('mapControls') : undefined,
    [props.reserveInset, scope.claimViewportInsetBand, scope.sessionId],
  );
  useSeatLayerPickerInsetLease(
    insetLease,
    compact && ownsVisibleControl && bottomPlan.height > 0
      ? { bottom: bottomInset + edgeInset + bottomPlan.height }
      : undefined,
  );
  if (snapshot === undefined || buyerView === undefined || !ownsVisibleControl) return null;
  const disabled = scope.isBusy || actionBusy;
  // THE SAME DISC ON BOTH COMPOSITIONS (§3.5): it floats on the map either
  // way, so the wide side does not get a labelled button of its own. `compact`
  // is the disc form here, not the layout.
  const accessibilityControl = !accessAvailable
    ? null
    : props.accessibilityControl ?? <SeatLayerPickerAccessibilityFilters
        compact
        modalBottomInset={bottomInset + edgeInset}
        modalHorizontalInset={edgeInset}
        modalTopInset={edgeInset}
        slots={props.slots}
      />;
  return (
    <SeatLayerMapControlsView
      {...props}
      slots={styles}
      accessibilityControl={accessibilityControl}
      bottomInset={bottomInset}
      topInset={props.topInset}
      canFit={fitAvailable}
      canOverview={overviewAvailable}
      canZoomIn={zoomPairAvailable && (inScene || snapshot.map.canZoomIn !== false)}
      canZoomOut={zoomPairAvailable && (inScene || seatLayerPickerMapCanStepOut(snapshot.map))}
      compact={compact}
      disabled={disabled}
      edgeInset={edgeInset}
      onFit={() => { requestedAction.current = Object.freeze({ kind: 'fit', sessionId: scope.sessionId }); runAction(); }}
      onOverview={() => { requestedAction.current = Object.freeze({ kind: 'overview', sessionId: scope.sessionId }); runAction(); }}
      onView={(view) => {
        requestedAction.current = Object.freeze({ kind: view, sessionId: scope.sessionId });
        runAction();
      }}
      onZoomIn={() => { requestedAction.current = Object.freeze({ kind: 'zoomIn', sessionId: scope.sessionId }); runAction(); }}
      onZoomOut={() => { requestedAction.current = Object.freeze({ kind: 'zoomOut', sessionId: scope.sessionId }); runAction(); }}
      onWholeVenue={() => {
        requestedAction.current = Object.freeze({ kind: 'wholeVenue', sessionId: scope.sessionId });
        runAction();
      }}
      zoomInLabel={zoomInLabel}
      zoomOutLabel={zoomOutLabel}
      buyerView={buyerView}
      columnShown={columnShown}
      strings={scope.strings}
      theme={scope.resolvedTheme}
      target={target}
      viewBusy={actionBusy}
      views={viewAvailable ? views : undefined}
      onViewModeLayout={props.onViewModeLayout}
      zoomPairAvailable={zoomPairAvailable}
      zoomInSlotAvailable={zoomInSlotAvailable}
      zoomInRetired={zoomInRetired}
      wholeVenueAvailable={wholeVenueAvailable}
      accessibleStepper={accessAvailable ? <SeatLayerPickerAccessibleStepper /> : null}
    />
  );
}

/**
 * §3.5 — the map's floating controls, in their anchor regions.
 *
 * ONE COLUMN, BOTTOM-RIGHT, ON BOTH COMPOSITIONS. The
 * accessibility disc HEADS it and the zoom discs follow: who can sit where is
 * an earlier question than how close the camera is, and the disc used to stand
 * alone in the corner the floor rail already owns, which read as something the
 * layout had forgotten.
 */
function SeatLayerMapControlsView({
  compact,
  style,
  slots,
  target,
  edgeInset,
  bottomInset = 0,
  topInset,
  zoomInLabel,
  zoomOutLabel,
  buyerView,
  columnShown,
  disabled,
  canZoomIn,
  canZoomOut,
  canFit,
  canOverview,
  zoomPairAvailable,
  zoomInSlotAvailable,
  zoomInRetired,
  wholeVenueAvailable,
  views,
  viewBusy,
  cardAsking = false,
  theme,
  strings,
  onOverview,
  onZoomIn,
  onZoomOut,
  onWholeVenue,
  onFit,
  onView,
  onViewModeLayout,
  accessibilityControl,
  accessibleStepper,
}: SeatLayerMapControlsProps & {
  readonly edgeInset: number;
  readonly target: number;
  readonly buyerView: SeatLayerPickerView | undefined;
  /** On the map, and over a 3D view that names its places. */
  readonly columnShown: boolean;
  readonly disabled: boolean;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  readonly canFit: boolean;
  readonly canOverview: boolean;
  readonly zoomPairAvailable: boolean;
  readonly zoomInSlotAvailable: boolean;
  readonly zoomInRetired: boolean;
  readonly wholeVenueAvailable: boolean;
  /** What the buyer can look at beside the map; absent where there is no switch. */
  readonly views: Readonly<{ venue3D: boolean; list: boolean }> | undefined;
  readonly onViewModeLayout?: (width: number) => void;
  readonly viewBusy: boolean;
  readonly theme: ReturnType<typeof useSeatLayerPickerScope>['resolvedTheme'];
  readonly strings: ReturnType<typeof useSeatLayerPickerScope>['strings'];
  readonly onOverview: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onWholeVenue: () => void;
  readonly onFit: () => void;
  readonly onView: (view: SeatLayerPickerView) => void;
  readonly accessibilityControl: ReactNode;
  readonly accessibleStepper?: ReactNode;
}): React.ReactElement {
  const bottom = edgeInset + bottomInset;
  const [mapHeight, setMapHeight] = useState<number | undefined>(undefined);
  const discBed = seatLayerPickerMapControlsDiscBed;
  const onMap = buyerView === 'map';
  const usableZoomInLabel = typeof zoomInLabel === 'string' ? zoomInLabel.trim() : '';
  const usableZoomOutLabel = typeof zoomOutLabel === 'string' ? zoomOutLabel.trim() : '';
  const control = (label: string, enabled: boolean, onPress: () => void, icon: ReactNode) => (
    <SeatLayerMapControlButtonView
      busy={disabled}
      enabled={enabled}
      label={label}
      slots={slots}
      theme={theme}
      target={target}
      onPress={onPress}
    >
      {icon}
    </SeatLayerMapControlButtonView>
  );
  const overview = control(
    strings.translate('backToVenue'),
    canOverview,
    onOverview,
    <SeatLayerPickerBackIcon color={theme.colors.text} />,
  );
  const zoomIn = !usableZoomInLabel ? null : control(
    usableZoomInLabel,
    canZoomIn,
    onZoomIn,
    <SeatLayerPickerPlusIcon color={theme.colors.text} />,
  );
  const zoomOut = !usableZoomOutLabel ? null : control(
    usableZoomOutLabel,
    canZoomOut,
    onZoomOut,
    <SeatLayerPickerMinusIcon color={theme.colors.text} />,
  );
  const phoneZoomIn = !usableZoomInLabel ? null : control(
    usableZoomInLabel,
    !zoomInRetired,
    onZoomIn,
    <SeatLayerPickerPlusIcon color={theme.colors.text} />,
  );
  // The last rung of the ladder on its own, from any depth. ALWAYS live.
  const wholeVenue = control(
    strings.translate('fitWholeVenue'),
    true,
    onWholeVenue,
    <SeatLayerPickerFocusCornersIcon color={theme.colors.text} />,
  );
  const fit = control(
    strings.translate('fitVenue'),
    canFit,
    onFit,
    <SeatLayerPickerFocusCornersIcon color={theme.colors.text} />,
  );
  const view = views === undefined ? null : (
    <SeatLayerPickerViewModeControlView
      offers3D={views.venue3D}
      offersList={views.list}
      disabled={disabled || viewBusy}
      buyerView={buyerView}
      slots={slots}
      strings={strings}
      theme={theme}
      target={target}
      onPress={onView}
      onLayout={onViewModeLayout}
    />
  );
  // The stepper rides BESIDE the accessibility disc rather than above it
  // (§3.4.1): they are one subject, and it sits on the disc's inner side so
  // the column's own right edge stays the discs'.
  const head = accessibilityControl === null ? null : (
    <View style={{
      alignItems: 'center',
      flexDirection: 'row',
      gap: seatLayerPickerTokens.size.accessStepGap - discBed,
      justifyContent: 'flex-end',
    }}>
      {accessibleStepper}
      {/* Over the others: in the middle of a target as wide as theirs. */}
      <View style={{ alignItems: 'center', minWidth: target }}>{accessibilityControl}</View>
    </View>
  );
  if (!compact) {
    return (
      // The column keeps its place while a card asks about a seat, so that
      // nothing jumps, but it is not there to see, to read or to press.
      <SeatLayerPickerBlockedRegion
        hidden={cardAsking}
        style={[
          // Each button's target is a little wider than what is drawn, and
          // the corner's inset is measured to the drawing.
          { alignItems: 'flex-end', alignSelf: 'flex-end', gap: zoomColumnGap - discBed * 2, margin: -discBed },
          slots?.mapControlsContainer,
          sanitizeSeatLayerPickerStyle(style),
        ]}
      >
        {onMap && canOverview ? overview : null}
        {columnShown && wholeVenueAvailable ? wholeVenue : null}
        {view === null ? null : <View style={{ marginEnd: discBed }}>{view}</View>}
        {head}
        {columnShown && zoomPairAvailable ? <>{zoomIn}{zoomOut}</> : null}
        {onMap && canFit ? fit : null}
      </SeatLayerPickerBlockedRegion>
    );
  }
  // Every member of the column is laid out at the touch target, so the head of
  // the column and its foot have the same reach and the token gap is measured
  // between the DISCS. The anchor takes the reach back on both axes: the
  // region's inset is measured to the disc, not to the target around it.
  const members: ReactNode[] = [];
  if (head !== null) members.push(head);
  if (columnShown && zoomInSlotAvailable) members.push(phoneZoomIn);
  if (columnShown && wholeVenueAvailable) members.push(wholeVenue);
  const each = seatLayerMapDiscsPerColumn({
    mapHeight, bottom, viewControl: view !== null, topInset, discSize: seatLayerPickerTokens.size.mapControlSize,
  });
  // Filled from the foot of the end column; what is left goes towards the start.
  const columns: ReactNode[][] = [];
  if (each > 0) {
    for (let end = members.length; end > 0; end -= each) columns.unshift(members.slice(Math.max(0, end - each), end));
  }
  return (
    <View
      onLayout={(event) => {
        const next = event.nativeEvent.layout.height;
        if (Number.isFinite(next) && next > 0) setMapHeight(next);
      }}
      pointerEvents={cardAsking ? 'none' : 'box-none'}
      style={[
        { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
        slots?.mapControlsContainer,
        sanitizeSeatLayerPickerStyle(style),
        { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
      ]}
    >
      {/* §3.5, 0.9.1: while a card asks, the corner DISC COLUMN goes — a
          stack of controls poking out beside the sheet asking about a seat
          reads as clutter. Map | 3D is NOT one of those discs: it belongs to
          the top rail, is read with the prices rather than with the map's
          corners, and it stays FULLY DRAWN while a card asks (reference
          frames 03b and 19 both show it at full strength beside a card).
          §3.8.1's "the anchors dim" is about the map's own anchors; dimming
          the rail as well says the map lost its 3D. Nothing here takes a
          press either way — the guard is on the parent. */}
      {view ? (
        <SeatLayerPickerBlockedRegion style={{
          end: edgeInset,
          position: 'absolute',
          top: seatLayerPickerMapControlsRailTop - seatLayerPickerViewModeTrackInset,
        }}>
          {view}
        </SeatLayerPickerBlockedRegion>
      ) : null}
      {cardAsking || columns.length === 0 ? null : (
        <SeatLayerPickerBlockedRegion
          style={{
            alignItems: 'flex-end',
            bottom: bottom - discBed,
            end: edgeInset - discBed,
            flexDirection: 'row',
            gap: zoomColumnGap - discBed * 2,
            position: 'absolute',
          }}
        >
          {columns.map((column, index) => (
            <View key={index} pointerEvents="box-none" style={{ alignItems: 'flex-end' }}>
              {column.map((entry, position) => (
                <View
                  key={position}
                  pointerEvents="box-none"
                  style={{
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    marginTop: position === 0 ? 0 : zoomColumnGap - discBed * 2,
                    minHeight: target,
                  }}
                >{entry}</View>
              ))}
            </View>
          ))}
        </SeatLayerPickerBlockedRegion>
      )}
      {onMap && canOverview ? (
        <SeatLayerPickerBlockedRegion style={{ position: 'absolute', start: edgeInset - discBed, top: edgeInset - discBed }}>
          {overview}
        </SeatLayerPickerBlockedRegion>
      ) : null}
    </View>
  );
}


export function SeatLayerMapControlButtonView({
  label,
  enabled,
  busy = false,
  active = false,
  selected,
  theme,
  target,
  slots,
  style,
  onPress,
  children,
}: {
  readonly label: string;
  readonly enabled: boolean;
  /** Takes no press while the picker is at work; it does not fade for that moment. */
  readonly busy?: boolean;
  readonly active?: boolean;
  /** Set only for true toggle controls; ordinary action buttons omit selection semantics. */
  readonly selected?: boolean;
  readonly theme: ReturnType<typeof useSeatLayerPickerScope>['resolvedTheme'];
  readonly target: number;
  readonly slots: SeatLayerMapControlsProps['slots'];
  readonly style?: StyleProp<ViewStyle>;
  readonly onPress: () => void;
  readonly children: ReactNode;
}): React.ReactElement {
  const size = theme.layout.mapControlSize;
  // A button that cannot be pressed goes back as a whole and lies flat: it is
  // there to say that there is nothing left to do, so it keeps its place.
  const plate = useSeatLayerPickerMapPlate(theme, { active, lifted: enabled });
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{
        disabled: !enabled || busy,
        ...(selected === undefined ? {} : { selected }),
      }}
      disabled={!enabled || busy}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        height: target,
        justifyContent: 'center',
        opacity: !enabled ? seatLayerPickerTokens.opacity.mapControlDisabled : pressed ? 0.72 : 1,
        width: target,
      })}
    >
      <View
        style={[
          plate,
          { alignItems: 'center', justifyContent: 'center' },
          slots?.mapControlButton,
          sanitizeSeatLayerPickerStyle(style),
          { height: size, width: size },
        ]}
      >
        {children}
      </View>
    </Pressable>
  );
}
