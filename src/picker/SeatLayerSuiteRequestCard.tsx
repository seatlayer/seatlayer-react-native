import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { StyleProp, View, ViewStyle } from 'react-native';

import { seatLayerPickerFocusOn } from './a11y';
import { useSeatLayerPickerBlockedRegion } from './blockedRegionsContext';
import { useSeatLayerPickerHeldCard, type SeatLayerPickerHeldCard } from './cardPresence';
import { seatLayerPickerCategoryDot } from './chartColor';
import type { ConfirmCardLook } from './confirmCardAnswers';
import { ConfirmCardHead } from './confirmCardFace';
import { seatLayerPickerFactSeparator } from './confirmCardIdentity';
import { ConfirmSeatNotes } from './confirmCardParts';
import { ConfirmCardShell } from './confirmCardShell';
import { seatLayerSuiteNotes } from './confirmCardSuite';
import { seatLayerPickerConfirmCardTheme } from './confirmCardTheme';
import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import { resolveSeatLayerSeatCardOptions, type SeatLayerSeatCardOptions } from './seatCardOptions';
import type { SeatLayerConfirmCardProps } from './SeatLayerConfirmCard';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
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
  /** `false` leaves "Look around" out. */
  readonly show3D?: boolean;
  /** What the card shows. The ready-made picker takes it from `options.seatCard`. */
  readonly seatCard?: SeatLayerSeatCardOptions;
  /** The band the card covers, measured from the foot of what it stands in; as on `SeatLayerConfirmCard`. */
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
  const card = useSeatLayerPickerHeldCard<SeatLayerPickerSuiteRequest>({
    cut: !scope.isReady || scope.readOnly || seatView !== undefined,
    id: request?.id,
    live: request ?? undefined,
    session: `${scope.sessionId}:${scope.snapshot?.sessionId ?? ''}`,
  });
  return card === undefined ? null : <Card card={card} key={card.value.id} props={props} scope={scope} />;
}

/** The one way to look at the suite that its card offers: the venue in 3D, or inside it the view from the seat that was pressed. */
function lookAt(
  scope: SeatLayerPickerScopeValue, props: SeatLayerSuiteRequestCardProps, seatId: string,
): { readonly look: Omit<ConfirmCardLook, 'onPress'>; readonly go: (controller: SeatLayerPickerController) => Promise<unknown> } | undefined {
  const { controller, snapshot, strings } = scope;
  const offered = (name: string) => snapshot?.capabilities.includes(name) === true;
  if (snapshot?.map.buyerView !== 'venue3d' && props.show3D !== false && offered('venue3d') && controller.supportsVenue3D) {
    const words = strings.translate('lookAround');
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

function Card({ card, props, scope }: Readonly<{
  card: SeatLayerPickerHeldCard<SeatLayerPickerSuiteRequest>;
  props: SeatLayerSuiteRequestCardProps;
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const { leaving, value: request } = card;
  const { translate } = scope.strings;
  const store = seatLayerSuiteFormOf(scope.controller);
  const form = useSeatLayerSuiteForm(store);
  const live = useRef(scope);
  live.current = scope;
  const close = useCallback(() => dismissSeatLayerSuite(live.current), []);
  useSeatLayerSuiteArrival(store, () => scope.emitHaptic('cardArrived'));
  useSeatLayerPickerHeldPrompt(
    scope, 'seatlayer-suite-request', seatLayerSuitePromptKind, leaving ? undefined : request.id, close,
  );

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
  const shows = resolveSeatLayerSeatCardOptions(props.seatCard);
  const category = scope.snapshot?.categories.find((item) => item.key === request.categoryKey);
  const notes = seatLayerSuiteNotes(request);
  const place = [shows.showCategory ? request.kindText : '', request.guestsText].filter(Boolean).join(seatLayerPickerFactSeparator);
  const price = shows.showPrice && request.priceText !== '' ? request.priceText : undefined;

  // The focus lands on the answer the card is for again when the buyer comes
  // back from the form.
  const primaryRef = useRef<View>(null);
  const formOpen = form?.id === request.id && form.open;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !formOpen) seatLayerPickerFocusOn(primaryRef.current);
    wasOpen.current = formOpen;
  }, [formOpen]);
  const region = useSeatLayerPickerBlockedRegion(!leaving);
  return <>
    <ConfirmCardShell
      answer={{
        busy, label: request.askText, nodeID: 'seatLayerSuiteRequestAsk', resting: scope.isBusy,
        onPress: () => { if (scope.controller.getSuiteRequest()?.id === request.id) store?.open(); },
      }}
      busy={busy}
      closeLabel={translate('cancel')}
      head={(besideClose) => <ConfirmCardHead
        besideClose={besideClose}
        color={shows.showCategory ? seatLayerPickerCategoryDot(category?.color, theme.accent) : undefined}
        identityStyle={styles.confirmCardIdentityText}
        names={{ place, title: request.name }}
        price={price}
        // "Price on request" is a sentence, and no figure to line up.
        priceQuiet
        theme={theme}
      />}
      look={look}
      maxHeight={props.maxHeight}
      nodeID="seatLayerSuiteRequestCard"
      onBandChange={props.onBandChange}
      onClose={close}
      overMap={scope.snapshot?.map.buyerView !== 'venue3d'}
      parts={[notes.length === 0 ? null : <ConfirmSeatNotes rows={notes} theme={theme} />]}
      presence={card}
      primaryRef={primaryRef}
      resting={scope.isBusy}
      // The map beside the card keeps its touches, and the page is told where the card is.
      region={region}
      spoken={translate('seatIdentity', {
        values: { parts: [request.name, place, price].filter(Boolean).join(seatLayerPickerFactSeparator) },
      })}
      style={sanitizeSeatLayerPickerStyle(props.style)}
      styles={styles}
      theme={theme}
      title={request.name}
    />
    {store === undefined || form === null || !formOpen || leaving ? null : <SeatLayerSuiteFormModal
      request={request} safeAreaInsets={props.safeAreaInsets} slots={props.slots} state={form} store={store}
    />}
  </>;
}
