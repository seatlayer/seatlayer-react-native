import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({}));

import { decodeSelectedSeat } from '../src/decode';
import { SeatLayerError } from '../src/errors';
import { seatLayerCartSeatsLine } from '../src/picker/cartSeatsLine';
import { projectSeatLayerCartSheet } from '../src/picker/cartSheetUi';
import {
  decodeSeatLayerPickerCheckoutHandoff, decodeSeatLayerPickerSeatRetap, decodeSeatLayerPickerSnapshot,
} from '../src/picker/decode';
import { seatLayerPickerErrorWords } from '../src/picker/errorWords';
import { rememberSeatLayerPickerFailure } from '../src/picker/failureLog';
import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import {
  applyPendingConfirmationSnapshot, cancelPending, completePendingCancel, confirmedCountTextForPending, confirmPending,
  initialPendingConfirmationState,
} from '../src/picker/pendingConfirmationState';
import {
  decodeSeatLayerPickerSuite, seatLayerPickerSuiteOf, seatLayerPickerTicketsOfLimit, seatLayerSuitesOnce,
} from '../src/picker/suites';
import { loneSeat, suiteEntry, suiteRef, suiteSeats, suiteSnapshot } from './fixtures/wholeSuite';

const decoded = (input: Parameters<typeof suiteSnapshot>[0] = {}) => decodeSeatLayerPickerSnapshot(suiteSnapshot(input))!;
const strings = createSeatLayerPickerStringResolver({ locale: 'en' });

describe('decoding whole suites', () => {
  it('reads the suites, the count words and what names a suite', () => {
    const snapshot = decoded();
    expect(snapshot.suites).toEqual([suiteEntry]);
    expect(snapshot.cartCountText).toBe('1 suite · 8 guests');
    expect(snapshot.selection[0]?.suite).toEqual(suiteRef);
    expect(snapshot.cartLines).toHaveLength(8);
    expect(snapshot.cartLines[7]).toMatchObject({ label: 'E-4', suiteId: 'stalls-3', suite: suiteRef });
    expect(decodeSeatLayerPickerSeatRetap({ seat: suiteSeats[2] })?.suite).toEqual(suiteRef);
  });

  it('keeps one line per seat on the handoff, each with its suite', () => {
    const { suiteId: _, ...sent } = { suiteId: '', label: 'D-1', unitPrice: 180, currency: 'EUR', quantity: 1, suite: suiteRef };
    const handoff = decodeSeatLayerPickerCheckoutHandoff({ holdId: 'h_1', expiresAt: 5, currency: 'EUR', lineItems: [sent, { ...sent, label: 'D-2' }] });
    expect(handoff?.lineItems.map((item) => [item.label, item.suite, item.suiteId])).toEqual([['D-1', suiteRef, 'stalls-3'], ['D-2', suiteRef, 'stalls-3']]);
  });

  it('is today’s snapshot where the page sends none of it', () => {
    const plain = decoded({ countText: null, seats: [loneSeat], suites: [] });
    for (const key of ['suites', 'cartCountText']) expect(plain).not.toHaveProperty(key);
    for (const key of ['suite', 'suiteId']) expect(plain.cartLines[0]).not.toHaveProperty(key);
    expect(plain.selection[0]).not.toHaveProperty('suite');
  });

  it('ignores what is not a suite', () => {
    for (const value of [null, 'suite', {}, { id: 's' }, { name: 'Suite 4' }, { id: 7, name: 'Suite 4' }]) {
      expect(decodeSeatLayerPickerSuite(value)).toBeUndefined();
      expect(decodeSelectedSeat({ id: 'a', label: 'A-1', suite: value })).not.toHaveProperty('suite');
    }
    expect(decodeSeatLayerPickerSuite({ id: 's', name: 'Suite 4', guests: 'many', price: '600', labels: ['A-1', 3], later: true })).toMatchObject({
      guests: 1, guestsText: '', placeText: null, includedText: null, price: null, labels: ['A-1'], seatIds: [],
    });
    expect(decodeSeatLayerPickerSnapshot(suiteSnapshot({ suites: ['x', null, suiteEntry] }))?.suites).toHaveLength(1);
  });

  it('names a suite the page has not described by what the seat carries, without a price', () => {
    const snapshot = decoded({ suites: [] });
    expect(seatLayerPickerSuiteOf(snapshot, snapshot.selection[0])).toMatchObject({ name: 'Stalls D', guests: 8, price: null });
    expect(seatLayerPickerSuiteOf(snapshot, loneSeat as never)).toBeUndefined();
  });
});

describe('the count, the total and the limit with a suite', () => {
  it('prices a suite as the page does, never as the sum of its lines', () => {
    expect(projectSeatLayerCartSheet(decoded(), null).totals).toMatchObject({ total: 600, currency: 'EUR' });
    expect(projectSeatLayerCartSheet(decoded({ seats: [...suiteSeats, loneSeat] }), null).totals.total).toBe(670);
    // No price yet: no total, rather than the 560 the lines come to.
    expect(projectSeatLayerCartSheet(decoded({ suites: [] }), null).totals.currency).toBeNull();
    expect(projectSeatLayerCartSheet(decoded({ seats: [loneSeat], suites: [] }), null).totals).toMatchObject({ total: 70, currency: 'EUR' });
  });

  it('counts a suite as one ticket of the limit', () => {
    expect(seatLayerPickerTicketsOfLimit(decoded())).toBe(1);
    expect(seatLayerPickerTicketsOfLimit(decoded({ seats: [...suiteSeats, loneSeat] }))).toBe(2);
    expect(seatLayerPickerTicketsOfLimit(decoded({ seats: [loneSeat] }))).toBe(1);
  });

  it('stands for its seats once', () => {
    expect(seatLayerSuitesOnce(decoded({ seats: [loneSeat, ...suiteSeats] }).cartLines).map((line) => line.label)).toEqual(['A-7', 'D-1']);
    expect(seatLayerCartSeatsLine([{ displayLabel: 'Stalls D' }, { sectionLabel: 'Arena A', rowLabel: 'A', seatNumber: '7' }])).toBe('Stalls D, Arena A A-7');
  });
});

describe('one question for a whole suite', () => {
  const at = (state: ReturnType<typeof initialPendingConfirmationState>, input: Parameters<typeof suiteSnapshot>[0]) => {
    const snapshot = decoded(input);
    return { snapshot, state: applyPendingConfirmationSnapshot(state, snapshot) };
  };

  it('asks on the first of its new seats, and one answer is for all of them', () => {
    const asked = at(initialPendingConfirmationState(), {});
    expect(asked.state.pending?.label).toBe('D-1');
    expect(projectSeatLayerCartSheet(asked.snapshot, asked.state.pending).confirmed.items).toHaveLength(0);
    const answered = confirmPending(asked.state);
    expect(answered.pending).toBeNull();
    expect(at(answered, { revision: 2 }).state.pending).toBeNull();
  });

  it('gives back the whole suite with one label', () => {
    const { state } = at(initialPendingConfirmationState(), {});
    const { intent } = cancelPending(state);
    expect(intent?.label).toBe('D-1');
    expect(completePendingCancel(state, intent!).pending).toBeNull();
    // Taken again later, it is asked about again.
    const gone = at(completePendingCancel(state, intent!), { revision: 2, seats: [], suites: [] });
    expect(at(gone.state, { revision: 3 }).state.pending?.label).toBe('D-1');
  });

  it('adopts the suite a hold arrives with', () => {
    expect(at(initialPendingConfirmationState(), { hold: { active: true, ownership: 'picker' } }).state.pending).toBeNull();
  });

  it('keeps the count words from before the card while it asks about something new', () => {
    const words = ({ snapshot, state }: ReturnType<typeof at>) => confirmedCountTextForPending(state, snapshot);
    const first = at(initialPendingConfirmationState(), {});
    // The page counts the suite already; the buyer has not said yes.
    expect(words(first)).toBeNull();
    const agreed = { ...first, state: confirmPending(first.state) };
    expect(words(agreed)).toBe('1 suite · 8 guests');
    const beside = at(agreed.state, { revision: 2, seats: [...suiteSeats, loneSeat], countText: '1 suite · 2 tickets' });
    expect(beside.state.pending?.label).toBe('A-7');
    expect(words(beside)).toBe('1 suite · 8 guests');
    expect(words({ ...beside, state: confirmPending(beside.state) })).toBe('1 suite · 2 tickets');
    // Words that no longer count the lines that are left are not printed.
    expect(words(at(beside.state, { revision: 3, seats: [suiteSeats[0]!, loneSeat], countText: '1 suite · 2 tickets' }))).toBeNull();
  });
});

describe('a refusal about a suite', () => {
  it('names it once by its own name', async () => {
    const refusal = async (error: SeatLayerError, command: string, payload?: Record<string, string>) => {
      await rememberSeatLayerPickerFailure(Promise.reject(error), command, payload, decoded({ seats: [...suiteSeats, loneSeat] })).catch(() => undefined);
      return seatLayerPickerErrorWords(error, strings).message;
    };
    const conflicts = suiteSeats.map((seat) => ({ label: seat.label, status: 'booked' }));
    const lost = new SeatLayerError('conflict', 'taken', { details: { conflicts } } as never);
    Object.defineProperty(lost, 'conflicts', { value: conflicts });
    expect(await refusal(lost, 'picker.continue')).toBe(strings.translate('labelNoLongerAvailable', { values: { labels: 'Stalls D' } }));
    expect(await refusal(new SeatLayerError('conflict', 'no'), 'picker.removeCartLine', { label: 'D-1' }))
      .toBe(strings.translate('couldNotRemoveLabel', { values: { label: 'Stalls D' } }));
  });
});
