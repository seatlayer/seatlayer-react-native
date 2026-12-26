import { describe, expect, it } from 'vitest';

import {
  seatLayerPickerConfirmIdentity, seatLayerPickerContrastRatio, seatLayerPickerReadableAccent,
} from '../src/picker/confirmCardIdentity';
import { seatLayerPickerSeatCardNames, seatLayerPickerSeatNumbers } from '../src/picker/confirmCardWords';
import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { seatLayerPickerLocaleSources } from '../src/picker/strings.g';
import type { SelectedSeat } from '../src/types';

const seat = (overrides: Partial<SelectedSeat> = {}): SelectedSeat => ({
  id: 'seat-a', label: 'inventory-a', objectType: 'seat', sectionLabel: 'Stalls', rowLabel: 'C', seatNumber: '12', ...overrides,
});
const scopeIn = (locale: string) => ({
  snapshot: { sections: [{ id: 'stalls', label: 'Stalls' }] }, strings: createSeatLayerPickerStringResolver({ locale }),
});
const names = (seats: SelectedSeat | readonly SelectedSeat[], options: Parameters<typeof seatLayerPickerSeatCardNames>[2] = { category: 'Gold' }, locale = 'en') =>
  seatLayerPickerSeatCardNames(scopeIn(locale), (Array.isArray(seats) ? seats : [seats]) as never, options);

describe('the two lines of a seat card', () => {
  it('say where the seat is, and what it is called', () => {
    expect(names(seat())).toEqual({ place: 'Stalls \u00b7 Gold', title: 'Row C, seat 12' });
  });

  it('say the ticket type of a seat in the cart, where there was one to choose', () => {
    const tiers = [{ id: 'adult', name: 'Adult', price: 60 }, { id: 'child', name: 'Child', price: 30 }];
    const ticket = seat({ tierId: 'child', tiers });
    expect(names(ticket, { category: 'Gold', inCart: true }).place).toBe('Stalls \u00b7 Gold \u00b7 Child');
    expect(names(ticket).place).toBe('Stalls \u00b7 Gold');
    const alone = seat({ tierId: 'adult', tiers: tiers.slice(0, 1) });
    expect(names(alone, { category: 'Gold', inCart: true }).place).toBe('Stalls \u00b7 Gold');
  });

  it('say the table of a chair that is sold on its own', () => {
    expect(names(seat({ objectType: 'table', rowLabel: '5' })).title).toBe('Table 5, seat 12');
  });

  it('leave out what the chart does not name', () => {
    expect(names(seat({ sectionLabel: '  ' }))).toEqual({ place: 'Gold', title: 'Row C, seat 12' });
    expect(names(seat({ sectionLabel: undefined }), {})).toEqual({ place: '', title: 'Row C, seat 12' });
    expect(names(seat({ rowLabel: undefined })).title).toBe('Seat 12');
    // A category that is called what the section is called is said once.
    expect(names(seat(), { category: 'stalls' }).place).toBe('Stalls');
  });

  it('take the name of the section off the row it repeats', () => {
    expect(names(seat({ sectionLabel: 'Stalls D', rowLabel: 'Stalls D C' })).title).toBe('Row C, seat 12');
  });

  it('use the chart\u2019s own word where a row is something else', () => {
    expect(names(seat({ displayType: 'Box', rowLabel: '4' })).title).toBe('Box 4, seat 12');
    expect(names(seat({ displayType: 'Row' })).title).toBe('Row C, seat 12');
  });

  it('call a booth, and a seat without a number, by its own name', () => {
    expect(names(seat({ objectType: 'booth', displayLabel: 'Booth 12', seatNumber: '12' })).title).toBe('Booth 12');
    expect(names(seat({ displayLabel: 'Sofa left', seatNumber: undefined })).title).toBe('Sofa left');
    expect(names({ id: 's', label: 'inventory-a', objectType: 'seat' }).title).toBe('inventory-a');
  });

  it('name several seats at once, whichever was pressed first', () => {
    const run = [4, 5, 3].map((number) => seat({ id: `s${number}`, seatNumber: String(number) }));
    expect(names(run).title).toBe('Row C, seats 3 to 5');
    expect(names(run.slice(0, 2)).title).toBe('Row C, seats 4 and 5');
    expect(names(run.map((one) => ({ ...one, rowLabel: undefined }))).title).toBe('Seats 3 to 5');
    expect(names(run.map((one) => ({ ...one, displayType: 'Box', rowLabel: '4' }))).title).toBe('Box 4, seats 3 to 5');
  });

  it('say it in the buyer\u2019s language, and never with an empty place in it', () => {
    expect(names(seat(), {}, 'de').title).toBe('Reihe C, Platz 12');
    for (const locale of Object.keys(seatLayerPickerLocaleSources)) {
      const said = [
        names(seat(), {}, locale).title, names(seat({ rowLabel: undefined }), {}, locale).title,
        names([seat({ seatNumber: '3' }), seat({ id: 'b', seatNumber: '4' })], {}, locale).title,
        names([seat({ displayType: 'Box', seatNumber: '3' }), seat({ id: 'b', displayType: 'Box', seatNumber: '4' })], {}, locale).title,
      ];
      for (const line of said) { expect(line, locale).not.toMatch(/[{}]|undefined/); expect(line, locale).toMatch(/3|12/); }
    }
  });
});

describe('the numbers of several seats', () => {
  const { translate } = createSeatLayerPickerStringResolver({ locale: 'en' });
  const said = (...numbers: string[]) => seatLayerPickerSeatNumbers(numbers, translate as never);

  it('are a range where the row counts in ones', () => {
    expect([said('3'), said('3', '4'), said('3', '4', '5'), said('10', '9', '11')]).toEqual(['3', '3 and 4', '3 to 5', '9 to 11']);
    expect(said('C', 'D', 'E')).toBe('C to E');
  });

  it('are a list where it does not', () => {
    expect(said('1', '3', '5')).toBe('1, 3, and 5');
    expect(said('1', '2', '4', '5')).toBe('1, 2, 4, and 5');
    // A number that counts nothing keeps the order of the row.
    expect(said('12b', '12a', '7')).toBe('12b, 12a, and 7');
  });
});

describe('the same place in one sentence, for the 3D view and the cart', () => {
  const { translate } = createSeatLayerPickerStringResolver({ locale: 'en' });
  it('carries section, row and seat in that order', () => {
    expect(seatLayerPickerConfirmIdentity(seat(), undefined, translate as never)).toBe('Stalls \u00b7 Row C \u00b7 Seat 12');
    expect(seatLayerPickerConfirmIdentity(seat({ sectionLabel: undefined }), undefined, translate as never)).toBe('Row C \u00b7 Seat 12');
  });
});

describe('the contrast of two colours', () => {
  it('measures the WCAG ratio', () => {
    expect(seatLayerPickerContrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(seatLayerPickerContrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});

describe('§3.8.7 the readable accent', () => {
  it('blends toward the ink until it clears 4.5:1 on both grounds', () => {
    const accent = '#9B8AFB';
    const surface = '#1A2234';
    const ground = '#22293C';
    const readable = seatLayerPickerReadableAccent(accent, surface, ground, '#EEF1F8');
    expect(seatLayerPickerContrastRatio(readable, surface)).toBeGreaterThanOrEqual(4.5);
    expect(seatLayerPickerContrastRatio(readable, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the accent itself where it already clears both', () => {
    expect(seatLayerPickerReadableAccent('#5B4B8A', '#FFFFFF', '#F6F7FB', '#172033')).toBe('#5B4B8A');
  });
});
