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
const cells = (seat: SelectedSeat) =>
  seatLayerPickerTableCells(seat, translate)?.map((cell) => [cell.key, cell.value]);
/** The card's two lines. Its guests have a line of their own there. */
const card = (seat: SelectedSeat, category?: string) => {
  const { place, title } = seatLayerPickerSeatCardNames({ strings: { translate: translate as never } }, [seat], { category });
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

  it('keeps the range whatever count the runtime sends with it', () => {
    // At the first tap the runtime sends a party table with quantity = minOccupancy.
    const pending = table({ bookingMode: 'variable', capacity: 6, minOccupancy: 2, maxOccupancy: 6, quantity: 2 });
    expect(cells(pending)).toEqual([['Guests', '2–6'], ['Table', 'T2']]);
    expect(card(pending)).toEqual(['Garden', 'Table T2']);
    expect(seatLayerPickerConfirmIdentity(pending, undefined, translate)).toBe('Garden · Guests 2–6 · Table T2');
    expect(seatLayerPickerConfirmIdentity({ ...pending, quantity: 3 }, undefined, translate)).toBe('Garden · Guests 2–6 · Table T2');
  });

  it('keeps the table name where the chart named no section', () => {
    expect(card(table({ sectionLabel: undefined }))).toEqual(['', 'Table T2']);
  });

  it('falls back to the display label for the name', () => {
    expect(cells(table({ rowLabel: undefined, displayLabel: 'Table two' })))
      .toEqual([['Guests', '4'], ['Table', 'Table two']]);
  });

  it('says its place and its category on the card, and its guests in the 3D caption', () => {
    expect(card(table(), 'VIP')).toEqual(['Garden · VIP', 'Table T2']);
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
