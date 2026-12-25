import { describe, expect, it } from 'vitest';

import { seatLayerPickerConfirmIdentity, seatLayerPickerTableCells } from '../src/picker/confirmCardIdentity';
import { seatLayerPickerSeatCardNames } from '../src/picker/confirmCardWords';
import { seatLayerPickerLocaleSources } from '../src/picker/strings.g';
import type { SelectedSeat } from '../src/types';

const words: Record<string, string> = {
  sectionWord: 'Section',
  rowWord: 'Row',
  seatWord: 'Seat',
  guestsWord: 'Guests',
  tableWord: 'Table',
};
const translate = (key: string, options?: { values?: Record<string, string> }): string => {
  if (key === 'seatIdentity') return options?.values?.parts ?? '';
  if (key === 'rowIdentity') return `Row ${options?.values?.row ?? ''}`;
  if (key === 'seatNumberIdentity') return `Seat ${options?.values?.seat ?? ''}`;
  return words[key] ?? key;
};

// The runtime sends a table booked as one with its name as the row and no seat number.
const table = (overrides: Partial<SelectedSeat> = {}): SelectedSeat => ({
  id: 't-2', label: 'T2', objectType: 'table', bookingMode: 'whole', capacity: 4,
  sectionLabel: 'Garden', rowLabel: 'T2', ...overrides,
});
const cells = (seat: SelectedSeat, inCart = false) =>
  seatLayerPickerTableCells(seat, translate, inCart)?.map((cell) => [cell.key, cell.value]);
/** The card's two lines. */
const card = (seat: SelectedSeat, inCart = false) => {
  const { place, title } = seatLayerPickerSeatCardNames({ strings: { translate: translate as never } }, [seat], { inCart });
  return [place, title];
};

describe('a table booked as one on the seat card', () => {
  it('names its guests and its name', () => {
    expect(cells(table())).toEqual([['Guests', '4'], ['Table', 'T2']]);
  });

  it('gives a party table its range of guests', () => {
    expect(cells(table({ bookingMode: 'variable', capacity: 4, minOccupancy: 2, maxOccupancy: 6 })))
      .toEqual([['Guests', '2–6'], ['Table', 'T2']]);
    expect(cells(table({ bookingMode: 'variable', minOccupancy: 4, maxOccupancy: 4 })))
      .toEqual([['Guests', '4'], ['Table', 'T2']]);
  });

  it('gives a party table in the cart the party it carries, not its range', () => {
    const party = table({ bookingMode: 'variable', capacity: 6, minOccupancy: 2, maxOccupancy: 6 });
    const inCart = (seat: SelectedSeat) => cells(seat, true);
    expect(inCart({ ...party, quantity: 3 })).toEqual([['Guests', '3'], ['Table', 'T2']]);
    expect(card({ ...party, quantity: 3 }, true)).toEqual(['Garden · Guests 3', 'Table T2']);
    // A count outside the range is no party the buyer chose: the range stays.
    expect(inCart({ ...party, quantity: 1 })).toEqual([['Guests', '2–6'], ['Table', 'T2']]);
    expect(inCart({ ...party, quantity: 9 })).toEqual([['Guests', '2–6'], ['Table', 'T2']]);
    // A whole table keeps its size whatever count it carries.
    expect(inCart(table({ quantity: 1 }))).toEqual([['Guests', '4'], ['Table', 'T2']]);
  });

  it('keeps the range before the buyer chooses, though the runtime sends the least as the count', () => {
    // At the first tap the runtime sends a party table with quantity = minOccupancy.
    const pending = table({ bookingMode: 'variable', capacity: 6, minOccupancy: 2, maxOccupancy: 6, quantity: 2 });
    expect(cells(pending)).toEqual([['Guests', '2–6'], ['Table', 'T2']]);
    expect(card(pending)).toEqual(['Garden · Guests 2–6', 'Table T2']);
    // The 3D caption never asks about a line in the cart.
    expect(seatLayerPickerConfirmIdentity(pending, undefined, translate)).toBe('Garden · Guests 2–6 · Table T2');
    expect(seatLayerPickerConfirmIdentity({ ...pending, quantity: 3 }, undefined, translate)).toBe('Garden · Guests 2–6 · Table T2');
  });

  it('keeps the table name where the chart named no section', () => {
    expect(card(table({ sectionLabel: undefined }))).toEqual(['Guests 4', 'Table T2']);
  });

  it('falls back to the display label for the name', () => {
    expect(cells(table({ rowLabel: undefined, displayLabel: 'Table two' })))
      .toEqual([['Guests', '4'], ['Table', 'Table two']]);
  });

  it('says the same on the card and in the 3D caption', () => {
    expect(card(table())).toEqual(['Garden · Guests 4', 'Table T2']);
    expect(seatLayerPickerConfirmIdentity(table(), undefined, translate)).toBe('Garden · Guests 4 · Table T2');
  });

  it('leaves a chair at a table, sold one by one, as a seat', () => {
    const chair: SelectedSeat = { id: 'c-1', label: 'T1-1', objectType: 'seat', sectionLabel: 'Garden', rowLabel: 'T1', seatNumber: '1' };
    expect([cells(chair), cells({ ...chair, objectType: 'table' })]).toEqual([undefined, undefined]);
    expect(seatLayerPickerConfirmIdentity(chair, undefined, translate)).toBe('Garden · Row T1 · Seat 1');
  });

  it('takes both words from the runtime in every language', () => {
    const missing = Object.entries(seatLayerPickerLocaleSources)
      .filter(([, words]) => !words().guestsWord || !words().tableWord)
      .map(([locale]) => locale);
    expect(missing).toEqual([]);
    expect(seatLayerPickerLocaleSources.de().guestsWord).toBe('Gäste');
    expect(seatLayerPickerLocaleSources.de().tableWord).toBe('Tisch');
  });
});
