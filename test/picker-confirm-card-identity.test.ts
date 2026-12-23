import { describe, expect, it } from 'vitest';

import {
  seatLayerPickerConfirmAnswerLayout,
  seatLayerPickerConfirmCardSentence,
  seatLayerPickerConfirmIdentityCells,
  seatLayerPickerConfirmMissingValue,
  seatLayerPickerConfirmPlace,
  seatLayerPickerContrastRatio,
  seatLayerPickerReadableAccent,
} from '../src/picker/confirmCardIdentity';
import type { SelectedSeat } from '../src/types';

const words: Record<string, string> = {
  sectionWord: 'Section',
  rowWord: 'Row',
  seatWord: 'Seat',
  placeWord: 'Place',
};
const translate = (key: string, options?: { values?: Record<string, string> }): string =>
  key === 'seatIdentity' ? options?.values?.parts ?? '' : words[key] ?? key;

const seat = (overrides: Partial<SelectedSeat> = {}): SelectedSeat => ({
  id: 'seat-a', label: 'inventory-a', sectionLabel: '209', rowLabel: 'C', seatNumber: '12', ...overrides,
});

describe('§3.8.3 the facts of a place', () => {
  it('names three facts by the chart’s own words', () => {
    expect(seatLayerPickerConfirmIdentityCells(seat(), undefined, translate)).toEqual([
      { key: 'Section', value: '209' },
      { key: 'Row', value: 'C' },
      { key: 'Seat', value: '12' },
    ]);
  });

  it('names two where the chart named no section', () => {
    const cells = seatLayerPickerConfirmIdentityCells(seat({ sectionLabel: '  ' }), undefined, translate);
    expect(cells.map((cell) => cell.key)).toEqual(['Row', 'Seat']);
  });

  it('strips the section prefix from the row it prints', () => {
    const cells = seatLayerPickerConfirmIdentityCells(
      seat({ sectionLabel: 'Stalls D', rowLabel: 'Stalls D C' }), undefined, translate,
    );
    expect(cells[1]).toEqual({ key: 'Row', value: 'C' });
  });

  it('says the place in two halves: the section, and the row with the seat', () => {
    expect(seatLayerPickerConfirmPlace(seat({ sectionLabel: 'Stalls D' }), undefined, translate))
      .toEqual({ section: 'Stalls D', place: 'Row C · Seat 12' });
    expect(seatLayerPickerConfirmPlace(seat({ sectionLabel: undefined }), undefined, translate))
      .toEqual({ section: '', place: 'Row C · Seat 12' });
    expect(seatLayerPickerConfirmPlace(seat({ objectType: 'table', bookingMode: 'whole', capacity: 4, rowLabel: 'T2', seatNumber: undefined }), undefined, translate))
      .toEqual({ section: '209', place: 'guestsWord 4 · tableWord T2' });
  });

  it('takes a word written in capitals for a heading in its normal case', () => {
    const french = (key: string) => key === 'seatWord' ? 'PLACE' : 'Rang';
    expect(seatLayerPickerConfirmPlace(seat(), undefined, french).place).toBe('Rang C · Place 12');
  });

  it('follows the object’s own row word and calls a booth place a place', () => {
    const cells = seatLayerPickerConfirmIdentityCells(
      seat({ displayType: 'Table', objectType: 'booth' }), undefined, translate,
    );
    expect(cells[1]?.key).toBe('Table');
    expect(cells[2]?.key).toBe('Place');
  });

  it('prints an em dash where the present cell names nothing', () => {
    const cells = seatLayerPickerConfirmIdentityCells(
      { id: 's', label: '   ', sectionLabel: '209' } as SelectedSeat, undefined, translate,
    );
    expect(cells[cells.length - 1]?.value).toBe(seatLayerPickerConfirmMissingValue);
    expect(seatLayerPickerConfirmMissingValue).toBe('—');
  });
});

describe('§3.8.6 the identity reads as one sentence', () => {
  it('carries section, row, seat, category and price in that order', () => {
    expect(seatLayerPickerConfirmCardSentence(seat(), undefined, translate, ['Gold', '$42']))
      .toBe('209 · Row C · Seat 12 · Gold · $42');
  });

  it('drops an absent extra rather than printing an empty separator', () => {
    expect(seatLayerPickerConfirmCardSentence(seat(), undefined, translate, [undefined, '  ']))
      .toBe('209 · Row C · Seat 12');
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

describe('the seat card’s answers at any text size', () => {
  // A 390-point phone: the card is 330 wide and the row 308 inside it.
  const row = { available: 308, side: 44, squares: 1 };

  it('keeps the words of the middle answer while the primary answer draws whole', () => {
    // 308 - 52 - 109 - 8 = 139, and 92 + 47 = 139.
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: 109, primaryLabel: 92 })).toEqual({ stacked: false, words: true });
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: 109, primaryLabel: 92.1 })).toEqual({ stacked: false, words: false });
  });

  it('lets the primary word shrink to 70% before the answers stack', () => {
    // 308 - 52 - 52 = 204, and 224 x 0.7 + 47 = 203.8.
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: 109, primaryLabel: 224 })).toEqual({ stacked: false, words: false });
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: 109, primaryLabel: 225 })).toEqual({ stacked: true, words: true });
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: 260, primaryLabel: 225 })).toEqual({ stacked: true, words: false });
  });

  it('has more room with no middle answer, and less with a second square', () => {
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: undefined, primaryLabel: 298 }).stacked).toBe(false);
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, action: undefined, primaryLabel: 299 }).stacked).toBe(true);
    expect(seatLayerPickerConfirmAnswerLayout({ ...row, squares: 2, action: 109, primaryLabel: 92 })).toEqual({ stacked: false, words: false });
  });
});
