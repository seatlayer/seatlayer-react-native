import type { SeatLayerPickerCartLine, SeatLayerPickerSnapshot } from './models';
import {
  projectCartTotals,
  projectConfirmedCart,
  resolveSeatLayerTicketLines,
  type SeatLayerSelectedSeatLike,
  type SeatLayerTicketLine,
  type ConfirmedCartProjection,
} from './cartLines';
import { seatLayerPriceOfferOf } from './offer';
import { seatLayerPickerSuiteTotal, seatLayerSuiteIdOf } from './suites';
import { seatLayerPickerTokens } from './tokens.g';

/** The cart-sheet's snapshot-only buyer projection.  Pending confirmation is never a ticket. */
export interface SeatLayerCartSheetProjection {
  readonly confirmed: ConfirmedCartProjection<SeatLayerPickerCartLine>;
  readonly totals: ReturnType<typeof projectCartTotals>;
  readonly lines: readonly SeatLayerTicketLine<SeatLayerPickerCartLine>[];
}

export function projectSeatLayerCartSheet(
  snapshot: SeatLayerPickerSnapshot | undefined,
  pending: SeatLayerSelectedSeatLike | null,
): SeatLayerCartSheetProjection {
  const confirmed = projectConfirmedCart(
    snapshot?.cartLines ?? [], pending ?? undefined, snapshot?.together,
  );
  return Object.freeze({
    confirmed,
    totals: cartTotals(snapshot, confirmed.items),
    lines: projectSeatLayerCartLines(snapshot, confirmed.items),
  });
}

/**
 * How many of the cart's tickets the buyer chose after the hold that is running,
 * which nobody keeps for them yet.
 */
export function seatLayerCartUnheldCount(
  snapshot: SeatLayerPickerSnapshot | undefined,
  items: readonly SeatLayerPickerCartLine[],
): number {
  return snapshot?.hold.active === true
    ? projectCartTotals(items.filter((item) => item.held === false)).quantity
    : 0;
}

/**
 * The cart's count and total. A suite costs what the page says; while it has
 * not said, there is no total to show, which is what no currency means.
 */
function cartTotals(
  snapshot: SeatLayerPickerSnapshot | undefined,
  items: readonly SeatLayerPickerCartLine[],
): ReturnType<typeof projectCartTotals> {
  const totals = projectCartTotals(items);
  if (snapshot === undefined || !items.some((line) => seatLayerSuiteIdOf(line) !== undefined)) return totals;
  const total = seatLayerPickerSuiteTotal(snapshot, items);
  return total === null ? { ...totals, total: 0, currency: null } : { ...totals, total };
}

/** Re-resolves the currently renderable authoritative lines after an immediate local removal. */
export function projectSeatLayerCartLines(
  snapshot: SeatLayerPickerSnapshot | undefined,
  items: readonly SeatLayerPickerCartLine[],
): readonly SeatLayerTicketLine<SeatLayerPickerCartLine>[] {
  return resolveSeatLayerTicketLines(items, snapshot?.selection ?? [], {
    held: snapshot?.hold.owner === 'host',
    offerForItem: (item) => seatLayerPriceOfferOf(snapshot, item.categoryKey, item.tierId),
    displayForItem: (item) => ({
      section: item.sectionLabel,
      rowLabel: item.rowLabel,
      seatLabel: item.seatNumber ?? item.displayLabel ?? item.label,
      categoryLabel: snapshot?.categories.find((category) => category.key === item.categoryKey)?.label ?? item.categoryKey,
    }),
  });
}

/**
 * The two ceilings the cart region is drawn under (spec §3.10.1).
 *
 * Both are a fraction of the screen capped at a fixed height: a tall phone
 * must not give three quarters of itself to a cart, and a short one must not
 * be told that seventy-two per cent is enough. `chromeHeight` is everything
 * that is NOT the cart region — the head, the measured foot and the safe inset
 * — measured rather than assumed, because the foot grows with the platform's
 * text size, with a lapse notice and with an inline error, and a cap derived
 * from a guess would clip the button rather than the list.
 */
export function seatLayerCartSheetCeilings(
  viewportHeight: unknown,
  chromeHeight: unknown,
  hasTickets: boolean,
  layout: Readonly<Record<string, number>> = seatLayerPickerTokens.size,
): Readonly<{ body: number; full: number }> {
  const viewport = finiteNonNegative(viewportHeight);
  const chrome = finiteNonNegative(chromeHeight);
  const ceiling = hasTickets
    ? Math.min(
      viewport * (layout.sheetMaxHeightFraction ?? seatLayerPickerTokens.size.sheetMaxHeightFraction),
      layout.sheetMaxHeight ?? seatLayerPickerTokens.size.sheetMaxHeight,
    )
    : Math.min(
      viewport * (layout.emptyTrayMaxHeightFraction ?? seatLayerPickerTokens.size.emptyTrayMaxHeightFraction),
      layout.emptyTrayMaxHeight ?? seatLayerPickerTokens.size.emptyTrayMaxHeight,
    );
  const fullCeiling =
    viewport * (layout.sheetFullHeightFraction ?? seatLayerPickerTokens.size.sheetFullHeightFraction);
  return Object.freeze({
    body: Math.min(Math.max(0, ceiling - chrome), viewport),
    full: Math.min(Math.max(0, fullCeiling - chrome), viewport),
  });
}

export function finiteNonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function currentScopeSnapshot(
  controller: { getSnapshot(): SeatLayerPickerSnapshot | undefined },
  sessionId: number,
  scopeSessionId: number,
): SeatLayerPickerSnapshot | undefined {
  if (sessionId !== scopeSessionId) return undefined;
  const snapshot = controller.getSnapshot();
  return snapshot === undefined ? undefined : snapshot;
}

/** Captures the three identities an async cart action must not outlive. */
export interface SeatLayerCartActionLease {
  readonly controller: { getSnapshot(): SeatLayerPickerSnapshot | undefined };
  readonly scopeSessionId: number;
  readonly snapshotSessionId: string;
}

export function captureSeatLayerCartActionLease(
  controller: { getSnapshot(): SeatLayerPickerSnapshot | undefined },
  scopeSessionId: number,
): SeatLayerCartActionLease | undefined {
  const snapshot = controller.getSnapshot();
  return snapshot === undefined ? undefined : Object.freeze({
    controller,
    scopeSessionId,
    snapshotSessionId: snapshot.sessionId,
  });
}

export function isSeatLayerCartActionCurrent(
  lease: SeatLayerCartActionLease,
  current: { readonly controller: unknown; readonly sessionId: number },
): boolean {
  return current.controller === lease.controller && current.sessionId === lease.scopeSessionId &&
    lease.controller.getSnapshot()?.sessionId === lease.snapshotSessionId;
}
