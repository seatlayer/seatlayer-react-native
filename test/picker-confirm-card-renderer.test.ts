import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { SeatLayerPickerOutsideAnswerContext } from '../src/picker/promptOutside';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import {
  mountElement, mountSeatCard, photographed, seatCardOf, seatCardPage, seatOf, styleOf, useSeatCardStage, type Raw,
} from './fixtures/seatCardStage';

const { size, type } = seatLayerPickerTokens;
const tiers = [{ id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 }];

const last = <Item,>(list: readonly Item[]): Item => list[list.length - 1]!;

useSeatCardStage();

describe('pulling the card down', () => {
  const touch = (pageY: number, timestamp: number, pageX = 100, fingers = 1) =>
    ({ nativeEvent: { pageX, pageY, timestamp, touches: Array.from({ length: fingers }, () => ({})) } });
  type Card = Awaited<ReturnType<typeof mountSeatCard>>;
  const box = (card: Card) => card.one('seatLayerConfirmCard').props;
  /** How far the finger has the card under its place. */
  const pulled = (card: Card) => last(card.style('seatLayerConfirmCard').transform as { translateY: { value: number } }[]).translateY.value;
  /** One finger along `path`, let go `rest` milliseconds after its last move. */
  const pull = (card: Card, path: readonly (readonly [number, number])[], rest = 10) => card.act(() => {
    const [from, to] = [path[0]!, path[path.length - 1]!];
    const view = box(card);
    expect(view.onStartShouldSetResponderCapture(touch(from[0], from[1]))).toBe(false);
    expect(view.onMoveShouldSetResponder(touch(path[1]![0], path[1]![1]))).toBe(true);
    for (const [y, time] of path.slice(1)) view.onResponderMove(touch(y, time));
    view.onResponderRelease(touch(to[0], to[1] + rest));
  });

  it('gives the seat back past a comfortable distance, once', async () => {
    const page = seatCardPage();
    const actions: string[] = [];
    const card = await mountSeatCard({ onAction: (event: { action: string }) => actions.push(event.action) });
    await pull(card, [[600, 0], [630, 200], [680, 500]], 300);
    expect(page.answered).toEqual({ confirmed: 0, cancelled: 1 });
    expect(actions).toEqual(['cancel']);
    expect(card.up).toBe(false);
  });

  it('gives the seat back for a quick flick, however short', async () => {
    const page = seatCardPage();
    await pull(await mountSeatCard(), [[600, 0], [612, 12], [630, 28]]);
    expect(page.answered.cancelled).toBe(1);
  });

  it('goes back to its place after a short, slow pull, or a finger that rested', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    await card.act(() => {
      box(card).onStartShouldSetResponderCapture(touch(600, 0));
      box(card).onResponderMove(touch(640, 300));
    });
    expect(pulled(card)).toBe(40);
    await card.act(() => box(card).onResponderRelease(touch(640, 320)));
    await pull(card, [[600, 0], [640, 30]], 400);
    expect(pulled(card)).toBe(0);
    expect(page.answered.cancelled).toBe(0);
  });

  it('leaves a sideways move, an upward one, a small one and a second finger alone', async () => {
    seatCardPage();
    const view = box(await mountSeatCard());
    view.onStartShouldSetResponderCapture(touch(600, 0));
    expect([touch(620, 10, 140), touch(560, 10), touch(605, 10), touch(640, 10, 100, 2)].map((move) => view.onMoveShouldSetResponder(move)))
      .toEqual([false, false, false, false]);
  });

  it('goes back to its place when the Cancel is refused', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    page.set({ cancelPending: async () => false });
    await card.draw();
    await pull(card, [[600, 0], [690, 400]]);
    expect(card.up).toBe(true);
    expect(pulled(card)).toBe(0);
  });

  it('keeps the seat in the cart where the card asks to remove it', async () => {
    const page = seatCardPage();
    page.set({ pendingSeat: null });
    const card = await mountSeatCard();
    await card.act(() => page.retap());
    expect(card.words('seatLayerConfirmPrimary')).toBe('Remove seat');
    await pull(card, [[600, 0], [690, 400]]);
    expect(card.up).toBe(false);
    expect(page.asked('removeCartLine')).toEqual([]);
  });
});

describe('the card’s first lines', () => {
  it('say where the seat is, then its name and what it costs', async () => {
    seatCardPage();
    const card = await mountSeatCard();
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'Add seat']);
    expect(card.words('seatLayerConfirmPlace')).toBe('Orchestra · Gold');
    expect(card.words('seatLayerConfirmTitle')).toBe('Row D, seat 3');
    expect(card.words('seatLayerConfirmPrice')).toBe('$42');
    expect(card.style('seatLayerConfirmDot').backgroundColor).toBe('rgba(245, 230, 99, 1)');
    expect(card.one('seatLayerConfirmTitle').props.accessibilityRole).toBe('header');
  });

  it('leave out a category that the page does not name', async () => {
    seatCardPage({ seat: seatOf('seat-a', { categoryKey: 'other' }) });
    expect((await mountSeatCard()).words('seatLayerConfirmPlace')).toBe('Orchestra');
  });

  it('are smaller where the name is too long for its line, and never cut', async () => {
    seatCardPage({ seat: seatOf('seat-a', { rowLabel: 'Balcony Left Upper Circle' }) });
    const card = await mountSeatCard();
    await card.measure((text) => text.length * 10);
    const room = async (width: number) => {
      const line = card.one('seatLayerConfirmTitle').parent!;
      const at = line.props.onLayout === undefined ? line.parent! : line;
      await card.act(() => at.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 30 } } }));
      return card.style('seatLayerConfirmTitle').fontSize;
    };
    // "Row Balcony Left Upper Circle, seat 3" is 370 wide, "$42" is 30.
    expect(await room(370 + 30 + size.confirmPriceGap)).toBe(size.confirmNameFontSize);
    expect(await room(370 + 30 + size.confirmPriceGap - 1)).toBe(size.confirmNameLongFontSize);
    for (const line of ['seatLayerConfirmTitle', 'seatLayerConfirmPlace']) expect(card.one(line).props.numberOfLines).toBeUndefined();
  });

  it('say the price of the chosen ticket type, and each type its own', async () => {
    seatCardPage({ features: ['tiers'], seat: seatOf('seat-a', { tierId: 'adult', tiers }) });
    const card = await mountSeatCard();
    const [adult, child] = card.one('seatLayerConfirmTiers').findAll((node) => (node.type as unknown) === 'Pressable');
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'Adult', '$42', 'Child', '$20', 'Add seat']);
    expect([adult, child].map((row) => row!.props.accessibilityState.checked ?? row!.props.accessibilityState.selected)).toEqual([true, false]);
    await card.act(() => child!.props.onPress());
    expect(card.words('seatLayerConfirmPrice')).toBe('$20');
    // The dialog's own name says it too.
    expect(card.one('seatLayerConfirmCard').props.accessibilityLabel).toBe('Row D, seat 3 · Orchestra · Gold · $20');
  });

  it('say what a table that is sold whole costs for all of its guests, as the cart does', async () => {
    const table = { bookingMode: 'whole', capacity: 6, objectType: 'table', rowLabel: 'V7', seatNumber: undefined };
    for (const more of [{ quantity: 6 }, {}]) {
      seatCardPage({ seat: seatOf('table-a', { ...table, ...more }) });
      const card = await mountSeatCard();
      expect([card.words('seatLayerConfirmTitle'), card.words('seatLayerConfirmPrice'), card.words('seatLayerConfirmEach')])
        .toEqual(['Table V7', '$252', '$42 each']);
    }
    seatCardPage({ seat: seatOf('table-a', { ...table, bookingMode: undefined, quantity: 6, seatNumber: '3' }) });
    expect((await mountSeatCard()).words('seatLayerConfirmPrice')).toBe('$42');
  });

  it('give no choice where there is one ticket type, only what it has to say', async () => {
    seatCardPage({ features: ['tiers'], seat: seatOf('seat-a', { tierId: 'adult', tiers: [{ ...tiers[0], buyerMessage: 'Bring your card.' }] }) });
    const card = await mountSeatCard();
    expect(card.has('seatLayerConfirmTiers')).toBe(false);
    expect(card.words('seatLayerConfirmGuidance')).toBe('Bring your card.');
    expect(card.words('seatLayerConfirmPrice')).toBe('$42');
  });

  it('take the app’s own style for the seat’s name', async () => {
    seatCardPage();
    const card = await mountSeatCard({ slots: { confirmCardIdentityText: { color: '#123456' } } });
    expect(card.style('seatLayerConfirmTitle').color).toBe('#123456');
  });

  it('never print how many seats are left', async () => {
    seatCardPage({ snapshot: { categories: [{ key: 'gold', label: 'Gold', color: '#F5E663', price: 42, available: 2 }] } });
    expect((await mountSeatCard()).texts().join(' ')).not.toMatch(/left/);
  });
});

describe('the order of the card', () => {
  const everything = () => seatCardPage({
    draws: 'everywhere', features: ['tiers', 'seatView', 'venue3d'], thumbnails: true, together: true,
    map: { buyerView: 'venue3d' },
    seat: seatOf('seat-a', {
      tierId: 'adult', tiers, aisle: true, entrance: 'Gate B', accessibility: ['hearing'],
      commercial: { restrictedView: true, note: 'Behind a pillar.' },
      seatViewConfidence: { headline: 'Built from the venue plan', reality: 'Modelled', limitations: [] },
    }),
    snapshot: { together: { seatId: 'seat-a', seatIds: ['seat-a'], most: 4 } },
  });

  it('is the view, the names, the notes, the ticket types, the passport, the app’s words, seats together, the answer', async () => {
    everything();
    const card = await mountSeatCard({ seatCard: { text: () => ['Doors at seven', 'Bags are checked.'] } });
    const parts = [
      'seatLayerConfirmView', 'seatLayerConfirm3dSquare', 'seatLayerConfirmIdentity', 'seatLayerConfirmSeatNotes', 'seatLayerConfirmTiers',
      'seatLayerConfidenceTeaser', 'seatLayerConfirmOwnWords', 'seatLayerConfirmTogether', 'seatLayerConfirmPrimary', 'seatLayerConfirmCancel',
    ];
    expect(card.tree.root.findAll((node) => typeof node.type === 'string' && parts.includes(node.props.testID)).map((node) => node.props.testID))
      .toEqual(parts);
    const body = card.one('seatLayerConfirmCardBody');
    const scrolls = parts.filter((part) => body.findAll((node) => typeof node.type === 'string' && node.props.testID === part).length > 0);
    // The words scroll; the view, the way out and the answer never do.
    expect(scrolls).toEqual(parts.slice(2, 8));
  });

  it('draws nothing for what a seat does not have', async () => {
    seatCardPage();
    const card = await mountSeatCard();
    for (const part of ['View', 'Sight', '3dSquare', 'SeatView', 'SeatNotes', 'Tiers', 'Guidance', 'OwnWords', 'Together']) {
      expect(card.has(`seatLayerConfirm${part}`), part).toBe(false);
    }
    expect(card.has('seatLayerConfidenceTeaser')).toBe(false);
  });
});

describe('the way out', () => {
  it('is a mark of its own in the corner, spoken as Cancel, with a whole target under the finger', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    const close = card.one('seatLayerConfirmCancel');
    expect(close.props).toMatchObject({ accessibilityLabel: 'Cancel', accessibilityRole: 'button' });
    expect(styleOf(close)).toMatchObject({ height: size.minimumHitTarget, position: 'absolute', width: size.minimumHitTarget });
    expect(close.props.hitSlop).toEqual({ bottom: 2, left: 2, right: 2, top: 2 });
    expect(close.findAllByType('Text' as never)).toHaveLength(0);
    await card.press('seatLayerConfirmCancel');
    await card.draw();
    expect(page.answered).toEqual({ confirmed: 0, cancelled: 1 });
    expect(card.up).toBe(false);
  });

  it('is dark on a picture, and quiet beside the words', async () => {
    const page = seatCardPage({ features: ['seatView'], photo: null, seat: seatOf('seat-a', photographed), thumbnails: true });
    seatCardDouble.waits = true;
    const card = await mountSeatCard();
    const plate = () => styleOf(card.one('seatLayerConfirmCancel').findAll((node) => (node.type as unknown) === 'View')[0]!);
    // The photograph did not come, and its frame folds.
    expect(page.loads).toHaveLength(1);
    expect(plate().width).toBe(36);
    seatCardPage({ features: ['seatView'], photo: 'data:image/jpeg;base64,cGhvdG8=', seat: seatOf('seat-a', photographed), thumbnails: true });
    const withPicture = await mountSeatCard();
    expect(styleOf(withPicture.one('seatLayerConfirmCancel').findAll((node) => (node.type as unknown) === 'View')[0]!).backgroundColor)
      .toMatch(/^rgba\(15, 17, 23, 0?\.\d+\)$/);
  });

  it('takes a press beside the card for itself, once', async () => {
    const page = seatCardPage();
    const onAction = vi.fn();
    const holder: { current: (() => void) | undefined } = { current: undefined };
    const element = () => React.createElement(SeatLayerPickerOutsideAnswerContext.Provider, { value: holder }, React.createElement(SeatLayerConfirmCard, { onAction }));
    const card = seatCardOf(await mountElement(element()), element);
    await card.act(() => { holder.current?.(); holder.current?.(); });
    expect(page.answered).toEqual({ confirmed: 0, cancelled: 1 });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'cancel' }));
    // A seat of the cart stays where it is.
    await card.act(() => page.retap());
    expect(card.up).toBe(true);
    await card.act(() => holder.current?.());
    expect(card.up).toBe(false);
    expect(page.asked('removeCartLine')).toEqual([]);
  });
});

describe('the seat the card asks about', () => {
  it('is marked on the map while the card is up', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    expect(page.commands).toEqual([['focus', 'seat-a']]);
    await card.press('seatLayerConfirmCancel');
    await card.draw();
    expect(page.commands).toEqual([['focus', 'seat-a'], ['focus', null]]);
  });

  it.each(['booked', 'blocked', 'held'])('is not asked about where it is %s', async (status) => {
    seatCardPage({ seat: seatOf('seat-a', { status }) });
    expect((await mountSeatCard()).up).toBe(false);
  });
});

describe('the same card asks whether to remove a seat', () => {
  const asks = async (seat = seatOf('seat-a'), props: Raw = {}, options: Raw = {}) => {
    const page = seatCardPage({ seat, ...options });
    page.set({ pendingSeat: null });
    const card = await mountSeatCard(props);
    expect(card.up).toBe(false);
    await card.act(() => page.retap(seat));
    return { card, page };
  };

  it('in the same lines, with a quiet answer that is not red', async () => {
    const { card, page } = await asks(seatOf('seat-a', { tierId: 'adult', tiers, aisle: true }));
    expect(card.texts()).toEqual(['Orchestra · Gold · Adult', 'Row D, seat 3', '$42', 'Aisle seat', 'Remove seat']);
    const button = card.style('seatLayerConfirmPrimary');
    expect(button.backgroundColor).not.toBe(page.theme.accent);
    expect(button.backgroundColor).toBe(styleOf(card.one('seatLayerConfirmCancel').findAll((node) => (node.type as unknown) === 'View')[0]!).backgroundColor);
    expect(styleOf(card.one('seatLayerConfirmPrimary').findByType('Text' as never)).color).toBe(page.theme.text);
  });

  it('and takes the seat out the way the cart does', async () => {
    const actions: string[] = [];
    const { card, page } = await asks(undefined, { onAction: (event: { action: string }) => actions.push(event.action) });
    await card.press('seatLayerConfirmPrimary');
    await card.draw();
    expect(page.commands).toEqual([['focus', 'seat-a'], ['removeCartLine', 'label-seat-a'], ['focus', null]]);
    expect(actions).toEqual(['confirm']);
    expect(page.cues).toEqual(['cardArrived', 'ticketRemoved']);
    expect(card.up).toBe(false);
  });

  it('naming the party of a party table', async () => {
    const { card } = await asks(seatOf('seat-a', {
      objectType: 'table', bookingMode: 'variable', rowLabel: 'T3', seatNumber: undefined, minOccupancy: 2, maxOccupancy: 6, capacity: 6, quantity: 3,
    }));
    expect(card.texts().slice(0, 4)).toEqual(['Orchestra · Gold · Guests 3', '$42 each', 'Table T3', '$126']);
  });

  it('and keeps the seat where the buyer closes it', async () => {
    const { card, page } = await asks();
    await card.press('seatLayerConfirmCancel');
    expect(page.asked('removeCartLine')).toEqual([]);
    expect(card.up).toBe(false);
  });

  it('but not while a seat waits to be added, nor in a picker that is only read', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    await card.act(() => page.retap());
    expect(card.words('seatLayerConfirmPrimary')).toBe('Add seat');
    page.set({ pendingSeat: null, readOnly: true });
    await card.draw();
    await card.act(() => page.retap());
    expect(card.up).toBe(false);
  });
});

describe('the card is one dialog', () => {
  it('named with one sentence, with both answers as actions', async () => {
    seatCardPage();
    const card = await mountSeatCard();
    expect(card.one('seatLayerConfirmCard').props).toMatchObject({
      accessibilityActions: [{ name: 'activate', label: 'Add seat' }, { name: 'cancel', label: 'Cancel' }],
      accessibilityLabel: 'Row D, seat 3 · Orchestra · Gold · $42', accessibilityViewIsModal: true, role: 'dialog',
    });
    expect(seatCardDouble.said).toEqual(['Row D, seat 3 · Orchestra · Gold · $42']);
  });

  it('that puts the focus on the answer it is there for', async () => {
    seatCardPage();
    const card = await mountSeatCard();
    expect(seatCardDouble.focused).toBe(1);
    await card.draw();
    expect(seatCardDouble.focused).toBe(1);
  });

  it.each([['activate', { confirmed: 1, cancelled: 0 }], ['cancel', { confirmed: 0, cancelled: 1 }]])(
    'whose %s does what the button does', async (actionName, answered) => {
      const page = seatCardPage();
      const card = await mountSeatCard();
      await card.act(() => card.one('seatLayerConfirmCard').props.onAccessibilityAction({ nativeEvent: { actionName } }));
      expect(page.answered).toEqual(answered);
    });
});

describe('an answer', () => {
  it('adds the seat, tells the app once, and takes the card away', async () => {
    const page = seatCardPage();
    const seen: Raw[] = [];
    const card = await mountSeatCard({ onAction: (event: Raw) => { seen.push(event); } });
    await card.act(() => { const { onPress } = card.one('seatLayerConfirmPrimary').props; onPress(); onPress(); });
    expect(page.answered).toEqual({ confirmed: 1, cancelled: 0 });
    expect(seen).toMatchObject([{ action: 'confirm', seat: { id: 'seat-a', price: 42 } }]);
    expect(card.up).toBe(false);
  });

  it.each([['Primary', 'seatConfirmed'], ['Cancel', 'cardCancelled']])('is felt: the card, then %s', async (button, cue) => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    await card.press(`seatLayerConfirm${button}`);
    expect(page.cues).toEqual(['cardArrived', cue]);
  });

  it('says "Added" with a tick before the card goes, and only then', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    expect(card.has('seatLayerConfirmTick')).toBe(false);
    seatCardDouble.waits = true;
    seatCardDouble.started.length = 0;
    await card.press('seatLayerConfirmPrimary');
    await card.draw();
    // The cart has the seat already; the card stays for the press to be seen.
    expect(page.answered.confirmed).toBe(1);
    expect(card.words('seatLayerConfirmPrimary')).toBe('Added');
    expect(card.has('seatLayerConfirmTick')).toBe(true);
    const { exit, pressSweep } = seatLayerPickerTokens.motion.duration;
    expect(seatCardDouble.started[0]).toEqual({ delay: 0, duration: pressSweep, toValue: 1 });
    const leaves = last(seatCardDouble.started);
    expect(leaves).toMatchObject({ duration: exit, toValue: 0 });
    expect(leaves.delay).toBeGreaterThan(pressSweep - 50);
    // It cannot be pressed on its way out.
    expect(card.one('seatLayerConfirmCard').props.pointerEvents).toBe('none');
    await card.act(() => { for (const end of seatCardDouble.waiting) end(); });
    expect(card.up).toBe(false);
  });

  it('waits for nothing where the buyer asked for less movement', async () => {
    seatCardDouble.reduced = true;
    const page = seatCardPage();
    const card = await mountSeatCard();
    await card.draw();
    seatCardDouble.started.length = 0;
    seatCardDouble.waits = true;
    await card.press('seatLayerConfirmPrimary');
    await card.draw();
    expect(page.answered.confirmed).toBe(1);
    expect(card.up).toBe(false);
    expect(seatCardDouble.started).toEqual([]);
  });

  it('sets the chosen ticket type first, and names the seat in it', async () => {
    const page = seatCardPage({ features: ['tiers'], seat: seatOf('seat-a', { tierId: 'adult', tiers }) });
    const seen: Raw[] = [];
    const card = await mountSeatCard({ onAction: (event: Raw) => { seen.push(event); } });
    await card.act(() => card.one('seatLayerConfirmTiers').findAll((node) => (node.type as unknown) === 'Pressable')[1]!.props.onPress());
    await card.press('seatLayerConfirmPrimary');
    expect(page.asked('tier')).toEqual([['tier', 'seat-a', 'child']]);
    expect(page.answered.confirmed).toBe(1);
    expect(seen).toMatchObject([{ action: 'confirm', seat: { price: 20, tierId: 'child' } }]);
  });

  it('is no answer from a card of another controller', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    const stale = card.one('seatLayerConfirmCancel').props.onPress;
    page.set({ controller: { ...page.controller } });
    await card.draw();
    await card.act(() => stale());
    expect(page.answered.cancelled).toBe(0);
    await card.press('seatLayerConfirmCancel');
    expect(page.answered.cancelled).toBe(1);
  });

  it('cannot be given in a picker that is only read, or busy', async () => {
    for (const state of [{ readOnly: true }, { isBusy: true }]) {
      const page = seatCardPage({ features: ['tiers', 'seatView', 'venue3d'], seat: seatOf('seat-a', { tierId: 'adult', tiers }) });
      page.set(state);
      const card = await mountSeatCard();
      const buttons = card.tree.root.findAll((node) => (node.type as unknown) === 'Pressable');
      expect(buttons.length).toBeGreaterThan(3);
      for (const button of buttons) expect(button.props.disabled, button.props.testID).toBe(true);
    }
  });

  it('is gone with the question where the page takes the seat away', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    page.says({ selection: [] });
    await card.draw();
    expect(card.up).toBe(false);
  });
});

describe('the card’s own box', () => {
  it('casts its shadow from a view that does not clip', async () => {
    seatCardPage();
    const surface = (await mountSeatCard()).style('seatLayerConfirmCardSurface');
    expect(surface.shadowRadius).toBeGreaterThan(0);
    expect(surface.overflow).toBeUndefined();
    expect(surface.maxWidth).toBe(size.confirmCardMaxWidth);
  });

  it('keeps clear of what is beside the screen in a layout of the app’s own', async () => {
    seatCardPage();
    const card = await mountSeatCard({ safeAreaInsets: { left: 40, right: 0 } });
    expect(card.style('seatLayerConfirmCard')).toMatchObject({ paddingLeft: 40 + size.confirmCardGutter, paddingRight: size.confirmCardGutter });
  });

  it('tells the layout how much of the map it covers', async () => {
    seatCardPage();
    const bands: number[] = [];
    const card = await mountSeatCard({ onBandChange: (band: number) => bands.push(band) });
    await card.lay('seatLayerConfirmCard', { height: 200 });
    expect(bands).toEqual([200 + size.confirmCardRestInset]);
  });

  it('follows the theme, and takes the app’s own paint without losing its target', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard({
      slots: { confirmCardPrimaryButton: { backgroundColor: '#456', borderRadius: 1, height: 1, minHeight: 1 } },
      style: { backgroundColor: '#123', height: 1 },
    });
    expect(card.style('seatLayerConfirmPrimary')).toMatchObject({ backgroundColor: '#456', borderRadius: 1 });
    expect(card.style('seatLayerConfirmPrimary').minHeight).toBeGreaterThanOrEqual(size.minimumHitTarget);
    expect(card.style('seatLayerConfirmCardSurface').backgroundColor).toBe('#123');
    const { resolvedTheme } = seatCardDouble.scope;
    page.set({ resolvedTheme: { ...resolvedTheme, colors: { ...resolvedTheme.colors, surface: '#101010', text: '#f8f8f8' } } });
    await card.draw({});
    expect(card.style('seatLayerConfirmCardSurface').backgroundColor).toBe('#101010');
    expect(card.style('seatLayerConfirmTitle').color).toBe('#f8f8f8');
  });

  it('grows its words with the text size up to the card’s own limit', async () => {
    seatCardPage({ features: ['tiers'], seat: seatOf('seat-a', { tierId: 'adult', tiers, aisle: true }) });
    const card = await mountSeatCard();
    const drawn = card.tree.root.findAll((node) => (node.type as unknown) === 'Text');
    expect(drawn.length).toBeGreaterThan(6);
    for (const text of drawn) expect(text.props.maxFontSizeMultiplier).toBe(type.scaleClamp.card);
  });
});

describe('the card inside the 3D venue', () => {
  it('asks the same question in the same lines', async () => {
    seatCardPage({ features: ['venue3d', 'seatView'], map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } });
    const card = await mountSeatCard();
    expect(card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'View from here', 'Add seat']);
  });

  it('offers to look around the seat, and the view from it once the buyer is there', async () => {
    const page = seatCardPage({ features: ['venue3d', 'seatView'], map: { buyerView: 'venue3d' } });
    const card = await mountSeatCard();
    expect([card.has('seatLayerConfirm3dSquare'), card.has('seatLayerConfirmSeatView')]).toEqual([true, false]);
    await card.press('seatLayerConfirm3dSquare');
    expect(page.asked('venue3d')).toEqual([['venue3d', 'seat-a']]);
    page.says({ map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } });
    await card.draw();
    expect([card.has('seatLayerConfirm3dSquare'), card.has('seatLayerConfirmSeatView')]).toEqual([false, true]);
    // Said in full, printed short.
    expect(card.one('seatLayerConfirmSeatView').props.accessibilityLabel).toBe('View from this seat');
    await card.press('seatLayerConfirmSeatView');
    expect(page.asked('seatView')).toEqual([['seatView', 'seat-a']]);
  });

  it('goes for the view from the seat, and is back with the same answers after it', async () => {
    const page = seatCardPage({ features: ['venue3d', 'seatView', 'tiers'], map: { buyerView: 'venue3d' }, seat: seatOf('seat-a', { tierId: 'adult', tiers }) });
    const card = await mountSeatCard();
    await card.act(() => card.one('seatLayerConfirmTiers').findAll((node) => (node.type as unknown) === 'Pressable')[1]!.props.onPress());
    await card.act(() => page.covers('seat-a'));
    expect(card.up).toBe(false);
    await card.act(() => page.covers());
    expect(card.words('seatLayerConfirmPrice')).toBe('$20');
    expect(page.answered).toEqual({ confirmed: 0, cancelled: 0 });
  });

  it('opens from the map without a complaint, and stays up in the scene', async () => {
    const page = seatCardPage({ features: ['venue3d'] });
    const card = await mountSeatCard();
    expect(card.one('seatLayerConfirm3dSquare').props.accessibilityLabel).toBe('Look around');
    await card.press('seatLayerConfirm3dSquare');
    await card.draw();
    expect(page.errors).toEqual([]);
    expect(card.up).toBe(true);
  });

  it('has the passport where the page knows what the scene is based on', async () => {
    const seat = seatOf('seat-a', { seatViewConfidence: { headline: 'Built from the venue plan', reality: 'Modelled', limitations: [] } });
    const scene = { features: ['venue3d'], map: { buyerView: 'venue3d' }, seat, thumbnails: true };
    seatCardPage(scene);
    const plain = await mountSeatCard();
    expect(plain.words('seatLayerConfidenceTeaser')).toBe('Built from the venue planModelled');
    expect(plain.one('seatLayerConfidenceTeaser').props.onPress).toBeUndefined();
    const opened = vi.fn();
    const card = await mountSeatCard({ onSeatConfidence: opened });
    await card.press('seatLayerConfidenceTeaser');
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ id: 'seat-a' }));
    // On the open map there is no scene to say anything about.
    seatCardPage({ ...scene, map: { buyerView: 'map' } });
    expect((await mountSeatCard({ onSeatConfidence: opened })).has('seatLayerConfidenceTeaser')).toBe(false);
  });
});
