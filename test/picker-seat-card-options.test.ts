import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { resolveSeatLayerPickerOptions } from '../src/picker/options';
import { resolveSeatLayerSeatCardOptions, seatLayerSeatCardWords } from '../src/picker/seatCardOptions';
import { mountSeatCard, seatCardPage, seatOf, useSeatCardStage } from './fixtures/seatCardStage';

const everything = { showCategory: true, showEntrance: true, showPrice: true, showSeatsTogether: true, showView: true };

useSeatCardStage();

describe('what an app says about the seat card', () => {
  it('shows everything it knows where the app says nothing', () => {
    expect(resolveSeatLayerSeatCardOptions()).toEqual(everything);
    expect(resolveSeatLayerPickerOptions({}).seatCard).toEqual(everything);
  });

  it('is taken from the picker’s options, one by one, and anything that is no answer is left out', () => {
    const text = () => ['Doors at seven'];
    expect(resolveSeatLayerPickerOptions({ seatCard: { showPrice: false, text } }).seatCard).toEqual({ ...everything, showPrice: false, text });
    expect(resolveSeatLayerSeatCardOptions({ showView: 'no', text: 'words' } as never)).toEqual(everything);
    expect(resolveSeatLayerSeatCardOptions(null)).toEqual(everything);
    const trap = Object.defineProperty({}, 'showView', { get: () => { throw new Error('no'); } });
    expect(resolveSeatLayerSeatCardOptions(trap)).toEqual(everything);
  });

  it('leaves the price out, of the seat and of its ticket types', async () => {
    seatCardPage({ features: ['tiers'], seat: seatOf('seat-a', { tierId: 'adult', tiers: [{ id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 }] }) });
    const card = await mountSeatCard({ seatCard: { showPrice: false } });
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', 'Adult', 'Child', 'Add seat']);
    expect(card.one('seatLayerConfirmCard').props.accessibilityLabel).not.toContain('$');
  });

  it('leaves the category out, with its dot', async () => {
    seatCardPage();
    const card = await mountSeatCard({ seatCard: { showCategory: false } });
    expect(card.texts()).toEqual(['Orchestra', 'Row D, seat 3', '$42', 'Add seat']);
    expect(card.has('seatLayerConfirmDot')).toBe(false);
  });

  it('leaves the way in out, and keeps the aisle', async () => {
    seatCardPage({ seat: seatOf('seat-a', { aisle: true, entrance: 'Gate B' }) });
    expect((await mountSeatCard()).texts()).toContain('Entrance: Gate B');
    const card = await mountSeatCard({ seatCard: { showEntrance: false } });
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'Aisle seat', 'Add seat']);
  });
});

describe('the app’s own words on the card', () => {
  const words = (said: unknown) => seatLayerSeatCardWords(resolveSeatLayerSeatCardOptions({ text: () => said as never }), seatOf('seat-a') as never, 'add');

  it('are two lines in a box of their own, for the seat and for what is asked', async () => {
    const page = seatCardPage();
    const text = vi.fn((seat: { seatNumber?: string }, mode: string) => [`Seat ${seat.seatNumber} to ${mode}`, 'Bags are checked.']);
    const card = await mountSeatCard({ seatCard: { text } });
    expect(card.words('seatLayerConfirmOwnWords')).toBe('Seat 3 to addBags are checked.');
    page.set({ pendingSeat: null });
    await card.draw();
    await card.act(() => page.retap());
    expect(card.words('seatLayerConfirmOwnWords')).toBe('Seat 3 to removeBags are checked.');
  });

  it('are cut where the card has no room for more: after two lines, and after 160 letters', () => {
    expect(words(['one', ' ', 'two', 'three'])).toEqual(['one', 'two']);
    const [long] = words(['a'.repeat(300)]);
    expect(Array.from(long!)).toHaveLength(160);
    expect(long!.endsWith('…')).toBe(true);
    expect(words(['😀'.repeat(160)])).toEqual(['😀'.repeat(160)]);
  });

  it('are none where the app has nothing to say, or says it wrongly', async () => {
    for (const said of [undefined, null, [], ['  '], 'words', [1, {}]]) expect(words(said)).toEqual([]);
    seatCardPage();
    const card = await mountSeatCard({ seatCard: { text: () => { throw new Error('no'); } } });
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'Add seat']);
    expect(card.has('seatLayerConfirmOwnWords')).toBe(false);
  });
});
