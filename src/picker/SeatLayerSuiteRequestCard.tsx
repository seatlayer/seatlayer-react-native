import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Animated, StyleSheet, Text, View, useWindowDimensions,
  type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle,
} from 'react-native';

import { seatLayerPickerFocusOn } from './a11y';
import { useSeatLayerPickerBlockedRegion } from './blockedRegionsContext';
import { SeatLayerPickerCardScroll } from './cardScroll';
import { chartSeatLayerPickerColor } from './chartColor';
import {
  ConfirmCardAnswers, ConfirmPrimaryAnswer, ConfirmPrimaryFill, type ConfirmCardLook,
} from './confirmCardAnswers';
import {
  ConfirmPrimaryHalo, seatLayerPickerCardArrivalStyle, useSeatLayerPickerCardArrival,
} from './confirmCardArrival';
import { useSeatLayerPickerCardDrag } from './confirmCardDrag';
import { ConfirmCardHead, ConfirmCardSurface } from './confirmCardFace';
import { seatLayerPickerFactSeparator } from './confirmCardIdentity';
import { seatLayerPickerImmersiveAnswersPadding } from './confirmCardInspection';
import { ConfirmSeatNotes, seatLayerPickerConfirmCardTheme } from './confirmCardParts';
import { seatLayerSuiteNotes } from './confirmCardSuite';
import type { SeatLayerPickerController } from './controller';
import { seatLayerPickerLineWidth } from './lineWidth';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import type { SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import {
  seatLayerPickerConfirmCardBodyMax, seatLayerPickerConfirmCardMaxHeightShare, type SeatLayerConfirmCardProps,
} from './SeatLayerConfirmCard';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerSeatNotePalette } from './seatNotes';
import { useSeatLayerPickerHeldPrompt } from './seatRemovalPrompt';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle } from './styles';
import type { SeatLayerPickerSuiteRequest } from './suiteRequest';
import { SeatLayerSuiteFormModal } from './suiteRequestForm';
import {
  seatLayerSuiteFormOf, useSeatLayerSuiteArrival, useSeatLayerSuiteForm,
} from './suiteRequestFormState';
import {
  dismissSeatLayerSuite, seatLayerSuitePromptKind, useSeatLayerSuiteRequestOf,
} from './suiteRequestHooks';
import { seatLayerPickerTokens } from './tokens.g';

const size = seatLayerPickerTokens.size;
/** Out of sight at the widest this card's button gets. */
const inviteFrom = -200;

export interface SeatLayerSuiteRequestCardProps {
  /** The suite on the card; the controller's own `getSuiteRequest` without it. */
  readonly request?: SeatLayerPickerSuiteRequest;
  readonly style?: StyleProp<ViewStyle>;
  /** The styles of the seat card, which this card and its form wear too. */
  readonly slots?: SeatLayerConfirmCardProps['slots'];
  /** Room the form keeps clear of a notch and a home bar. */
  readonly safeAreaInsets?: SeatLayerPickerSafeAreaInsetInput;
  /** `false` leaves "View from here" out. */
  readonly showSeatView?: boolean;
  /** `false` leaves "See it in 3D" out. */
  readonly show3D?: boolean;
  /** The band the card covers, measured from the map's foot; as on `SeatLayerConfirmCard`. */
  readonly onBandChange?: (band: number) => void;
  /** The most height the card may take. Without it, 72% of the window. */
  readonly maxHeight?: number;
}

const noSeatView = () => undefined;
const noSeatViewSubscription = () => () => undefined;

/**
 * §3.13.19 — the suite the buyer has pressed, which the organizer sells on
 * request.
 *
 * It draws the controller's `getSuiteRequest` and nothing without one. Its
 * button opens the form, over the whole picker, and the form sends the request;
 * × takes the card down. The ready-made layout places it at the foot of the
 * map. In a layout of your own, put it over the map and set `suiteRequests` in
 * the options.
 */
export function SeatLayerSuiteRequestCard(props: SeatLayerSuiteRequestCardProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const asked = useSeatLayerSuiteRequestOf(scope.controller);
  const request = props.request ?? asked;
  const seatView = useSyncExternalStore(
    scope.controller.subscribeSeatView ?? noSeatViewSubscription,
    scope.controller.getSeatView ?? noSeatView,
    scope.controller.getSeatView ?? noSeatView,
  );
  // The view from a seat covers the whole map, and the card waits behind it.
  if (request === null || !scope.isReady || scope.readOnly || seatView !== undefined) return null;
  return <Card key={request.id} props={props} request={request} scope={scope} />;
}

/** The one way to look at the suite that its card offers: the venue in 3D, or inside it the view from the seat that was pressed. */
function lookAt(
  scope: SeatLayerPickerScopeValue, props: SeatLayerSuiteRequestCardProps, seatId: string,
): { readonly look: Omit<ConfirmCardLook, 'onPress'>; readonly go: (controller: SeatLayerPickerController) => Promise<unknown> } | undefined {
  const { controller, snapshot, strings } = scope;
  const offered = (name: string) => snapshot?.capabilities.includes(name) === true;
  if (snapshot?.map.buyerView !== 'venue3d' && props.show3D !== false && offered('venue3d') && controller.supportsVenue3D) {
    const words = strings.translate('seeItIn3D');
    return {
      look: { icon: 'cube', label: words, name: words, nodeID: 'seatLayerSuiteRequest3d' },
      go: (current) => current.setBuyerView('venue3d', { flyToSeatId: seatId }),
    };
  }
  if (props.showSeatView !== false && offered('seatView') && controller.supportsSeatView) {
    return {
      look: {
        icon: 'eye', label: strings.translate('viewFromHere'), name: strings.translate('viewFromThisSeat'),
        nodeID: 'seatLayerSuiteRequestSeatView',
      },
      go: (current) => current.openSeatView(seatId),
    };
  }
  return undefined;
}

function Card({ props, request, scope }: Readonly<{
  props: SeatLayerSuiteRequestCardProps;
  request: SeatLayerPickerSuiteRequest;
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const viewport = useWindowDimensions();
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const arrival = useSeatLayerPickerCardArrival(reducedMotion);
  const store = seatLayerSuiteFormOf(scope.controller);
  const form = useSeatLayerSuiteForm(store);
  const live = useRef(scope);
  live.current = scope;
  const close = useCallback(() => dismissSeatLayerSuite(live.current), []);
  useSeatLayerSuiteArrival(store, () => scope.emitHaptic('cardArrived'));
  useSeatLayerPickerHeldPrompt(scope, 'seatlayer-suite-request', seatLayerSuitePromptKind, request.id, close);

  const [looking, setLooking] = useState(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const busy = scope.isBusy || looking;
  const way = lookAt(scope, props, request.seatId);
  const look: ConfirmCardLook | undefined = way === undefined ? undefined : {
    ...way.look,
    onPress: () => {
      if (busy) return;
      setLooking(true);
      void way.go(scope.controller).catch((error: unknown) => live.current.reportError(error))
        .finally(() => { if (mounted.current) setLooking(false); });
    },
  };

  const theme = seatLayerPickerConfirmCardTheme(scope);
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const immersive = scope.snapshot?.map.buyerView === 'venue3d';
  const maxWidth = Math.max(0, Math.min(
    immersive ? size.confirmCardImmersiveMaxWidth : size.confirmCardMaxWidth, viewport.width - size.confirmCardGutter * 2,
  ));
  const category = scope.snapshot?.categories.find((item) => item.key === request.categoryKey);
  const notes = seatLayerSuiteNotes(request);
  const drag = useSeatLayerPickerCardDrag({ busy, onClose: close, reducedMotion });
  const sweep = useRef(new Animated.Value(0)).current;

  // The focus lands on the answer the card is for, and again when the buyer
  // comes back from the form.
  const primaryRef = useRef<View>(null);
  const formOpen = form?.id === request.id && form.open;
  useEffect(() => { if (!formOpen) seatLayerPickerFocusOn(primaryRef.current); }, [formOpen]);
  const ask = () => {
    arrival.dispatch('engaged');
    if (scope.controller.getSuiteRequest()?.id === request.id) store?.open();
  };

  const region = useSeatLayerPickerBlockedRegion();
  const [measured, setMeasured] = useState<Readonly<{ above?: number; answers?: number; row?: number }>>({});
  const remember = (key: 'above' | 'answers' | 'row') => (event: { nativeEvent: { layout: { y?: number; height: number } } }) => {
    const next = key === 'above' ? event.nativeEvent.layout.y ?? 0 : event.nativeEvent.layout.height;
    setMeasured((current) => Math.abs((current[key] ?? -1) - next) < .5 ? current : { ...current, [key]: next });
  };
  const bodyMax = seatLayerPickerConfirmCardBodyMax(
    props.maxHeight ?? viewport.height * seatLayerPickerConfirmCardMaxHeightShare,
    measured.above === undefined || measured.answers === undefined ? undefined
      : measured.above + measured.answers + seatLayerPickerLineWidth * 2,
    measured.row, notes.length > 0,
  );

  const spoken = (parts: readonly string[]) =>
    scope.strings.translate('seatIdentity', { values: { parts: parts.filter(Boolean).join(seatLayerPickerFactSeparator) } });
  const cancelLabel = scope.strings.translate('cancel');
  const between = request.kindText !== '' && request.priceText !== '' ? seatLayerPickerFactSeparator : '';
  return <>
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel={spoken([request.name, request.guestsText, request.kindText, request.priceText])}
      accessibilityActions={[
        Object.freeze({ name: 'activate', label: request.askText }),
        Object.freeze({ name: 'cancel', label: cancelLabel }),
      ]}
      onAccessibilityAction={(event: { nativeEvent: { actionName: string } }) => {
        if (event.nativeEvent.actionName === 'activate') ask();
        if (event.nativeEvent.actionName === 'cancel') close();
      }}
      onStartShouldSetResponderCapture={(event: GestureResponderEvent) => {
        arrival.dispatch('engaged'); drag.begin(event); return false;
      }}
      {...drag.responder}
      collapsable={false}
      onLayout={(event: LayoutChangeEvent) => {
        region.onLayout(event);
        props.onBandChange?.(event.nativeEvent.layout.height
          + (immersive ? size.confirmCardImmersiveRestInset : size.confirmCardRestInset));
      }}
      ref={region.ref as never}
      style={[nativeStyles.card, { maxWidth, ...seatLayerPickerCardArrivalStyle(arrival.enter, drag.offset) }]}
      testID="seatLayerSuiteRequestCard"
    >
      <ConfirmCardSurface
        nodeID="seatLayerSuiteRequestCardSurface"
        style={[styles.confirmCardContainer, sanitizeSeatLayerPickerStyle(props.style), { maxWidth, width: '100%' }]}
        theme={theme}
      >
        <ConfirmCardHead
          categoryName={request.kindText === '' && request.priceText === '' ? undefined : <>
            {request.kindText}{between}<Text style={{ color: theme.text }}>{request.priceText}</Text>
          </>}
          color={chartSeatLayerPickerColor(category?.color, theme.accent)}
          identityStyle={styles.confirmCardIdentityText}
          place={{ section: request.name, place: request.guestsText }}
          spoken={spoken([request.name, request.guestsText])}
          theme={theme}
        />
        {notes.length === 0 ? null : <SeatLayerPickerCardScroll
          ground={theme.surface} maxHeight={bodyMax} nodeID="seatLayerSuiteRequestCardBody" onLayout={remember('above')}
        >
          <View style={nativeStyles.notes}>
            <ConfirmSeatNotes
              fontFamily={theme.fontFamily}
              onFirstRowLayout={remember('row')}
              palette={seatLayerPickerSeatNotePalette(scope.resolvedTheme.colors, scope.resolvedTheme.themeMode)}
              rows={notes}
            />
          </View>
        </SeatLayerPickerCardScroll>}
        <ConfirmCardAnswers
          busy={busy}
          closeLabel={cancelLabel}
          closePaintStyle={styles.confirmCardSecondaryButton}
          closeTextStyle={styles.confirmCardSecondaryButtonText}
          look={look}
          nodeID="seatLayerSuiteRequestCardAnswers"
          onClose={close}
          onLayout={remember('answers')}
          primary={<ConfirmPrimaryAnswer
            busy={busy}
            buttonRef={primaryRef}
            fill={<ConfirmPrimaryFill destructive={false} invite={arrival.invite} inviteFrom={inviteFrom} sweep={sweep} theme={theme} />}
            halo={<ConfirmPrimaryHalo breathe={arrival.breathe} color={theme.accent} />}
            label={request.askText}
            mark={false}
            nodeID="seatLayerSuiteRequestAsk"
            onFocus={() => arrival.dispatch('engaged')}
            onPress={ask}
            paintStyle={styles.confirmCardPrimaryButton}
            textStyle={styles.confirmCardPrimaryButtonText}
            theme={theme}
          />}
          primaryLabels={[request.askText]}
          primaryTextStyle={styles.confirmCardPrimaryButtonText}
          style={immersive ? seatLayerPickerImmersiveAnswersPadding(notes.length > 0) : undefined}
          theme={theme}
        />
      </ConfirmCardSurface>
    </Animated.View>
    {store === undefined || form === null || !formOpen ? null : <SeatLayerSuiteFormModal
      request={request} safeAreaInsets={props.safeAreaInsets} slots={props.slots} state={form} store={store}
    />}
  </>;
}

const nativeStyles = StyleSheet.create({
  card: { alignSelf: 'center', width: '100%' },
  notes: { marginTop: size.confirmHeadGapBelow },
});
