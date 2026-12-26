import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { I18nManager, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SelectedSeat } from '../types';
import { seatLayerPickerAskAgain } from './seatConfirmationRemoval';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { CartRemovalMarkCoordinator } from './cartRemovalUndoState';
import { SeatLayerCartPlaces } from './cartPlaces';
import { SeatLayerCartPlaceView } from './cartPlace';
import { SeatLayerCartRowArrival, SeatLayerCartSwipeToRemove } from './cartRowMotion';
import { SeatLayerCartCard } from './cartCard';
import type { SeatLayerCartCardSlots } from './cartCardParts';
import { SeatLayerCartRowCard, seatLayerCartRowIsListed } from './cartRowCard';
import { seatLayerCartCards } from './cartRows';
import { describeSeatLayerCartTicket, seatLayerCartSoldWith, type SeatLayerCartTicket } from './cartTickets';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { supportsSeatLayerPickerSurface } from './surfaces';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerSheetLayout } from './sheetLayout';
import {
  captureSeatLayerCartActionLease,
  isSeatLayerCartActionCurrent,
  projectSeatLayerCartLines,
  projectSeatLayerCartSheet,
} from './cartSheetUi';
import { seatLayerSheetRestoreFraction } from './sheetDrag';
import { type SeatLayerTicketLine } from './cartLines';
import {
  seatLayerPickerCartLineKeepsRemove, seatLayerPickerHoldOwnershipStore,
} from './holdOwnership';
import type { SeatLayerPickerCartLine } from './models';
import { seatLayerStandingKey, seatLayerStandingLike, seatLayerStandingTogether } from './standingTickets';
import { seatLayerSuiteIdOf, seatLayerSuitesOnce } from './suites';

export interface SeatLayerCartListProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: Pick<SeatLayerPickerStyles,
    'cartCardContainer' | 'cartCardText' | 'cartCardActionButton' | 'cartCardActionButtonText'>;
  readonly onSeatRemoved?: (line: Readonly<SeatLayerPickerCartLine>) => unknown;
  /**
   * Puts "Change" on a table that a party of another size could have. It raises
   * `SeatLayerConfirmCard` about that table, so it is for a layout that has the card.
   */
  readonly changesGuests?: boolean;
  readonly children?: ReactNode;
}

type Current = ReturnType<typeof useSeatLayerPickerScope>;

function observe(callback: unknown, value: unknown): void {
  if (typeof callback !== 'function') return;
  try { void Promise.resolve(callback(value)).catch(() => {}); } catch { /* Observers cannot affect a cart command. */ }
}

/**
 * The buyer's tickets: the seats of one row on one card, every other ticket on
 * a card of its own, and the same cards on every width (spec §3.10.2).
 *
 * Nothing is said when a card goes: the press is answered by the card itself,
 * which fades to `opacity.removing`, goes inert and stops being swipeable until
 * the snapshot that no longer carries it arrives, and then its place closes. A
 * removal that FAILS restores the card and states itself through the inline
 * action error.
 */
export function SeatLayerCartList(props: SeatLayerCartListProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const current = useRef<Current>(scope);
  const observers = useRef({ onSeatRemoved: props.onSeatRemoved });
  const [version, setVersion] = useState(0);
  const mounted = useRef(true);
  const marks = useRef(new CartRemovalMarkCoordinator<SeatLayerPickerCartLine>(() => {
    if (mounted.current) setVersion((value) => value + 1);
  }));
  const revision = useRef(-1);
  const seen = useRef(new Set<string>());
  // Another event starts without the cards that were closing.
  const places = useMemo(
    () => new SeatLayerCartPlaces<SeatLayerCartTicket>(({ line }) => arrivalKey(line)),
    [scope.controller, scope.sessionId, scope.snapshot?.sessionId],
  );
  const reducedMotion = useSeatLayerPickerReducedMotion();
  useLayoutEffect(() => {
    current.current = scope;
    observers.current = { onSeatRemoved: props.onSeatRemoved };
  }, [props.onSeatRemoved, scope]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; marks.current.dispose(); }; }, []);
  useLayoutEffect(() => {
    marks.current.reset();
    revision.current = -1;
    seen.current.clear();
    setVersion((value) => value + 1);
  }, [scope.controller, scope.sessionId, scope.snapshot?.sessionId]);
  useLayoutEffect(() => {
    const snapshot = scope.snapshot;
    if (!snapshot || snapshot.revision <= revision.current) return;
    revision.current = snapshot.revision;
    // The mark is dropped by the first snapshot that no longer carries the line.
    marks.current.reconcile(snapshot.cartLines);
  }, [scope.snapshot]);

  const projection = useMemo(
    () => projectSeatLayerCartSheet(scope.snapshot, scope.pendingSeat),
    [scope.snapshot, scope.pendingSeat, version],
  );
  // A seat the card is still asking about is not in the cart yet: it is in the
  // runtime's selection, and listing it before the buyer has said yes shows
  // them a ticket they have not taken.
  // The lines of a whole suite are one card, where the first of them stood. So
  // are the standing tickets that are the same.
  const lines = projectSeatLayerCartLines(
    scope.snapshot, seatLayerStandingTogether(seatLayerSuitesOnce(projection.confirmed.items)),
  );
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const theme = scope.resolvedTheme;
  // Arrivals are decided before the early return so a cart that empties and
  // fills again stages its next set rather than landing it all at once.
  const arrivals = lines.map(arrivalKey)
    .filter((key) => key.length > 0 && !seen.current.has(key));
  seen.current = new Set(lines.map(arrivalKey));
  if (!lines.length) {
    // A card that was closing is gone with the others, and must not come back with the next ticket.
    places.of([], true);
    return null;
  }
  // §3.13.13 — the card keeps its × while the host owns the hold. Removing it
  // is refused by the runtime, and that refusal is what raises the notice: a
  // control the buyer can press and be told about beats one that has gone.
  const canRemove = !scope.readOnly && seatLayerPickerCartLineKeepsRemove(scope.snapshot) &&
    supportsSeatLayerPickerSurface(scope.controller, ['cart-line-remove-v1'], ['picker.removeCartLine']);
  // The same gate the confirm card's strip is under: the host has to allow it,
  // the runtime has to advertise `seatView`, and — because a stand-in the
  // runtime could draw for any seat is never offered — the seat has to carry an
  // authored photograph.
  const canLocate = scope.snapshot?.capabilities?.includes('seatView') === true &&
    supportsSeatLayerPickerSurface(
      scope.controller,
      ['native-chrome-contract-v1', 'seat-view-v1'],
      ['picker.openSeatView'],
    );

  /**
   * Remove immediately. "Immediately" is the CARD, not the server: the runtime
   * re-holds the rest of the cart before it answers, so the card is marked,
   * faded and made inert in the same frame as the press.
   */
  const remove = async (line: SeatLayerTicketLine<SeatLayerPickerCartLine>) => {
    const before = current.current;
    const lease = captureSeatLayerCartActionLease(before.controller, before.sessionId);
    const live = lease?.controller.getSnapshot();
    if (!lease || !live || before.readOnly ||
      !supportsSeatLayerPickerSurface(before.controller, ['cart-line-remove-v1'], ['picker.removeCartLine'])) return;
    // A whole suite is marked with all of its lines, and one removal for one of
    // them gives back them all.
    const suiteId = seatLayerSuiteIdOf(line.item);
    // So do the seats that are sold only together.
    const together = seatLayerCartSoldWith(line);
    const standing = seatLayerStandingLike(line.item, live.cartLines);
    const taken = standing.length > 1 ? standing : suiteId === undefined
      ? [line.item, ...live.cartLines.filter((item) => item.seatId !== line.item.seatId && together.includes(item.seatId ?? ''))]
      : [line.item, ...live.cartLines.filter((item) => item.suiteId === suiteId && item.label !== line.item.label)];
    const started = marks.current.beginMany(taken, before.sessionId);
    if (!started.intent || !started.mark) return;
    const token = started.mark.token;
    // Felt, not just seen: the gesture is confirmed under the finger rather
    // than whenever the server finishes.
    try { before.emitHaptic('ticketRemoved'); } catch { /* a cue is advisory */ }
    // §3.10.2 — in flight, but not in the way: `removingCartLine` is the one
    // action that does not block Continue.
    before.setBusyAction('removingCartLine');
    before.clearError();
    try {
      // Inventory mutations are serialised by the controller, so a Continue
      // pressed during a removal is sent after it.
      if (standing.length > 1) await before.controller.removeCartLines(started.intent.labels);
      else await before.controller.removeCartLine(started.intent.labels[0]!);
      if (!mounted.current || !isSeatLayerCartActionCurrent(lease, current.current)) return;
      // A reply that left the line standing is not a removal; the card comes
      // back rather than staying faded for good.
      marks.current.release(token);
      for (const item of taken) observe(observers.current.onSeatRemoved, Object.freeze({ ...item }));
    } catch (error) {
      if (mounted.current && isSeatLayerCartActionCurrent(lease, current.current)) {
        marks.current.release(token);
        // One after the other, some may have gone before the one that stayed.
        const left = lease.controller.getSnapshot()?.cartLines ?? [];
        for (const item of taken) {
          if (!left.some(({ label }) => label === item.label)) observe(observers.current.onSeatRemoved, Object.freeze({ ...item }));
        }
        // A hold the host already owns is not a command failure; it is the
        // "already in checkout" state, told once, in its own notice.
        const raised = seatLayerPickerHoldOwnershipStore(before.controller)
          .raise(error, before.controller.getCheckoutHandoff());
        if (raised) return;
        try { current.current.reportError(error); } catch { /* scope reporting is advisory */ }
      }
    } finally {
      if (isSeatLayerCartActionCurrent(lease, current.current)) current.current.setBusyAction(null);
    }
  };

  /**
   * The map frames the seat at its resting place, and the SHEET STAYS OPEN.
   *
   * The same on both platforms: stepping the sheet down as well
   * answered a question the buyer had not asked. A tap on a cart card means
   * "where is this one?", and closing the list they were reading through to
   * answer it made checking a second seat cost a re-open every time. The card
   * frames the seat under the sheet's own restore fraction, so the seat lands
   * in the band of map that is still showing.
   */
  const showSeat = (seatId: string) => {
    const before = current.current;
    if (!before.controller.supportsFrameSeat) return;
    void Promise.resolve(before.controller.frameSeat(seatId, { fraction: seatLayerSheetRestoreFraction }))
      .catch(() => { /* framing is a courtesy, never an error the buyer owns */ });
  };

  const locate = (seatId: string) => {
    const before = current.current;
    void Promise.resolve(before.controller.openSeatView(seatId)).catch((error) => {
      try { current.current.reportError(error); } catch { /* advisory */ }
    });
  };

  const cardSlots: SeatLayerCartCardSlots = {
    cartCardActionButton: styles.cartCardActionButton,
    cartCardActionButtonText: styles.cartCardActionButtonText,
    cartCardContainer: styles.cartCardContainer,
    cartCardText: styles.cartCardText,
  };
  const locateLabel = scope.strings.translate('viewFromHere');
  const cards = places.of(
    seatLayerCartCards(lines.map((line) => describeSeatLayerCartTicket(scope, line))), reducedMotion,
  );
  const closed = (key: string, ticket?: SeatLayerCartTicket) => {
    places.closed(key, ticket);
    if (mounted.current) setVersion((value) => value + 1);
  };
  const isRemoving = ({ line }: SeatLayerCartTicket) => marks.current.isRemoving(line.item);
  const onLocate = ({ hasView, seatId }: SeatLayerCartTicket) =>
    canLocate && hasView && seatId ? () => locate(seatId) : undefined;
  const onPress = ({ seatId }: SeatLayerCartTicket) => (seatId ? () => showSeat(seatId) : undefined);
  const onChange = ({ changeLabel, line }: SeatLayerCartTicket) => {
    const seat = line.selection;
    return !props.changesGuests || changeLabel === undefined || seat === null || !canRemove ? undefined : () => { seatLayerPickerAskAgain(current.current, seat as SelectedSeat); };
  };
  const onRemove = ({ line }: SeatLayerCartTicket) => (canRemove ? () => { void remove(line); } : undefined);
  const arriving = ({ line }: SeatLayerCartTicket, drawn: ReactNode) => (
    <SeatLayerCartRowArrival index={arrivals.indexOf(arrivalKey(line))}>{drawn}</SeatLayerCartRowArrival>
  );
  const single = (ticket: SeatLayerCartTicket, gone: boolean) => {
    const removing = gone || isRemoving(ticket);
    const removal = onRemove(ticket);
    // A held card is never swiped: those seats belong to a hold the host owns,
    // and the card says so with a lock.
    return arriving(ticket, (
      <SeatLayerCartSwipeToRemove
        enabled={removal !== undefined && !ticket.held}
        onRemove={removal ?? (() => {})}
        plateColor={theme.colors.error}
        radius={seatLayerPickerTokens.size.cartCardRadius}
        removing={removing}
      >
        <SeatLayerCartCard
          accessibilityLabel={ticket.spoken}
          amountText={ticket.amountText}
          categoryColor={ticket.categoryColor}
          changeLabel={ticket.changeLabel}
          changeWords={scope.strings.translate('changeWord')}
          facts={ticket.facts}
          held={ticket.held}
          locateLabel={locateLabel}
          name={ticket.name}
          notes={ticket.notes}
          offer={ticket.line.offer}
          onChange={onChange(ticket)}
          onLocate={onLocate(ticket)}
          onPress={onPress(ticket)}
          onRemove={removal}
          place={ticket.place}
          position=""
          removeLabel={ticket.removeLabel}
          removing={removing}
          slots={cardSlots}
          theme={theme}
          unheld={ticket.unheld}
        />
      </SeatLayerCartSwipeToRemove>
    ));
  };

  const cardGap = seatLayerPickerSheetLayout(theme).cartCardGap;
  const isGone = ({ gone, tickets }: (typeof cards)[number]) => gone.size === tickets.length;
  // The first card that stays has no gap over it, also while the one that stood
  // over it goes.
  const top = cards.findIndex((card) => !isGone(card));

  return (
    <View style={[sanitizeSeatLayerPickerStyle(props.style), { direction: I18nManager.isRTL ? 'rtl' : 'ltr' }]}>
      {cards.map((card, index) => {
        const { gone, key, tickets } = card;
        const whole = isGone(card);
        const hasGone = ({ line }: SeatLayerCartTicket) => !whole && gone.has(arrivalKey(line));
        const count = whole ? tickets.length : tickets.length - gone.size;
        const here = tickets.filter((ticket) => !hasGone(ticket));
        // The card goes along with a line that closes. Chips may stand on fewer
        // lines while one of them closes, and the card goes to that height.
        const holds = seatLayerCartRowIsListed(here, onLocate) ? tickets : here;
        return (
          <SeatLayerCartPlaceView
            gone={whole}
            holds={holds.map(({ line }) => arrivalKey(line)).join()}
            key={key}
            onClosed={() => closed(key)}
          >
            <View style={{ paddingBottom: index < top ? cardGap : 0, paddingTop: index > top ? cardGap : 0 }}>
              {tickets.length > 1
                ? (
                  <SeatLayerCartRowCard
                    arriving={arriving}
                    countText={scope.strings.translate('seatsFree', { count, values: { count } })}
                    hasGone={hasGone}
                    isRemoving={(ticket) => whole || isRemoving(ticket)}
                    locateLabel={locateLabel}
                    onClosed={(ticket) => closed(key, ticket)}
                    onLocate={onLocate}
                    onPress={onPress}
                    onRemove={onRemove}
                    slots={cardSlots}
                    theme={theme}
                    tickets={tickets}
                  />
                )
                : single(tickets[0]!, whole)}
            </View>
          </SeatLayerCartPlaceView>
        );
      })}
      {props.children}
    </View>
  );
}

/** What tells a card that has just arrived from one that was there. */
function arrivalKey(line: SeatLayerTicketLine<SeatLayerPickerCartLine>): string {
  const standing = seatLayerStandingKey(line.item);
  if (standing !== undefined) return `standing:${standing}`;
  const suiteId = seatLayerSuiteIdOf(line.item);
  return suiteId === undefined ? line.identity.lineKey ?? line.identity.removalLabel ?? '' : `suite:${suiteId}`;
}
