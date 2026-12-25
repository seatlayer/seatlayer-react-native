import { describe, expect, it, vi } from 'vitest';

// The row model is pure; the glyph module it is checked against is a component
// file, so React Native is stubbed rather than parsed.
vi.mock('react-native', () => ({ Image: 'Image' }));

import {
  seatLayerPickerSeatNoteAccessLabel, seatLayerPickerSeatNoteSpoken,
  seatLayerPickerSeatNotePalette, seatLayerPickerSeatNoteRows,
  seatLayerPickerSeatNoteToneColors, seatLayerPickerSeatNotes,
  type SeatLayerPickerSeatNoteTone,
} from '../src/picker/seatNotes';
import { seatLayerPickerHasSeatIcon } from '../src/picker/seatIcons';
import { parseSeatLayerPickerColor } from '../src/picker/colors';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { createSeatLayerPickerStringResolver } from '../src/picker/locale';

const strings = createSeatLayerPickerStringResolver();

describe('seat notes — one row model', () => {
  it('lists every attribute the seat carries, in the one fixed order', () => {
    const rows = seatLayerPickerSeatNotes({
      accessibility: ['hearing', 'companion'],
      wheelchairSpaceType: 'no-seat',
      commercial: { restrictedView: true, obstructedView: true, premium: true },
    }, strings);
    expect(rows.map((row) => row.key)).toEqual([
      'access:hearing', 'access:companion', 'wheelchair:no-seat',
      'mark:restrictedView', 'mark:obstructedView', 'mark:premium',
    ]);
    expect(rows.map((row) => row.tone)).toEqual([
      'access', 'access', 'access', 'warn', 'warn', 'premium',
    ]);
  });

  it('keeps restricted and obstructed as SEPARATE rows', () => {
    const rows = seatLayerPickerSeatNotes({ commercial: { restrictedView: true, obstructedView: true } }, strings);
    expect(rows.map((row) => row.title)).toEqual(['Restricted view', 'Obstructed view']);
  });

  it('gives a wheelchair accommodation with a provision the PROVISION row only', () => {
    const noSeat = seatLayerPickerSeatNotes({ accessibility: ['wheelchair'], wheelchairSpaceType: 'no-seat' }, strings);
    expect(noSeat.map((row) => row.key)).toEqual(['wheelchair:no-seat']);
    expect(noSeat[0]?.title).toBe('Empty wheelchair space');
    const present = seatLayerPickerSeatNotes({ accessibility: ['wheelchair'], wheelchairSpaceType: 'seat-present' }, strings);
    expect(present.map((row) => row.key)).toEqual(['wheelchair:seat-present']);
    expect(present[0]?.title).toBe('Accessible physical seat');
    const bare = seatLayerPickerSeatNotes({ accessibility: ['wheelchair'] }, strings);
    expect(bare.map((row) => row.key)).toEqual(['access:wheelchair']);
    expect(bare[0]?.title).toBe('Wheelchair space');
  });

  it('attaches the organizer sentence to the first selling mark, or gives it a row', () => {
    const explained = seatLayerPickerSeatNotes({
      commercial: { restrictedView: true, premium: true, note: 'Pillar at the aisle end.' },
    }, strings);
    expect(explained[0]?.key).toBe('mark:restrictedView');
    expect(explained[0]?.note).toBe('Pillar at the aisle end.');
    expect(explained[1]?.note).toBeUndefined();
    const alone = seatLayerPickerSeatNotes({
      accessibility: ['hearing'], commercial: { note: 'Ask an usher for the receiver.' },
    }, strings);
    expect(alone.map((row) => row.key)).toEqual(['access:hearing', 'note']);
    expect(alone[1]?.title).toBe('Organizer note');
    expect(alone[1]?.tone).toBe('note');
  });

  it('drops a key this build has no name for rather than printing it raw', () => {
    const rows = seatLayerPickerSeatNotes({ accessibility: ['telepathy', 'step-free'] }, strings);
    expect(rows.map((row) => row.key)).toEqual(['access:step-free']);
    expect(seatLayerPickerSeatNoteAccessLabel('telepathy', strings)).toBeUndefined();
  });

  it('names all twelve accommodations and draws each of them', () => {
    const keys = [
      'wheelchair', 'companion', 'semi-ambulatory', 'designated-aisle', 'step-free', 'hearing',
      'cart', 'sign-language', 'low-vision', 'sensory-friendly', 'plus-size', 'lift-armrest',
    ];
    for (const key of keys) {
      expect(seatLayerPickerSeatNoteAccessLabel(key, strings), key).toBeTypeOf('string');
      expect(seatLayerPickerHasSeatIcon(key), key).toBe(true);
    }
    expect(seatLayerPickerSeatNoteAccessLabel('wheelchair', strings)).toBe('Wheelchair space');
    // The accommodation names come from the runtime's own dictionary, so a
    // localized picker says them in the buyer's language.
    const french = createSeatLayerPickerStringResolver({ locale: 'fr' });
    expect(seatLayerPickerSeatNoteAccessLabel('wheelchair', french)).not.toBe('Wheelchair space');
  });

  it('produces the same list twice for the same attributes', () => {
    const seat = { accessibility: ['companion'], commercial: { premium: true, note: 'Wide arm.' } };
    expect(seatLayerPickerSeatNotes(seat, strings)).toEqual(seatLayerPickerSeatNotes(seat, strings));
    expect(seatLayerPickerSeatNoteRows({ strings })).toEqual([]);
  });

  it('draws every row with a glyph the shared set actually has', () => {
    const rows = seatLayerPickerSeatNotes({
      accessibility: ['low-vision'], wheelchairSpaceType: 'seat-present',
      commercial: { restrictedView: true, obstructedView: true, premium: true, note: '' },
    }, strings);
    for (const row of rows) expect(seatLayerPickerHasSeatIcon(row.iconKey), row.key).toBe(true);
    expect(seatLayerPickerHasSeatIcon('note')).toBe(true);
  });
});

describe('where a seat is', () => {
  it('names the kind of booth first, the aisle after what the seat provides, and the way in last', () => {
    const rows = seatLayerPickerSeatNotes({
      accessibility: ['hearing'], aisle: true, boothType: 'corner', entrance: ' Gate B ',
      commercial: { restrictedView: true, note: 'Behind a pillar.' },
    }, strings);
    expect(rows.map((row) => [row.key, row.tone])).toEqual([
      ['booth:corner', 'place'], ['access:hearing', 'access'], ['place:aisle', 'place'],
      ['mark:restrictedView', 'warn'], ['place:entrance', 'place'],
    ]);
    expect(rows.map((row) => row.title)).toEqual(['Corner booth · 2 open sides', 'Assistive listening', 'Aisle seat', 'Restricted view', 'Entrance']);
    expect(rows[4]?.note).toBe('Gate B');
    expect(seatLayerPickerSeatNoteSpoken(rows[4]!)).toBe('Entrance: Gate B');
  });

  it('draws each of the four kinds of booth, and names no other', () => {
    const titles = ['inline', 'corner', 'peninsula', 'island'].map((boothType) => seatLayerPickerSeatNotes({ boothType }, strings)[0]?.title);
    expect(new Set(titles).size).toBe(4);
    expect(titles.every((title) => typeof title === 'string' && title.length > 0)).toBe(true);
    for (const boothType of ['round', 'constructor', '']) expect(seatLayerPickerSeatNotes({ boothType }, strings)).toEqual([]);
  });

  it('says nothing of a seat that is not at an aisle, or whose way in has no name', () => {
    expect(seatLayerPickerSeatNotes({ aisle: false, entrance: '  ' }, strings)).toEqual([]);
  });

  it('leaves the way in out where the app asks for that', () => {
    const seat = { aisle: true, entrance: 'Gate B' };
    expect(seatLayerPickerSeatNotes(seat, strings, { showEntrance: false }).map((row) => row.key)).toEqual(['place:aisle']);
  });
});

describe('every note is read on the box it stands on, in both themes', () => {
  for (const mode of ['light', 'dark'] as const) {
    const colors = seatLayerPickerTokens.color[mode];
    const palette = seatLayerPickerSeatNotePalette(colors, mode);
    for (const tone of ['access', 'warn', 'premium', 'note'] as SeatLayerPickerSeatNoteTone[]) {
      it(`${tone} in ${mode}`, () => {
        const painted = seatLayerPickerSeatNoteToneColors(palette, tone);
        // Measured on the box, which is a little darker than the card it is on.
        expect(painted.ground).not.toBe(colors.surface);
        expect(contrast(painted.ink, painted.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(painted.bodyInk, painted.ground)).toBeGreaterThanOrEqual(4.5);
        // A drawing beside words needs less.
        expect(contrast(painted.iconInk, painted.ground)).toBeGreaterThanOrEqual(3);
      });
    }
    it(`takes the amber and the gold of ${mode} for the drawings alone`, () => {
      const [warn, premium, access] = (['warn', 'premium', 'access'] as const).map((tone) => seatLayerPickerSeatNoteToneColors(palette, tone));
      expect([warn!.iconInk, premium!.iconInk]).toEqual([colors.warnText, colors.premiumText]);
      // One quiet box for all of them, and the text's own ink on it.
      expect(new Set([warn!.ground, premium!.ground, access!.ground]).size).toBe(1);
      expect([warn!.ink, premium!.ink, access!.ink]).toEqual([colors.text, colors.text, colors.text]);
    });
  }
});

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string): number {
  const parsed = parseSeatLayerPickerColor(color);
  if (parsed === undefined) throw new Error(`unreadable colour: ${color}`);
  return 0.2126 * channel(parsed.red) + 0.7152 * channel(parsed.green) + 0.0722 * channel(parsed.blue);
}

function contrast(foreground: string, background: string): number {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

describe('the note roles are THEME roles', () => {
  it('lets a host brand all four, and falls back to the mode for each', () => {
    const light = seatLayerPickerTokens.color.light;
    // A branded picker with two amber schemes in one card is what reading
    // these off the tokens regardless produced.
    const branded = seatLayerPickerSeatNotePalette({
      ...light, warning: '#123456', warnText: '#654321',
      premium: '#abcdef', premiumText: '#fedcba',
    }, 'light');
    expect(branded).toMatchObject({
      warning: '#123456', warnText: '#654321',
      premium: '#abcdef', premiumText: '#fedcba',
    });
    // Each falls back on its own: a host branding the ground alone still gets
    // an ink that reads on the mode's wash.
    const partial = seatLayerPickerSeatNotePalette({ ...light, warning: '#123456' }, 'light');
    expect(partial.warning).toBe('#123456');
    expect(partial.warnText).toBe(light.warnText);
    expect(partial.premium).toBe(light.premium);
  });
});
