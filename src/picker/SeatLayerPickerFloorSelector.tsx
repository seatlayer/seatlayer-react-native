import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { SeatLayerPickerBlockedRegion } from './blockedRegionsContext';
import { seatLayerPickerLevelsOf } from './buyerViews';
import {
  SeatLayerPickerLevelList,
  seatLayerPickerLevelTextClamp,
  type SeatLayerPickerLevelAnchor,
  type SeatLayerPickerLevelGroup,
} from './levelList';
import { seatLayerPickerMapPlateLine, useSeatLayerPickerMapPlate } from './mapPlate';
import { seatLayerAllFloors } from './models';
import { SeatLayerPickerPromptModal } from './promptModal';
import { normalizeSeatLayerPickerSafeAreaInsets, type SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import { useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import {
  resolveSeatLayerPickerStyles,
  sanitizeSeatLayerPickerStyle,
  type SeatLayerPickerStyles,
} from './styles';
import { seatLayerPickerTokens } from './tokens.g';
import {
  canChooseSeatLayerPickerWideFloor,
  canCompleteSeatLayerPickerWideFloor,
  canGoToSeatLayerPickerScenePlace,
  canOfferSeatLayerPickerWideAllFloors,
  observeSeatLayerPickerWideNavigation,
  reportSeatLayerPickerWideNavigation,
  sameSeatLayerPickerWideNavigationLease,
  seatLayerPickerWideNavigationLease,
  supportsSeatLayerPickerWideNavigation,
  type SeatLayerPickerWideNavigationLease,
} from './wideNavigation';
import { seatLayerPickerBoldStyles } from './boldText';
import { SeatLayerPickerUiGlyph } from './uiGlyph';
import { seatLayerPickerSceneChoice, seatLayerPickerScenePlaces, type SeatLayerPickerSceneChoice } from './venuePlaces';

export interface SeatLayerPickerFloorSelectorProps {
  readonly safeAreaInsets?: SeatLayerPickerSafeAreaInsetInput;
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: Pick<SeatLayerPickerStyles, 'floorStripContainer' | 'floorChip' | 'floorChipText'>;
  readonly onFloorChanged?: (floorId: string) => void | Promise<void>;
}

type Flight = Readonly<{ readonly token: object; readonly target: string; readonly lease: SeatLayerPickerWideNavigationLease }>;
type Prompt = ReturnType<SeatLayerPickerScopeValue['claimPrompt']>;

/**
 * The level button: it names the level the map shows, and a press opens the
 * list of them, "All levels" first where the page can stack them. In 3D it names
 * the place the buyer is at, and lists the levels and the zones to go to.
 *
 * It draws nothing on a venue with fewer than two levels, over the list of seats, or where the page
 * draws a level control of its own.
 */
export function SeatLayerPickerFloorSelector(
  props: SeatLayerPickerFloorSelectorProps,
): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const snapshot = scope.snapshot;
  if (!snapshot || !supportsSeatLayerPickerWideNavigation(scope.controller, 'picker.setFloor')) return null;
  const places = seatLayerPickerScenePlaces(snapshot);
  if (places !== undefined) {
    const scene = seatLayerPickerSceneChoice(places);
    return scene === undefined ? null
      : <FloorSelectorCurrent key={`${scope.sessionId}:${snapshot.sessionId}`} props={props} scene={scene} scope={scope} runtimeSession={snapshot.sessionId} />;
  }
  if (seatLayerPickerLevelsOf(snapshot.map).length < 2) return null;
  const selectedAll = canOfferSeatLayerPickerWideAllFloors(snapshot, scope.controller) && snapshot.map.floorMode === 'all';
  const active = selectedAll ? undefined : snapshot.map.floors.find((floor) => floor.id === snapshot.map.activeFloorId);
  if (!selectedAll && active === undefined) return null;
  return <FloorSelectorCurrent key={`${scope.sessionId}:${snapshot.sessionId}`} props={props} scope={scope} runtimeSession={snapshot.sessionId} />;
}

function FloorSelectorCurrent({
  props,
  runtimeSession,
  scene,
  scope,
}: Readonly<{
  props: SeatLayerPickerFloorSelectorProps;
  runtimeSession: string;
  /** What there is to choose in 3D; absent on the map. */
  scene?: SeatLayerPickerSceneChoice;
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<SeatLayerPickerLevelAnchor | undefined>(undefined);
  const button = useRef<View>(null);
  const theme = scope.resolvedTheme;
  const plate = useSeatLayerPickerMapPlate(theme);
  const activeRef = useRef(false);
  const scopeRef = useRef(scope);
  const propsRef = useRef(props);
  const leaseRef = useRef<SeatLayerPickerWideNavigationLease>(seatLayerPickerWideNavigationLease(scope, runtimeSession));
  const flightRef = useRef<Flight | undefined>(undefined);
  const promptRef = useRef<Prompt>(undefined);
  useLayoutEffect(() => { scopeRef.current = scope; propsRef.current = props; });
  useLayoutEffect(() => {
    activeRef.current = true;
    leaseRef.current = seatLayerPickerWideNavigationLease(scope, runtimeSession);
    flightRef.current = undefined;
    promptRef.current = undefined;
    setBusy(false); setOpen(false);
    return () => {
      activeRef.current = false;
      flightRef.current = undefined;
      promptRef.current?.dismiss();
      promptRef.current = undefined;
    };
  }, [runtimeSession, scope.controller, scope.sessionId]);
  useLayoutEffect(() => {
    if (open && scope.presentation.prompt?.kind !== 'floorSelector') {
      promptRef.current = undefined;
      setOpen(false);
    }
  }, [open, scope.presentation.prompt]);
  const styles = useMemo(
    () => resolveSeatLayerPickerStyles(scope.styles, props.slots),
    [props.slots, scope.styles],
  );
  const target = seatLayerPickerTokens.size.minimumHitTarget;
  const snapshot = scope.snapshot!;
  const offersAll = canOfferSeatLayerPickerWideAllFloors(snapshot, scope.controller);
  const selectedAll = offersAll && snapshot.map.floorMode === 'all';
  const selectedFloor = selectedAll ? undefined : snapshot.map.floors.find((floor) => floor.id === snapshot.map.activeFloorId);
  const words = scope.strings.translate;
  const kindWord = words(scene?.word ?? 'floorWord');
  // Where the buyer is; in 3D also what there is to choose, while they look at all of it.
  const place = scene !== undefined ? scene.area?.label ?? scene.floor?.name
    : selectedAll ? words('allFloors') : selectedFloor!.name;
  const actionBusy = scope.isBusy || busy;
  const close = () => {
    // Let go here, not once the list is gone: both happen in one render, and a
    // press on the button would find the list still claimed.
    const prompt = promptRef.current;
    promptRef.current = undefined;
    prompt?.dismiss();
    setOpen(false);
  };
  const show = () => {
    if (actionBusy || promptRef.current || !activeRef.current) return;
    const prompt = scopeRef.current.claimPrompt('floorSelector', 'floorSelector');
    if (prompt?.open()) {
      promptRef.current = prompt;
      setOpen(true);
    }
  };
  // The list stands over the button, so it opens once it is known where that is.
  const press = () => {
    const view = button.current;
    if (typeof view?.measureInWindow !== 'function') { show(); return; }
    view.measureInWindow((x, y, width) => {
      setAnchor([x, y, width].every(Number.isFinite) ? { width, x, y } : undefined);
      show();
    });
  };
  const choose = (kind: 'floor' | 'area') => (floorId: string) => {
    const current = scopeRef.current;
    const lease = leaseRef.current;
    close();
    const allowed = scene === undefined
      // The level the map is on already asks for nothing more than that.
      ? canChooseSeatLayerPickerWideFloor(current, lease, floorId)
      : canGoToSeatLayerPickerScenePlace(current, lease, kind, floorId);
    if (!activeRef.current || flightRef.current || !allowed) return;
    const flight = Object.freeze({ token: Object.freeze({}), target: floorId, lease });
    flightRef.current = flight;
    setBusy(true);
    void Promise.resolve(kind === 'area' ? lease.controller.focusSection(floorId) : lease.controller.setFloor(floorId)).then(
      () => {
        const latest = scopeRef.current;
        if (kind === 'floor' && activeRef.current && sameSeatLayerPickerWideNavigationLease(flight.lease, leaseRef.current) &&
          (scene === undefined
            ? canCompleteSeatLayerPickerWideFloor(latest, flight.lease, floorId)
            : canGoToSeatLayerPickerScenePlace(latest, flight.lease, kind, floorId))) {
          observeSeatLayerPickerWideNavigation(propsRef.current.onFloorChanged, floorId);
        }
      },
      (error: unknown) => {
        if (activeRef.current && sameSeatLayerPickerWideNavigationLease(flight.lease, leaseRef.current)) {
          reportSeatLayerPickerWideNavigation(scopeRef.current, error);
        }
      },
    ).finally(() => {
      if (activeRef.current && sameSeatLayerPickerWideNavigationLease(flight.lease, leaseRef.current) &&
        flightRef.current?.token === flight.token) {
        flightRef.current = undefined;
        setBusy(false);
      }
    });
  };
  const visible = open && scope.presentation.prompt?.kind === 'floorSelector';
  const all = { id: seatLayerAllFloors, name: words('allFloors') };
  const groups: SeatLayerPickerLevelGroup[] = scene === undefined ? [{
    chosen: selectedAll ? seatLayerAllFloors : selectedFloor?.id,
    levels: [...(offersAll ? [all] : []), ...snapshot.map.floors],
    onChoose: choose('floor'),
    title: kindWord,
  }] : [{
    chosen: scene.floor?.id ?? seatLayerAllFloors,
    levels: scene.floors.length === 0 ? [] : [all, ...scene.floors],
    onChoose: choose('floor'),
    title: words('levels'),
  }, {
    chosen: scene.area?.id,
    levels: scene.areas.map(({ id, label, note }) => ({ id, name: label, note })),
    onChoose: choose('area'),
    title: words('areas'),
  }].filter(({ levels }) => levels.length > 0);
  return (
    <>
      {/* A control on the map reports its own rectangle: a press on it is not one on a seat. */}
      <SeatLayerPickerBlockedRegion style={nativeStyles.region}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={place === undefined ? kindWord : `${kindWord}, ${place}`}
          accessibilityState={{ expanded: visible, disabled: actionBusy, busy: actionBusy }}
          disabled={actionBusy}
          onPress={press}
          ref={button}
          style={({ pressed }) => [nativeStyles.target, { minHeight: target, minWidth: target, opacity: pressed ? 0.72 : 1 }]}
          testID="seatlayer-level-button"
        >
          <View style={[plate, nativeStyles.button, styles.floorStripContainer, sanitizeSeatLayerPickerStyle(props.style)]}>
            <SeatLayerPickerUiGlyph color={theme.colors.text} name="layers" size={size.levelButtonIconSize} />
            <Text
              maxFontSizeMultiplier={seatLayerPickerLevelTextClamp}
              numberOfLines={1}
              style={[nativeStyles.name, { color: theme.colors.text, fontFamily: theme.fontFamily }, styles.floorChipText]}
            >{place ?? kindWord}</Text>
            <SeatLayerPickerUiGlyph color={theme.colors.mutedText} name="unfold" size={size.levelButtonIconSize - 1} style={nativeStyles.unfold} />
          </View>
        </Pressable>
      </SeatLayerPickerBlockedRegion>
      <SeatLayerPickerPromptModal visible={visible}>
        <SeatLayerPickerLevelList
          anchor={anchor}
          busy={actionBusy}
          closeLabel={words('close')}
          groups={groups}
          insets={normalizeSeatLayerPickerSafeAreaInsets(props.safeAreaInsets)}
          onClose={close}
          styles={styles}
          theme={theme}
        />
      </SeatLayerPickerPromptModal>
    </>
  );
}

const size = seatLayerPickerTokens.size;

const nativeStyles = seatLayerPickerBoldStyles(StyleSheet.create({
  region: { alignSelf: 'flex-start', maxWidth: '100%' },
  target: { justifyContent: 'center' },
  button: {
    alignItems: 'center', flexDirection: 'row', maxWidth: '100%', minHeight: size.levelButtonHeight,
    paddingEnd: 9 - seatLayerPickerMapPlateLine, paddingStart: 11 - seatLayerPickerMapPlateLine,
  },
  name: { flexShrink: 1, fontSize: size.levelButtonFontSize, fontWeight: '600', marginStart: 6 },
  unfold: { marginStart: 3 },
}));
