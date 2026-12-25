import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { SeatLayerPickerBesideSeat } from '../src/picker/besideSeat';
import { pickerColor } from '../src/picker/colors';
import { SeatLayerPickerSeatConfirmation } from '../src/picker/SeatLayerPickerSeatConfirmation';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import {
  mountElement, mountSeatCard, photograph, photographed, said, seatCardOf, seatCardPage, seatOf, styleOf, useSeatCardStage,
  type Raw, type SeatCardPageOptions,
} from './fixtures/seatCardStage';

const { size } = seatLayerPickerTokens;
const tiers = [{ id: 'adult', name: 'Adult', price: 40 }, { id: 'child', name: 'Child', price: 20 }];

useSeatCardStage();

/** The wide picker's card for a seat with everything the page may say about it. */
function wide(more: Raw = {}, options: SeatCardPageOptions = {}) {
  seatCardDouble.window = { width: 1200, height: 900, fontScale: 1 };
  return seatCardPage({
    features: ['tiers', 'seatView', 'venue3d'],
    seat: seatOf('seat-a', {
      price: 40, tierId: 'adult', tiers, accessibility: ['wheelchair'],
      commercial: { restrictedView: true, note: 'Obstructed stage edge' }, ...more,
    }),
    ...options,
  });
}
const mount = (props: Raw = {}) => mountSeatCard(props, SeatLayerPickerSeatConfirmation);

describe('the seat card of a wide picker', () => {
  it('names the seat, what to know about it, its ticket types and the ways to look', async () => {
    wide();
    const card = await mount();
    expect(card.words('seatLayerConfirmPlace')).toBe('Orchestra · Gold');
    expect(card.words('seatLayerConfirmTitle')).toBe('Row D, seat 3');
    // Each ticket type carries its own price.
    expect(card.words('seatLayerConfirmPrice')).toBe('$40');
    expect(card.words('seatLayerConfirmTiers')).toMatch(/Adult.*\$40.*Child.*\$20/);
    expect(card.words('seatLayerConfirmSeatNotes')).toContain('Obstructed stage edge');
    expect(card.one('seatLayerConfirm3dSquare').props).toMatchObject({ accessibilityLabel: 'Look around', accessibilityRole: 'button' });
  });

  it('sets the chosen ticket type before the seat is added, and names the seat in it', async () => {
    const page = wide(); const observed: unknown[] = [];
    const card = await mount({ onAction: (event: unknown) => { observed.push(event); } });
    const child = card.tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.accessibilityRole === 'radio')[1]!;
    await card.act(() => child.props.onPress());
    const sentence = card.one('seatLayerWideConfirmCard').props.accessibilityLabel as string;
    expect(sentence).toContain('$20');
    expect(sentence).not.toContain('$40');
    await card.press('seatLayerConfirmPrimary');
    expect(page.asked('tier')).toEqual([['tier', 'seat-a', 'child']]);
    expect(page.answered).toEqual({ confirmed: 1, cancelled: 0 });
    expect(observed).toMatchObject([{ action: 'confirm', seat: { id: 'seat-a', tierId: 'child', price: 20 } }]);
  });

  it('takes no answer from a card of a controller that was replaced', async () => {
    const page = wide();
    const card = await mount();
    const stale = [card.one('seatLayerConfirmCancel').props.onPress, card.one('seatLayerConfirmPrimary').props.onPress];
    page.set({ controller: { ...page.controller } });
    await card.draw();
    await card.act(() => { for (const press of stale) press(); });
    expect(page.answered).toEqual({ confirmed: 0, cancelled: 0 });
  });

  it('never shows the page’s own names for things', async () => {
    wide({ wheelchairSpaceType: 'wire-wheelchair-space' });
    const card = await mount();
    const text = JSON.stringify(card.tree.toJSON());
    for (const raw of ['"seat"', 'wire-wheelchair-space', 'access:wheelchair', 'label-seat-a', 'hideLimitedView']) {
      expect(text, raw).not.toContain(raw);
    }
    // The section is on one line of the card.
    expect(card.texts().filter((words) => words.includes('Orchestra'))).toHaveLength(1);
    wide({ objectType: 'booth' });
    expect(JSON.stringify((await mount()).tree.toJSON())).not.toContain('"booth"');
  });

  it('says what to know from the one list of notes, the organizer’s words with the note they explain', async () => {
    wide({ wheelchairSpaceType: 'no-seat' });
    const card = await mount();
    const notes = card.tree.root.findAll((node) => typeof node.type === 'string' && String(node.props.testID).startsWith('seatLayerConfirmSeatNote-'));
    expect(notes.map((node) => node.props.testID)).toEqual(['seatLayerConfirmSeatNote-wheelchair:no-seat', 'seatLayerConfirmSeatNote-mark:restrictedView']);
    expect(said(notes[1]!)).toContain('Obstructed stage edge');
  });

  it('draws the dot in the brand’s colour where the category’s is no colour', async () => {
    const page = wide({ commercial: undefined }, { snapshot: { categories: [{ key: 'gold', label: 'Gold', color: '#not-a-colour', price: 40 }] } });
    const card = await mount();
    expect(JSON.stringify(card.tree.toJSON())).not.toContain('#not-a-colour');
    expect(card.style('seatLayerConfirmDot').backgroundColor).toBe(pickerColor(page.theme.accent, ''));
  });

  it('is at most as wide as the design says, and as high as the window lets it, and scrolls inside', async () => {
    wide();
    const card = await mount();
    expect(card.style('seatLayerWideConfirmCardSurface').maxWidth).toBe(330);
    expect(card.style('seatLayerWideConfirmCard').maxHeight).toBe(648);
    const list = card.tree.root.findByType('ScrollView' as never);
    const inList = (testID: string) => list.findAll((node) => node.props.testID === testID).length > 0;
    expect(['seatLayerConfirmTitle', 'seatLayerConfirmSeatNotes', 'seatLayerConfirmTiers'].map(inList)).toEqual([true, true, true]);
    // The way out and the answers never scroll away.
    for (const fixed of ['seatLayerConfirmCancel', 'seatConfirmationAnswers']) {
      expect(card.has(fixed), fixed).toBe(true);
      expect(inList(fixed), fixed).toBe(false);
    }
  });

  it('has a lower view than a phone’s card, with the way to look on it', async () => {
    wide(photographed, { thumbnails: true, photo: photograph });
    const seen = await mount();
    expect(seen.style('seatLayerConfirmViewFrame').height).toBe(size.confirmViewWideHeight);
    expect(size.confirmViewWideHeight).toBeLessThan(size.confirmPhotoHeight);
    // The way to look stands on the picture then, and the answer has the row to itself.
    const pressed = (card: typeof seen) => card.one('seatConfirmationAnswers').findAll((node) => (node.type as unknown) === 'Pressable').map(said);
    expect(pressed(seen)).toEqual(['Add seat']);
    wide();
    expect(pressed(await mount())).toEqual(['Look around', 'Add seat']);
  });

  it('does not follow a finger, and moves no phone', async () => {
    const page = wide();
    const card = await mount();
    const shell = card.one('seatLayerWideConfirmCard').props;
    for (const responder of ['onStartShouldSetResponderCapture', 'onMoveShouldSetResponderCapture', 'onResponderMove']) expect(shell[responder], responder).toBeUndefined();
    await card.press('seatLayerConfirmPrimary');
    expect(page.answered.confirmed).toBe(1);
    expect(page.cues).toEqual([]);
  });
});

describe('beside its seat', () => {
  it('takes the room between the seat and the map’s edge, and leaves the map’s own touches alone', async () => {
    wide();
    const element = () => React.createElement(SeatLayerPickerBesideSeat, { at: { x: 600, y: 500 }, seatId: 'seat-a', children: React.createElement(SeatLayerPickerSeatConfirmation) });
    const card = seatCardOf(await mountElement(element()), element);
    await card.lay('seatLayerBesideSeat', { width: 1200, height: 800 });
    const place = card.one('seatLayerBesideSeat').children[0] as ReturnType<typeof card.one>;
    await card.act(() => place.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 330, height: 300 } } }));
    expect(styleOf(card.one('seatLayerBesideSeat').children[0] as never)).toMatchObject({
      left: 600 - 330 / 2, top: 500 - size.confirmCardWideSeatGap - 300,
    });
    expect(card.style('seatLayerWideConfirmCard').maxHeight).toBe(500 - size.confirmCardWideSeatGap - size.confirmCardTopInset);
    expect(card.one('seatLayerBesideSeat').props.pointerEvents).toBe('box-none');
    expect(card.one('seatLayerWideConfirmCard').props.pointerEvents).toBe('box-none');
  });
});
