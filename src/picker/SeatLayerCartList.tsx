import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { I18nManager, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SeatLayerPickerThemeData } from './theme';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { CartRemovalMarkCoordinator } from './cartRemovalUndoState';
import { SeatLayerCartRowArrival, SeatLayerCartSwipeToRemove } from './cartRowMotion';
import { SeatLayerCartCard, seatLayerCartCardSpokenLabel } from './cartCard';
import { seatLayerCartCardName, seatLayerCartFacts, seatLayerCartFactText } from './cartFacts';
import { seatLayerPickerFactSeparator, seatLayerPickerSeatSectionId } from './confirmCardIdentity';
import { chartSeatLayerPickerColor } from './chartColor';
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
import { seatLayerPickerCartNotes, type SeatLayerPickerSeatNote } from './seatNotes';

const emptySeatNotes: readonly SeatLayerPickerSeatNote[] = Object.freeze([]);
import { type SeatLayerTicketLine } from './cartLines';
import {
  seatLayerPickerCartLineKeepsRemove, seatLayerPickerHoldOwnershipStore,
} from './holdOwnership';
import type { SeatLayerPickerCartLine, SeatLayerPickerSelectedSeat } from './models';
import { seatLayerPickerSuiteOf, seatLayerSuiteIdOf, seatLayerSuitesOnce } from './suites';

export interface SeatLayerCartListProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: Pick<SeatLayerPickerStyles,
    'cartCardContainer' | 'cartCardText' | 'cartCardActionButton' | 'cartCardActionButtonText'>;
  readonly onSeatRemoved?: (line: Readonly<SeatLayerPickerCartLine>) => unknown;
  readonly children?: ReactNode;
}

type Current = ReturnType<typeof useSeatLayerPickerScope>;

function observe(callback: unknown, value: unknown): void {
  if (typeof callback !== 'function') return;
  try { void Promise.resolve(callback(value)).catch(() => {}); } catch { /* Observers cannot affect a cart command. */ }
}

/**
 * The buyer's tickets, ONE CARD EACH — and the same card on every width
 * (spec §3.10.2).
 *
 * The phone used to draw a second cart: a bordered plate of hairline-divided
 * lines with consecutive seats folded into runs behind a `+N more`. It saved
 * real pixels and it cost the sheet its coherence. The run model, the fold and
 * the `+N more` are gone; the collapsed sheet caps the list at three cards and
 * a sliver and scrolls instead.
 *
 * Nothing is said when a card goes: the press is answered by the card itself,
 * which fades to `opacity.removing`, goes inert and stops being swipeable until
 * the snapshot that no longer carries it arrives. A removal that FAILS restores
 * the card and states itself through the inline action error.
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
  // The lines of a whole suite are one card, where the first of them stood.
  const lines = projectSeatLayerCartLines(scope.snapshot, seatLayerSuitesOnce(projection.confirmed.items));
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const theme = scope.resolvedTheme;
  // Arrivals are decided before the early return so a cart that empties and
  // fills again stages its next set rather than landing it all at once.
  const arrivals = lines.map(arrivalKey)
    .filter((key) => key.length > 0 && !seen.current.has(key));
  seen.current = new Set(lines.map(arrivalKey));
  if (!lines.length) return null;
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
    const together = soldWith(line);
    const taken = suiteId === undefined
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
      for (const label of taken.length === 1 ? started.intent.labels : started.intent.labels.slice(0, 1)) {
        // Inventory mutations are serialised by the controller, so a Continue
        // pressed during a removal is sent after it.
        await before.controller.removeCartLine(label);
      }
      if (!mounted.current || !isSeatLayerCartActionCurrent(lease, current.current)) return;
      // A reply that left the line standing is not a removal; the card comes
      // back rather than staying faded for good.
      marks.current.release(token);
      for (const item of taken) observe(observers.current.onSeatRemoved, Object.freeze({ ...item }));
    } catch (error) {
      if (mounted.current && isSeatLayerCartActionCurrent(lease, current.current)) {
        marks.current.release(token);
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

  return (
    <View style={[sanitizeSeatLayerPickerStyle(props.style), { direction: I18nManager.isRTL ? 'rtl' : 'ltr' }]}>
      {lines.map((line, index) => {
        const suiteId = seatLayerSuiteIdOf(line.item);
        const key = JSON.stringify(suiteId === undefined ? [
          line.identity.lineKey, line.identity.removalLabel, line.identity.objectId, line.identity.seatId,
        ] : ['suite', suiteId]);
        const lineKey = arrivalKey(line);
        return (
          <View key={key} style={index === 0 ? undefined : { marginTop: seatLayerPickerSheetLayout(theme).cartCardGap }}>
            <SeatLayerCartRowArrival index={arrivals.indexOf(lineKey)}>
              <CartCardRow
                canLocate={canLocate}
                canRemove={canRemove}
                line={line}
                marks={marks.current}
                onLocate={locate}
                onRemove={remove}
                onShowSeat={showSeat}
                slots={styles}
                theme={theme}
              />
            </SeatLayerCartRowArrival>
          </View>
        );
      })}
      {props.children}
    </View>
  );
}

/** The ids of the seats that are sold only together, this line's own among them; none for any other line. */
function soldWith(line: SeatLayerTicketLine<SeatLayerPickerCartLine>): readonly string[] {
  return line.selection?.resale?.seatIds ?? [];
}

/** What tells a card that has just arrived from one that was there. */
function arrivalKey(line: SeatLayerTicketLine<SeatLayerPickerCartLine>): string {
  const suiteId = seatLayerSuiteIdOf(line.item);
  return suiteId === undefined ? line.identity.lineKey ?? line.identity.removalLabel ?? '' : `suite:${suiteId}`;
}

function CartCardRow({ canLocate, canRemove, line, marks, onLocate, onRemove, onShowSeat, slots, theme }: Readonly<{
  canLocate: boolean;
  canRemove: boolean;
  line: SeatLayerTicketLine<SeatLayerPickerCartLine>;
  marks: CartRemovalMarkCoordinator<SeatLayerPickerCartLine>;
  onLocate: (seatId: string) => void;
  onRemove: (line: SeatLayerTicketLine<SeatLayerPickerCartLine>) => void;
  onShowSeat: (seatId: string) => void;
  slots: SeatLayerPickerStyles;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  // A whole suite is its own name, the page's words and the page's price; what
  // the organizer said about one of its seats is not about the suite.
  const suite = seatLayerPickerSuiteOf(scope.snapshot, line.item);
  const total = suite === undefined ? line.total : suite.price;
  const currency = suite === undefined ? line.currency : suite.currency;
  const amount = total === null || !currency ? '' : scope.formatMoney(total, currency);
  const translate: typeof scope.strings.translate = (key, options) => scope.strings.translate(key, options);
  const name = seatLayerCartCardName(line, suite, translate);
  const facts = seatLayerCartFacts(line, suite, seatLayerPickerSeatSectionId(scope, { sectionLabel: line.section }), translate);
  const number = facts.find((fact) => fact.value !== '' && fact.value === line.seatLabel)?.value;
  // The type is read out only where it is not already the name of the card.
  const typeIsName = suite !== undefined || line.categoryLabel.toLowerCase() === name.toLowerCase();
  const category = scope.snapshot?.categories.find((item) => item.key === line.categoryKey);
  const categoryColor = chartSeatLayerPickerColor(category?.color, theme.colors.accent);
  // A line without its selected seat (a hold's line for a seat the buyer has
  // since dropped) simply says no notes; the row model itself takes a seat.
  const notes = seat === null || suite !== undefined ? emptySeatNotes : seatLayerPickerCartNotes(seat, scope.strings);
  const together = soldWith(line).length;
  const removing = marks.isRemoving(line.item);
  const seatId = seat?.id;
  const card = (
    <SeatLayerCartCard
      accessibilityLabel={seatLayerCartCardSpokenLabel({
        amountText: amount,
        ...(typeIsName ? {} : { categoryLabel: line.categoryLabel }),
        identity: [name, ...facts.map(seatLayerCartFactText), suite?.placeText].filter(Boolean).join(seatLayerPickerFactSeparator),
        notes,
        ...(line.offer?.name ? { offerName: line.offer.name } : {}),
      })}
      amountText={amount}
      categoryColor={categoryColor}
      facts={facts}
      held={line.held}
      name={name}
      notes={notes}
      offer={line.offer}
      onLocate={canLocate && suite === undefined && seatId && seat?.seatViewThumb ? () => onLocate(seatId) : undefined}
      onPress={seatId ? () => onShowSeat(seatId) : undefined}
      onRemove={canRemove ? () => onRemove(line) : undefined}
      place={suite?.placeText ?? undefined}
      position={facts.map(seatLayerCartFactText).join(seatLayerPickerFactSeparator)}
      removeLabel={together > 1 ? translate('removeSeats', { count: together }) : suite === undefined
        ? [translate('removeSeat'), name, number].filter(Boolean).join(' ')
        : `${suite.removeText || scope.strings.translate('removeSeat')} ${suite.name}`}
      removing={removing}
      locateLabel={scope.strings.translate('viewFromHere')}
      slots={{
        cartCardActionButton: slots.cartCardActionButton,
        cartCardActionButtonText: slots.cartCardActionButtonText,
        cartCardContainer: slots.cartCardContainer,
        cartCardText: slots.cartCardText,
      }}
      theme={theme}
    />
  );
  // A held card is never swiped: those seats belong to a hold the host owns,
  // and the card says so with a lock.
  return (
    <SeatLayerCartSwipeToRemove
      enabled={canRemove && !line.held && !removing}
      onRemove={() => onRemove(line)}
      plateColor={theme.colors.error}
      plateInk={theme.colors.onAccent}
      radius={seatLayerPickerTokens.size.cartCardRadius}
    >{card}</SeatLayerCartSwipeToRemove>
  );
}
