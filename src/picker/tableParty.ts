import { useReducer, useRef } from 'react';

import type { SelectedSeat } from '../types';
import type { SeatLayerPickerSnapshot } from './models';
import { seatLayerPickerLimitWords } from './pageMessages';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { seatLayerPickerTicketsOfLimit } from './suites';

/** The guests of a table that is sold as one to a party of any size it has room for (`table-quantity-v1`). */
export interface SeatLayerPickerTableParty {
  /** How many come. */
  readonly guests: number;
  readonly least: number;
  /** The most there can be: what sits at the table, and what the order still takes. */
  readonly most: number;
  /** How many sit at the table. */
  readonly chairs: number;
  /** How many the cart has the table for; undefined while it is not there. */
  readonly had: number | undefined;
  /**
   * One guest more or fewer than the newest number, which may not be drawn yet.
   * Returns that number, or undefined where the table does not take so many.
   */
  readonly step: (by: 1 | -1) => number | undefined;
}

/** Whether the buyer says how many come to `seat`, and the page can be told. */
export function seatLayerPickerAsksForParty(
  scope: Pick<SeatLayerPickerScopeValue, 'controller'>, seat: SelectedSeat | null | undefined,
): boolean {
  if (seat?.objectType !== 'table' || seat.bookingMode !== 'variable') return false;
  try {
    const { mapController } = scope.controller;
    return mapController.supportsPickerCapability('table-quantity-v1') && mapController.supportsPickerCommand('picker.setTableQuantity');
  } catch { return false; }
}

/** The fewest and the most guests `seat` may have, beside the rest of the order. */
export function seatLayerPickerPartyRange(
  snapshot: Pick<SeatLayerPickerSnapshot, 'cartLines' | 'maxSelection' | 'ticketCount'> | undefined, seat: SelectedSeat,
): Readonly<{ least: number; most: number; chairs: number }> {
  const least = whole(seat.minOccupancy) ?? 1;
  const chairs = Math.max(least, whole(seat.maxOccupancy) ?? whole(seat.capacity) ?? least);
  const limit = whole(snapshot?.maxSelection);
  if (snapshot === undefined || limit === undefined || typeof snapshot.ticketCount !== 'number') return { chairs, least, most: chairs };
  // The guests it is counted for already make room for themselves.
  const others = seatLayerPickerTicketsOfLimit(snapshot as SeatLayerPickerSnapshot)
    - (snapshot.cartLines?.find((line) => line.label === seat.label)?.quantity ?? 0);
  return { chairs, least, most: Math.max(least, Math.min(chairs, limit - Math.max(0, others))) };
}

/** Whether the table is sold to parties of more than one size, also while the order has room for no other. */
export function seatLayerPickerPartyVaries({ chairs, least }: Readonly<{ chairs: number; least: number }>): boolean {
  return least < chairs;
}

/** How many may come; or the most tickets of one order, where that stops `guests` before the chairs do. */
export function seatLayerPickerPartyWords(
  { chairs, least, most }: ReturnType<typeof seatLayerPickerPartyRange>, guests: number,
  { snapshot, strings }: Pick<SeatLayerPickerScopeValue, 'snapshot' | 'strings'>,
): string {
  return (guests === most && most < chairs ? seatLayerPickerLimitWords(snapshot?.maxSelection, strings) : undefined)
    ?? strings.translate('atThisTable', { values: { min: least, max: chairs } });
}

/**
 * The party of the table a card asks about, and undefined for any other seat.
 * `first` is the number it opens with, where that is not the table's own.
 */
export function useSeatLayerPickerTableParty(
  scope: SeatLayerPickerScopeValue, seat: SelectedSeat, { first, had, still }: Readonly<{
    first?: number;
    had?: number;
    /** The card has been answered. */
    still: () => boolean;
  }>,
): SeatLayerPickerTableParty | undefined {
  const chosen = useRef<number | undefined>(first);
  const [, draw] = useReducer((count: number) => count + 1, 0);
  if (!seatLayerPickerAsksForParty(scope, seat)) return undefined;
  const { chairs, least, most } = seatLayerPickerPartyRange(scope.snapshot, seat);
  const now = () => Math.max(least, Math.min(most, chosen.current ?? had ?? whole(seat.quantity) ?? least));
  return {
    chairs, guests: now(), had, least, most,
    step: (by) => {
      const next = now() + by;
      if (still() || next < least || next > most) return undefined;
      chosen.current = next;
      draw();
      return next;
    },
  };
}

function whole(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined;
}
