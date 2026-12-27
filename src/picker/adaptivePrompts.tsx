import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SelectedSeat } from '../types';
import { seatLayerPickerPendingCandidateEpochFor } from './adaptiveLayoutState';
import { renderSeatLayerPickerAdaptivePart as part } from './adaptiveParts';
import { SeatLayerPickerBesideSeat } from './besideSeat';
import type { SeatLayerPickerBuilders } from './builders';
import { createSeatLayerPickerTableCandidate } from './decisionPrompts';
import type { SeatLayerPickerSelectedSeat } from './models';
import type { SeatLayerPickerResolvedOptions } from './options';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { SeatLayerPickerPlacesPartContext } from './placesPart';
import { useSeatLayerPickerClosedSale } from './refusedPresses';
import { SeatLayerConfirmCard, type SeatLayerConfirmCardProps } from './SeatLayerConfirmCard';
import { SeatLayerPickerGAPrompt, SeatLayerPickerTablePrompt } from './SeatLayerPickerDecisionPrompts';
import { SeatLayerPickerSeatConfirmation } from './SeatLayerPickerSeatConfirmation';
import { useSeatLayerPickerSeatRemovalPrompt } from './seatRemovalPrompt';
import type { SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import { useSeatLayerSuiteRequestLayout, type SeatLayerSuiteRequestLayout } from './suiteRequestLayout';
import type { SeatLayerPickerSuiteRequest } from './suiteRequest';
import type { SeatLayerToastRequest } from './toastQueue';

/** Which question the ready-made picker asks now, and what asks it. */

export interface SeatLayerPickerAdaptivePromptsInput {
  readonly builders: SeatLayerPickerBuilders | undefined;
  readonly options: SeatLayerPickerResolvedOptions;
  readonly scope: SeatLayerPickerScopeValue;
  readonly wide: boolean;
  readonly venueMode: boolean;
  /** The view from a seat covers the whole map, and every card with it. */
  readonly panoramaUp: boolean;
  /** The standing area the buyer has pressed. */
  readonly area: Readonly<{ areaId?: string; clickEpoch?: number }> | null | undefined;
  readonly suiteAsked: SeatLayerPickerSuiteRequest | null | undefined;
  readonly removalSeat: SelectedSeat | null;
  readonly safeAreaInsets: SeatLayerPickerSafeAreaInsetInput;
  readonly onAction: SeatLayerConfirmCardProps['onAction'];
  readonly onConfirmOrigin: SeatLayerConfirmCardProps['onConfirmOrigin'];
  readonly onBandChange: (band: number) => void;
  readonly onSeatConfidence: SeatLayerConfirmCardProps['onSeatConfidence'];
  /** Says why a press on the map was given back. */
  readonly onRefused: (toast: SeatLayerToastRequest) => void;
}

export interface SeatLayerPickerAdaptiveQuestion { readonly key: string; readonly node: React.ReactNode }

export interface SeatLayerPickerAdaptivePrompts {
  /** The card about a seat, a suite, the tickets of a standing area or the guests at a table. */
  readonly card: SeatLayerPickerAdaptiveQuestion | undefined;
  /** A card asks. */
  readonly cardUp: boolean;
  /** The card asks about one seat: whether to add it, or whether to give it back. */
  readonly cardActive: boolean;
  readonly cardSeat: SeatLayerPickerSelectedSeat | null;
  /** The card stands at the foot of its area. Beside the panel it stands at its seat. */
  readonly cardAtFoot: boolean;
  /** Without a place for the seat, the wide card is asked in the middle, over a wash. */
  readonly cardWashes: boolean;
  readonly onOutsidePress: (() => void) | undefined;
  /** The host's own question about places stands in the middle of the map, and the cart beside it is free. */
  readonly overMap: boolean;
  /** A standing area has been pressed, whether or not anything is drawn for it. */
  readonly gaActive: boolean;
  /** The card asks how many: tickets of a standing area, or guests at a table. */
  readonly placesActive: boolean;
  /** Sales are closed: what is pressed is given back, and counts for nothing. */
  readonly salesClosed: boolean;
  /** Something asks: a card, or a prompt whose answer has not come yet. */
  readonly asks: boolean;
  /** A table prompt has been answered, and stays only for its own way out. */
  readonly tableEnded: boolean;
  readonly suite: SeatLayerPickerSuiteRequest | null;
  readonly touches: SeatLayerSuiteRequestLayout['touches'] | undefined;
  readonly pendingKey: string | undefined;
}

/** Whether the picker's own card asks about a seat, on both widths. */
export function seatLayerPickerSeatCardIsReadyMade(
  options: SeatLayerPickerResolvedOptions, builders: SeatLayerPickerBuilders | undefined,
): boolean {
  return options.chrome.confirmCard && builders?.confirmCard === undefined && builders?.seatConfirmation === undefined;
}

export function useSeatLayerPickerAdaptivePrompts(input: SeatLayerPickerAdaptivePromptsInput): SeatLayerPickerAdaptivePrompts {
  const { area, builders, options, panoramaUp, removalSeat, safeAreaInsets, scope, venueMode, wide } = input;
  const { snapshot } = scope;
  const mayAsk = scope.isReady && !scope.readOnly;
  const pendingId = typeof scope.pendingSeat?.id === 'string' ? scope.pendingSeat.id : undefined;
  const epoch = pendingId === undefined ? undefined : seatLayerPickerPendingCandidateEpochFor({
    id: pendingId, controller: scope.controller, scopeSessionId: scope.sessionId, runtimeSessionId: snapshot?.sessionId,
  });
  const pendingKey = pendingId === undefined || epoch === undefined ? undefined : `${pendingId}:${epoch}`;
  const tableCandidate = pendingId !== undefined && epoch !== undefined && (snapshot?.revision ?? 0) > 0
    ? createSeatLayerPickerTableCandidate({
      controller: scope.controller, snapshot, sessionId: scope.sessionId,
      // The question stays the same one while the picker is at work.
      readOnly: scope.readOnly, isBusy: false,
    }, pendingId, epoch)
    : undefined;
  // While sales are closed every press is given back, and only a seat that leaves the cart is asked about.
  const salesClosed = useSeatLayerPickerClosedSale(scope, area, input.onRefused);
  const gaActive = mayAsk && !salesClosed && area !== undefined && area !== null;
  // §3.13.19 — a suite without a price is no seat of the cart: its card stands at
  // the foot on both widths, over a map that keeps its touches.
  const suite = mayAsk && !gaActive && !panoramaUp ? input.suiteAsked ?? null : null;
  const looks = { seatCard: options.seatCard, show3D: options.enable3D, showSeatView: options.enableSeatView };
  const suiteCard = useSeatLayerSuiteRequestLayout(scope, builders, suite, suite === null ? {} : {
    ...looks, onBandChange: input.onBandChange, safeAreaInsets,
  });
  // The seat card asks for the guests at a table as well. A card of the host's own
  // knows nothing of that, and a table cannot be bought without a number: it keeps
  // its own card there, where there is no seat card, and where the host draws it.
  const tableActive = mayAsk && !salesClosed && !gaActive && suite === null && tableCandidate !== undefined
    && (builders?.tablePrompt !== undefined || !options.confirmSelection || !seatLayerPickerSeatCardIsReadyMade(options, builders));
  // §3.8/§3.8.4a — the card asks one of two questions about one seat. The add
  // is a pending confirmation; the remove is a retap of a carted seat, which
  // has no pending confirmation at all, so gating the card on one hid it.
  // Only the view from a seat takes the card off, as it covers the whole map;
  // the 3D venue is where a seat is chosen, and asks there (§3.8.8).
  const cardEligible = mayAsk && !gaActive && suite === null && !tableActive && !panoramaUp && options.chrome.confirmCard;
  const removeActive = cardEligible && removalSeat !== null;
  const seatActive = cardEligible && !salesClosed && scope.pendingSeat !== null && options.confirmSelection;
  const cardActive = seatActive || removeActive;
  // A second press names its seat without where it stands on the map: the snapshot
  // still knows that.
  const cardSeat = (scope.pendingSeat ?? (removalSeat === null ? null
    : scope.snapshot?.selection.find(({ id }) => id === removalSeat.id) ?? removalSeat)) as SeatLayerPickerSelectedSeat | null;
  const dismissRemoval = useSeatLayerPickerSeatRemovalPrompt(scope, removeActive ? removalSeat?.id : undefined);
  // The panel's own card is laid out for the open map. Inside the venue, and
  // for the remove question, both widths ask with the one compact card.
  const wideMapCard = wide && seatActive && !venueMode;
  // On the open map beside the panel either question stands beside its seat and
  // leaves the map its colours; without a place for the seat an add is asked in
  // the middle, over a wash.
  const besideSeat = wide && cardActive && !venueMode ? cardSeat?.screenPoint : undefined;
  const cardAtFoot = suite !== null || (cardActive && !wideMapCard && besideSeat === undefined);

  // The table prompt answers the pending table: Update confirms it, Remove or a
  // dismissal takes it back. Once its lease has closed it stays mounted for that
  // dismissal but no longer owns the screen, and the seat is not auto-confirmed.
  const tableKey = tableActive ? `table:${pendingKey ?? ''}` : undefined;
  const tableLeaseLive = scope.presentation.prompt?.kind === 'tableDecision';
  const openedTableRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => { if (tableKey !== undefined && tableLeaseLive) openedTableRef.current = tableKey; }, [tableKey, tableLeaseLive]);
  const tableEnded = tableKey !== undefined && openedTableRef.current === tableKey && !tableLeaseLive;
  const cancelTable = () => { void scope.cancelPending(); };

  const guests = { asksForGuests: builders?.tablePrompt === undefined };
  const seatCard = () => {
    if (wideMapCard) {
      return part(builders, scope, 'seatConfirmation', <SeatLayerPickerSeatConfirmation
        {...looks} {...guests} onAction={input.onAction} onConfirmOrigin={input.onConfirmOrigin}
      />);
    }
    // A builder for the panel's add card knows nothing of the remove question.
    const own = wide && removeActive && builders?.confirmCard === undefined ? undefined : builders;
    return part(own, scope, wide && seatActive ? 'seatConfirmation' : 'confirmCard', <SeatLayerConfirmCard
      {...looks}
      {...guests}
      onAction={input.onAction}
      onBandChange={input.onBandChange}
      onConfirmOrigin={input.onConfirmOrigin}
      onSeatConfidence={input.onSeatConfidence}
    />);
  };
  const placesPart = gaActive
    ? part(builders, scope, 'generalAdmissionPrompt', <SeatLayerPickerGAPrompt safeAreaInsets={safeAreaInsets} />)
    : tableActive
      ? part(builders, scope, 'tablePrompt', <SeatLayerPickerTablePrompt candidate={tableCandidate} safeAreaInsets={safeAreaInsets} onConfirm={() => scope.confirmPending()} onRemoved={cancelTable} onDismiss={cancelTable} />)
      : null;
  const cardKey = suiteCard !== undefined ? suiteCard.promptKey
    : gaActive ? `ga:${area?.areaId ?? ''}:${area?.clickEpoch ?? ''}`
      : tableKey ?? (seatActive ? `seat:${pendingKey ?? ''}` : `remove:${removalSeat?.label ?? ''}`);
  // A builder may have the ready-made question in a view of its own: that question
  // says so itself, and keeps the place of a card.
  const [readyMadeKey, setReadyMadeKey] = useState<string | undefined>(undefined);
  const refused = useRef(input.onRefused);
  refused.current = input.onRefused;
  const placesContext = useMemo(() => ({
    say: (toast: SeatLayerToastRequest) => { refused.current(toast); },
    stands: () => { setReadyMadeKey(cardKey); },
  }), [cardKey]);
  const overMap = placesPart !== null && readyMadeKey !== cardKey
    && builders?.[gaActive ? 'generalAdmissionPrompt' : 'tablePrompt'] !== undefined;
  const placesActive = placesPart !== null && !tableEnded && !overMap;
  const cardPart = suiteCard !== undefined ? suiteCard.part : placesPart !== null
    ? <SeatLayerPickerPlacesPartContext.Provider value={placesContext}>{placesPart}</SeatLayerPickerPlacesPartContext.Provider>
    : cardActive ? seatCard() : null;
  return {
    asks: cardPart !== null && !tableEnded,
    card: cardPart === null ? undefined : {
      key: cardKey,
      node: besideSeat === undefined ? cardPart
        : <SeatLayerPickerBesideSeat at={besideSeat} focusPoints={scope.controller.focusPoints} seatId={cardSeat?.id} table={cardSeat?.screenSize}>{cardPart}</SeatLayerPickerBesideSeat>,
    },
    cardActive,
    cardAtFoot,
    cardSeat,
    cardUp: cardActive || placesActive || suite !== null,
    cardWashes: !venueMode && (overMap || (wide && (cardActive || placesActive) && besideSeat === undefined)),
    // A press beside the card: an added seat goes back, a carted one stays (§3.8.5).
    onOutsidePress: seatActive ? () => { if (!scope.isBusy) void scope.cancelPending(); } : removeActive ? dismissRemoval
      : placesActive ? () => { if (!scope.isBusy) void scope.back(); } : undefined,
    gaActive,
    overMap,
    pendingKey,
    placesActive,
    salesClosed,
    suite,
    tableEnded,
    touches: suiteCard?.touches,
  };
}
