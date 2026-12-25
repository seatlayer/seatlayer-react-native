import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { SeatLayerPickerSeatConfirmation } from '../src/picker/SeatLayerPickerSeatConfirmation';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import {
  later, mountSeatCard, photograph, photographed, picture, seatCardPage, seatOf, styleOf, useSeatCardStage, type Raw, type SeatCard,
} from './fixtures/seatCardStage';

const { size, motion } = seatLayerPickerTokens;
const { crossfade, thumbOut } = motion.duration;
const both = ['seatView', 'venue3d'];
const inScene = { map: { buyerView: 'venue3d' } };

const shown = (card: SeatCard) => card.all('seatLayerConfirmViewPicture')[0]?.props.source.uri as string | undefined;
const framed = (card: SeatCard) => card.has('seatLayerConfirmViewFrame');
const height = (card: SeatCard) => card.style('seatLayerConfirmViewFrame').height as number;
/** The ways to look that the card offers in words: on the picture, or among the answers. */
const ways = (card: SeatCard) => ['seatLayerConfirm3dSquare', 'seatLayerConfirmSeatView'].filter(card.has);

useSeatCardStage();

describe('the picture that the page draws', () => {
  it.each([['in 3D', { draws: 'venue3d', ...inScene }], ['on the map', { draws: 'everywhere' }]] as const)(
    'opens the card %s, edge to edge over the seat’s name', async (_where, options) => {
      const page = seatCardPage({ features: both, ...options });
      const card = await mountSeatCard();
      expect(page.asked('seatStill')).toEqual([['seatStill', 'seat-a']]);
      expect(shown(card)).toBe(picture);
      expect(card.style('seatLayerConfirmViewFrame')).toMatchObject({ height: size.confirmPhotoHeight, overflow: 'hidden', width: '100%' });
      const clip = card.one('seatLayerConfirmCardSurface').children[0] as never;
      expect(styleOf(clip).overflow).toBe('hidden');
      expect(ways(card)).toEqual(['seatLayerConfirm3dSquare']);
    });

  it('is one button for a screen reader, beside the one that stands on it', async () => {
    seatCardPage({ draws: 'venue3d', features: both, ...inScene });
    const card = await mountSeatCard();
    expect(card.one('seatLayerConfirmView').props).toMatchObject({
      accessibilityLabel: 'View from this seat', accessibilityRole: 'button', accessibilityState: { busy: false, disabled: false }, disabled: false,
    });
    expect(card.one('seatLayerConfirmView').findAll((node) => (node.type as unknown) === 'Pressable')).toHaveLength(1);
    expect(card.one('seatLayerConfirmViewPicture').props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no' });
    expect(card.words('seatLayerConfirm3dSquare')).toBe('Look around');
  });

  it('goes to the seat on a press, steps back there, and is there at once afterwards', async () => {
    const page = seatCardPage({ draws: 'venue3d', features: both, ...inScene });
    const seen: string[] = [];
    const card = await mountSeatCard({ onAction: ({ action }: { action: string }) => { seen.push(action); } });
    await card.press('seatLayerConfirmView');
    expect(page.asked('venue3d')).toEqual([['venue3d', 'seat-a']]);
    expect(seen).toEqual(['venue3d']);
    await card.act(() => page.says({ map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } }));
    expect(framed(card)).toBe(false);
    expect(ways(card)).toEqual(['seatLayerConfirmSeatView']);
    expect(card.words('seatLayerConfirmPrimary')).toBe('Add seat');
    seatCardDouble.started.length = 0;
    await card.act(() => page.says({ map: { buyerView: 'venue3d' } }));
    expect(shown(card)).toBe(picture);
    // The frame comes back; the picture in it does not fade in again.
    expect(seatCardDouble.started).toEqual([{ delay: 0, duration: thumbOut, toValue: 1 }]);
    expect(page.asked('seatStill')).toHaveLength(1);
    expect(page.errors).toEqual([]);
  });

  it('keeps one that lands while the buyer is at the seat', async () => {
    const answer = later<string | null>();
    const page = seatCardPage({ drawn: () => answer.promise, draws: 'venue3d', features: both, ...inScene });
    const card = await mountSeatCard();
    await card.act(() => page.says({ map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } }));
    await card.act(() => answer.settle(picture));
    expect(framed(card)).toBe(false);
    await card.act(() => page.says({ map: { buyerView: 'venue3d' } }));
    expect(shown(card)).toBe(picture);
    expect(page.asked('seatStill')).toHaveLength(1);
  });

  it('keeps it while the view from the seat covers the card, and no longer', async () => {
    const page = seatCardPage({ draws: 'venue3d', features: both, ...inScene });
    const first = await mountSeatCard();
    await first.act(() => page.covers('seat-a'));
    expect(first.up).toBe(false);
    // The ready-made layout takes the card off altogether for that view.
    await first.act(() => undefined);
    first.tree.unmount();
    page.covers();
    const second = await mountSeatCard();
    expect(shown(second)).toBe(picture);
    expect(page.asked('seatStill')).toHaveLength(1);
    // A question that ends takes its picture along.
    second.tree.unmount();
    await mountSeatCard();
    expect(page.asked('seatStill')).toHaveLength(2);
  });

  it('has its place from the start, and fades in there', async () => {
    const answer = later<string | null>();
    seatCardPage({ drawn: () => answer.promise, draws: 'everywhere', features: both });
    const card = await mountSeatCard();
    expect(height(card)).toBe(size.confirmPhotoHeight);
    expect(shown(card)).toBeUndefined();
    seatCardDouble.started.length = 0;
    await card.act(() => answer.settle(picture));
    expect(height(card)).toBe(size.confirmPhotoHeight);
    expect(shown(card)).toBe(picture);
    expect(seatCardDouble.started).toEqual([{ delay: 0, duration: crossfade, toValue: 1 }]);
  });

  it('moves nothing where the buyer asked for less movement', async () => {
    seatCardDouble.reduced = true;
    const answer = later<string | null>();
    const page = seatCardPage({ drawn: () => answer.promise, draws: 'venue3d', features: both, ...inScene });
    const card = await mountSeatCard();
    await card.draw();
    seatCardDouble.started.length = 0;
    await card.act(() => answer.settle(picture));
    expect(shown(card)).toBe(picture);
    await card.act(() => page.says({ map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } }));
    expect(framed(card)).toBe(false);
    expect(seatCardDouble.started).toEqual([]);
  });

  it.each([
    ['answers none', async () => null],
    ['fails', async () => { throw new Error('no'); }],
  ])('folds its frame where the page %s, and asks no second time', async (_what, drawn) => {
    const page = seatCardPage({ drawn, draws: 'venue3d', features: both, ...inScene });
    const card = await mountSeatCard();
    expect(framed(card)).toBe(false);
    expect(seatCardDouble.started).toContainEqual({ delay: 0, duration: thumbOut, toValue: 0 });
    expect(ways(card)).toEqual(['seatLayerConfirm3dSquare']);
    expect(page.errors).toEqual([]);
    await card.act(() => page.says({ map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } }));
    await card.act(() => page.says({ map: { buyerView: 'venue3d' } }));
    expect(page.asked('seatStill')).toHaveLength(1);
  });

  it('folds it as well where the picture cannot be shown', async () => {
    seatCardPage({ draws: 'everywhere', features: both });
    const card = await mountSeatCard();
    await card.act(() => card.one('seatLayerConfirmViewPicture').props.onError());
    expect(framed(card)).toBe(false);
    expect(ways(card)).toEqual(['seatLayerConfirm3dSquare']);
  });

  it('starts anew for another seat, and drops the answer for the one before', async () => {
    const answers: Record<string, ReturnType<typeof later<string | null>>> = { 'seat-a': later(), 'seat-b': later() };
    const page = seatCardPage({ drawn: (id) => answers[id]!.promise, draws: 'everywhere', features: both });
    const card = await mountSeatCard();
    const next = seatOf('seat-b');
    await card.act(() => { page.says({ selection: [seatOf('seat-a'), next] }); page.set({ pendingSeat: next }); });
    await card.act(() => answers['seat-a']!.settle(photograph));
    expect([framed(card), shown(card)]).toEqual([true, undefined]);
    await card.act(() => answers['seat-b']!.settle(picture));
    expect(shown(card)).toBe(picture);
    expect(page.asked('seatStill')).toEqual([['seatStill', 'seat-a'], ['seatStill', 'seat-b']]);
  });

  it('stands on the question to take a seat out as well, for each seat its own', async () => {
    const [first, second] = [seatOf('seat-a'), seatOf('seat-b')];
    const page = seatCardPage({ drawn: async (id) => `data:image/jpeg;base64,${id}`, draws: 'venue3d', features: both, seat: first, selection: [first, second], ...inScene });
    page.set({ pendingSeat: null });
    const card = await mountSeatCard();
    await card.act(() => page.retap(first));
    expect(card.words('seatLayerConfirmPrimary')).toBe('Remove seat');
    expect(shown(card)).toBe('data:image/jpeg;base64,seat-a');
    await card.press('seatLayerConfirmView');
    expect(page.asked('venue3d')).toEqual([['venue3d', 'seat-a']]);
    await card.act(() => page.retap(second));
    expect(shown(card)).toBe('data:image/jpeg;base64,seat-b');
    expect(page.asked('seatStill')).toHaveLength(2);
  });
});

describe('the card has no view', () => {
  const none = async (options: Raw, props: Raw = {}) => {
    const page = seatCardPage({ features: both, ...options });
    const card = await mountSeatCard(props);
    expect(framed(card)).toBe(false);
    expect(page.asked('seatStill')).toEqual([]);
    expect(page.loads).toEqual([]);
    return ways(card);
  };

  it('where the page draws none, and it never waits for one', async () => {
    expect(await none({})).toEqual(['seatLayerConfirm3dSquare']);
    expect(await none({ ...inScene })).toEqual(['seatLayerConfirm3dSquare']);
    // One that draws in 3D alone is not asked on the map.
    expect(await none({ draws: 'venue3d' })).toEqual(['seatLayerConfirm3dSquare']);
  });

  it('where the app or the page leaves the view out', async () => {
    expect(await none({ draws: 'everywhere' }, { show3D: false })).toEqual([]);
    expect(await none({ draws: 'everywhere' }, { showSeatView: false })).toEqual(['seatLayerConfirm3dSquare']);
    expect(await none({ draws: 'everywhere' }, { seatCard: { showView: false } })).toEqual(['seatLayerConfirm3dSquare']);
    expect(await none({ draws: 'everywhere', features: ['venue3d'] })).toEqual(['seatLayerConfirm3dSquare']);
  });

  it('at the seat itself, where the buyer has it before them', async () => {
    expect(await none({ draws: 'venue3d', map: { buyerView: 'venue3d', view3DTargetSeatId: 'seat-a' } })).toEqual(['seatLayerConfirmSeatView']);
  });

  it('for a whole suite in 3D', async () => {
    const suite = { id: 'suite-1', name: 'Box 4' };
    expect(await none({
      draws: 'everywhere', seat: seatOf('seat-a', { suite }), ...inScene,
      snapshot: { suites: [{ id: 'suite-1', name: 'Box 4', categoryKey: 'gold', seatIds: ['seat-a'], price: 900, currency: 'USD', guests: 1 }] },
    })).toEqual(['seatLayerConfirm3dSquare']);
  });

  it('and offers none from a seat on the map whose photograph does not exist', async () => {
    expect(await none({ features: ['seatView'], thumbnails: true })).toEqual([]);
  });
});

describe('the venue’s own photograph', () => {
  const pictured = { features: both, photo: photograph, seat: seatOf('seat-a', photographed), thumbnails: true };

  it('comes first, is loaded once, and opens on a press', async () => {
    const page = seatCardPage({ ...pictured, draws: 'everywhere' });
    const card = await mountSeatCard();
    expect(shown(card)).toBe(photograph);
    expect(page.loads).toHaveLength(1);
    expect(page.asked('seatStill')).toEqual([]);
    await card.press('seatLayerConfirmView');
    expect(page.asked('seatView')).toEqual([['seatView', 'seat-a']]);
    await card.act(() => page.covers());
    expect(shown(card)).toBe(photograph);
    expect(page.loads).toHaveLength(1);
  });

  it('has the button to look around on it, and goes there on a press', async () => {
    const page = seatCardPage(pictured);
    const card = await mountSeatCard();
    await card.press('seatLayerConfirm3dSquare');
    expect(page.asked('venue3d')).toEqual([['venue3d', 'seat-a']]);
    expect(page.asked('seatView')).toEqual([]);
  });

  it('gives the place to the drawn one where it does not arrive', async () => {
    const page = seatCardPage({ ...pictured, draws: 'everywhere', photo: null });
    const card = await mountSeatCard();
    expect(page.loads).toHaveLength(1);
    expect(page.asked('seatStill')).toHaveLength(1);
    expect(shown(card)).toBe(picture);
  });

  it('takes its frame with it where neither arrives', async () => {
    seatCardPage({ ...pictured, photo: null });
    const card = await mountSeatCard();
    expect(framed(card)).toBe(false);
    expect(card.has('seatLayerConfirmSight')).toBe(false);
  });

  it('says how far the seat is from the stage, on the photograph alone', async () => {
    const seat = seatOf('seat-a', { ...photographed, sightlineMetres: 24 });
    seatCardPage({ ...pictured, seat });
    expect((await mountSeatCard()).words('seatLayerConfirmSight')).toContain('24 m');
    seatCardPage({ ...pictured, draws: 'everywhere', photo: null, seat });
    expect((await mountSeatCard()).has('seatLayerConfirmSight')).toBe(false);
  });

  it('is not asked for on a page that does not name it', async () => {
    const page = seatCardPage({ ...pictured, thumbnails: false });
    const card = await mountSeatCard();
    expect([page.loads, framed(card)]).toEqual([[], false]);
  });

  it('cannot be pressed while the picker is busy', async () => {
    const page = seatCardPage(pictured);
    page.set({ isBusy: true });
    const card = await mountSeatCard();
    expect(card.one('seatLayerConfirmView').props).toMatchObject({ accessibilityState: { busy: true, disabled: true }, disabled: true });
  });

  it('is lower on the card beside its seat', async () => {
    seatCardPage(pictured);
    const card = await mountSeatCard({}, SeatLayerPickerSeatConfirmation);
    expect(shown(card)).toBe(photograph);
    expect(height(card)).toBe(size.confirmViewWideHeight);
  });
});
