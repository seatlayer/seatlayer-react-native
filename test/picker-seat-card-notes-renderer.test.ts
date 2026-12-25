import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { seatLayerPickerPicturePlate, seatLayerPickerPlateInk } from '../src/picker/confirmCardTheme';
import { blendSeatLayerPickerColor } from '../src/picker/colors';
import { seatLayerPickerSeatNotePalette, seatLayerPickerSeatNoteToneColors } from '../src/picker/seatNotes';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { mountSeatCard, said, seatCardPage, seatOf, styleOf, useSeatCardStage } from './fixtures/seatCardStage';

const { size } = seatLayerPickerTokens;
const noted = seatOf('seat-a', {
  accessibility: ['hearing', 'wheelchair'], aisle: true, boothType: 'corner', entrance: 'Gate B', wheelchairSpaceType: 'no-seat',
  commercial: { restrictedView: true, obstructedView: true, premium: true, note: 'Pillar at the aisle end.' },
});
const keys = [
  'booth:corner', 'access:hearing', 'wheelchair:no-seat', 'place:aisle', 'mark:restrictedView', 'mark:obstructedView', 'mark:premium', 'place:entrance',
];
const noteID = (key: string) => `seatLayerConfirmSeatNote-${key}`;

useSeatCardStage();

describe('the notes on the seat card', () => {
  it('are one for each attribute of the seat, in the one fixed order', async () => {
    seatCardPage({ seat: noted });
    const card = await mountSeatCard();
    const drawn = card.one('seatLayerConfirmSeatNotes').findAll((node) => typeof node.type === 'string' && String(node.props.testID).startsWith(noteID('')));
    expect(drawn.map((node) => node.props.testID)).toEqual(keys.map(noteID));
    expect(drawn.map((node) => node.findAll((item) => (item.type as unknown) === 'Text').map(said))).toEqual([
      ['Corner booth · 2 open sides'], ['Assistive listening'], ['Empty wheelchair space'], ['Aisle seat'],
      // The organizer's sentence explains the first mark, and is no row of its own.
      ['Restricted view', 'Pillar at the aisle end.'], ['Obstructed view'], ['Premium seat'], ['Entrance: Gate B'],
    ]);
  });

  it('stand in quiet boxes where the buyer has to know them, and in plain lines where they say where the seat is', async () => {
    const page = seatCardPage({ seat: noted });
    const card = await mountSeatCard();
    const palette = seatLayerPickerSeatNotePalette(page.theme as never, 'light');
    for (const key of keys) {
      const row = card.one(noteID(key));
      const plain = key.startsWith('place:') || key.startsWith('booth:');
      expect(styleOf(row).backgroundColor, key).toBe(plain ? undefined : seatLayerPickerSeatNoteToneColors(palette, 'access').ground);
      // One stop for a screen reader, whole.
      expect(row.props.accessible, key).toBe(true);
    }
    expect(card.one(noteID('mark:restrictedView')).props.accessibilityLabel).toBe('Restricted view. Pillar at the aisle end.');
  });

  it('wear the shared drawings, in amber and gold where they warn and where they praise', async () => {
    const page = seatCardPage({ seat: noted });
    const card = await mountSeatCard();
    const icon = (name: string) => card.tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === `seatLayerSeatIcon-${name}`)[0]!;
    expect(styleOf(icon('restrictedView')).tintColor).toBe(page.theme.warnText);
    expect(styleOf(icon('premium')).tintColor).toBe(page.theme.premiumText);
    for (const name of ['booth', 'hearing', 'wheelchair', 'aisle', 'entrance']) {
      expect(styleOf(icon(name))).toMatchObject({ height: size.confirmNoteIconSize, width: size.confirmNoteIconSize });
    }
  });

  it('draw no block at all for a seat with nothing marked on it', async () => {
    seatCardPage();
    expect((await mountSeatCard()).has('seatLayerConfirmSeatNotes')).toBe(false);
  });
});

describe('every word on the card can be read, in both themes', () => {
  it.each(['light', 'dark'] as const)('4.5:1 on what it stands on, in %s', async (theme) => {
    const page = seatCardPage({
      theme, together: true, features: ['tiers', 'venue3d'], map: { buyerView: 'venue3d' }, thumbnails: true,
      seat: { ...noted, tierId: 'adult', tiers: [
        { id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20, buyerMessage: 'Up to 14 years' },
      ], seatViewConfidence: { headline: 'Built from the venue plan', reality: 'Modelled', limitations: [] } },
      snapshot: { together: { seatId: 'seat-a', seatIds: ['seat-a'], most: 4 } },
    });
    const card = await mountSeatCard({ onSeatConfidence: () => undefined, seatCard: { text: () => ['Doors at seven', 'Bags are checked.'] } });
    const seen: string[] = [];
    for (const node of card.tree.root.findAll((item) => (item.type as unknown) === 'Text')) {
      let ground: string | undefined;
      for (let at = node.parent; at !== null && ground === undefined; at = at.parent) {
        if (at.props.testID === 'seatlayer-cart-ruler') break;
        if (typeof at.type === 'string') ground = styleOf(at).backgroundColor;
      }
      if (ground === undefined) continue;
      const on = blendSeatLayerPickerColor(ground, page.theme.surface, 1, ground);
      seen.push(said(node));
      expect(seatLayerPickerContrastRatio(styleOf(node).color, on), said(node)).toBeGreaterThanOrEqual(4.5);
    }
    expect(seen).toEqual(expect.arrayContaining(['Row D, seat 3', 'Pillar at the aisle end.', 'Up to 14 years', 'Modelled', 'Passport', 'Bags are checked.', 'Seats together', 'Add seat']));
  });

  it('and white on the plate of a picture, whatever the picture is', () => {
    // The worst there is behind it: a white photograph.
    const alpha = Number(/([\d.]+)\)$/.exec(seatLayerPickerPicturePlate)![1]);
    const ground = blendSeatLayerPickerColor('#0F1117', '#FFFFFF', alpha, '#FFFFFF');
    expect(seatLayerPickerContrastRatio(seatLayerPickerPlateInk, ground)).toBeGreaterThanOrEqual(4.5);
  });
});
