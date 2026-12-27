import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Every movement that has been started, for the test to finish. */
const film: { finish: () => void; stopped: boolean }[] = [];
const phone = { reduced: false };
let gesture: Record<string, (event: unknown, gesture: unknown) => unknown> = {};
vi.mock('react-native', () => {
  class Value {
    /** The movement it is in: a new one, or a stop, ends the one before. */
    run = 0;
    constructor(public now: number) {}
    setValue(next: number) { this.run += 1; this.now = next; }
    stopAnimation() { this.run += 1; }
    interpolate() { return this; }
  }
  type Step = { value: Value; toValue: number };
  type Movement = { steps: Step[]; start: (done?: (result: { finished: boolean }) => void) => void; stop: () => void };
  const movement = (steps: Step[]): Movement => {
    const entry = { finish: () => {}, stopped: false };
    return {
      start: (done) => {
        const runs = steps.map(({ value }) => { value.run += 1; return value.run; });
        entry.finish = () => {
          steps.forEach(({ value, toValue }, index) => { if (value.run === runs[index]) value.now = toValue; });
          done?.({ finished: true });
        };
        film.push(entry);
      },
      steps,
      stop: () => { entry.stopped = true; },
    };
  };
  const to = (value: Value, { toValue }: { toValue: number }) => movement([{ toValue, value }]);
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => {} }),
      isReduceMotionEnabled: async () => phone.reduced,
    },
    Animated: {
      Value, View: 'Animated.View', delay: () => movement([]),
      parallel: (all: Movement[]) => movement(all.flatMap(({ steps }) => steps)),
      sequence: (all: Movement[]) => movement(all.flatMap(({ steps }) => steps)),
      spring: to, timing: to,
    },
    Easing: { bezier: () => 'easing' }, I18nManager: { isRTL: false }, Image: 'Image',
    PanResponder: { create: (handlers: typeof gesture) => { gesture = handlers; return { panHandlers: {} }; } },
    View: 'View',
  };
});

import { SeatLayerCartPlaces } from '../src/picker/cartPlaces';
import { SeatLayerCartPlaceView } from '../src/picker/cartPlace';
import { SeatLayerCartCellCrossFade, SeatLayerCartRowArrival, SeatLayerCartSwipedAway, SeatLayerCartSwipeToRemove } from '../src/picker/cartRowMotion';
import { seatLayerCartCards } from '../src/picker/cartRows';

interface Seat { readonly section: string; readonly row: string; readonly seat: string; readonly held: boolean }

/** "A 1" is seat 1 of row A. */
const cart = (...names: string[]) => seatLayerCartCards(names.map((name): Seat => {
  const [row, seat] = name.split(' ');
  return { held: false, row: row!, seat: seat!, section: 'Stalls' };
}));
const nameOf = ({ row, seat }: Seat) => `${row} ${seat}`;
const newPlaces = () => new SeatLayerCartPlaces<Seat>(nameOf);
/** What is drawn, with what has gone in brackets. */
const drawn = (cards: ReturnType<ReturnType<typeof newPlaces>['of']>) => cards.map(({ gone, tickets }) =>
  tickets.map((ticket) => (gone.has(nameOf(ticket)) ? `(${nameOf(ticket)})` : nameOf(ticket))).join(' + '));

describe('what stays drawn when a ticket has gone (§3.10.2)', () => {
  it('leaves a card where it stood until its place has closed', () => {
    const places = newPlaces();
    places.of(cart('A 1', 'B 1', 'C 1'), false);
    const cards = places.of(cart('A 1', 'C 1'), false);
    expect(drawn(cards)).toEqual(['A 1', '(B 1)', 'C 1']);
    // Another change of the page in the meantime.
    expect(drawn(places.of(cart('A 1', 'C 1', 'D 1'), false))).toEqual(['A 1', '(B 1)', 'C 1', 'D 1']);
    places.closed(cards[1]!.key);
    expect(drawn(places.of(cart('A 1', 'C 1', 'D 1'), false))).toEqual(['A 1', 'C 1', 'D 1']);
  });

  it('leaves a seat between the others of its row', () => {
    const places = newPlaces();
    places.of(cart('A 1', 'A 2', 'A 3'), false);
    const [card] = places.of(cart('A 1', 'A 3'), false);
    expect(drawn([card!])).toEqual(['A 1 + (A 2) + A 3']);
    places.closed(card!.key, card!.tickets[1]);
    expect(drawn(places.of(cart('A 1', 'A 3'), false))).toEqual(['A 1 + A 3']);
  });

  it('keeps the card of a row that has one seat left, without a place for the second', () => {
    const places = newPlaces();
    const [before] = places.of(cart('A 1', 'A 2'), false);
    const cards = places.of(cart('A 1'), false);
    expect(drawn(cards)).toEqual(['A 1']);
    expect(cards[0]!.key).toBe(before!.key);
  });

  it('takes a ticket that is back into its old place', () => {
    const places = newPlaces();
    const before = places.of(cart('A 1', 'B 1'), false);
    places.of(cart('B 1'), false);
    const cards = places.of(cart('A 1', 'B 1'), false);
    expect(drawn(cards)).toEqual(['A 1', 'B 1']);
    expect(cards.map(({ key }) => key)).toEqual(before.map(({ key }) => key));
  });

  it('leaves nothing behind in an empty cart, or where the buyer wants less movement', () => {
    const places = newPlaces();
    places.of(cart('A 1'), false);
    expect(places.of([], false)).toEqual([]);
    places.of(cart('A 1', 'B 1'), false);
    expect(drawn(places.of(cart('B 1'), true))).toEqual(['B 1']);
  });
});

async function show(element: React.ReactElement, renderer?: ReactTestRenderer): Promise<ReactTestRenderer> {
  let shown = renderer!;
  await act(async () => { if (renderer) renderer.update(element); else shown = create(element); });
  return shown;
}
const styleOf = (renderer: ReactTestRenderer) =>
  Object.assign({}, ...[renderer.root.findAllByType('Animated.View' as never)[0]!.props.style].flat().filter(Boolean)) as
    Record<string, { now: number } | undefined>;
const finish = async () => act(async () => { film.splice(0).forEach((one) => { if (!one.stopped) one.finish(); }); });

beforeEach(() => { film.length = 0; phone.reduced = false; });

describe('the place of a ticket', () => {
  const place = (gone: boolean, onClosed = () => {}) =>
    React.createElement(SeatLayerCartPlaceView, { children: null, gone, onClosed });
  const laidOut = async (renderer: ReactTestRenderer) => act(async () => {
    renderer.root.findByProps({ collapsable: false }).props.onLayout({ nativeEvent: { layout: { height: 52, width: 300 } } });
  });

  it('goes from its height to nothing, and then says so', async () => {
    const onClosed = vi.fn();
    const renderer = await show(place(false, onClosed));
    await laidOut(renderer);
    expect(styleOf(renderer).height).toBeUndefined();

    await show(place(true, onClosed), renderer);
    expect(styleOf(renderer).height!.now).toBe(52);
    expect(renderer.root.findAllByType('Animated.View' as never)[0]!.props.pointerEvents).toBe('none');
    expect(onClosed).not.toHaveBeenCalled();
    await finish();
    expect(styleOf(renderer).height!.now).toBe(0);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('opens again for a ticket that is back, and is as high as its card then', async () => {
    const onClosed = vi.fn();
    const renderer = await show(place(false, onClosed));
    await laidOut(renderer);
    await show(place(true, onClosed), renderer);
    await show(place(false, onClosed), renderer);
    await finish();
    expect(styleOf(renderer).height).toBeUndefined();
    expect(onClosed).not.toHaveBeenCalled();
  });
});

describe('the card of a row that gets fewer lines of chips', () => {
  const card = (holds: string) =>
    React.createElement(SeatLayerCartPlaceView, { children: null, gone: false, holds, onClosed: () => {} });
  const height = async (renderer: ReactTestRenderer, now: number) => act(async () => {
    renderer.root.findByProps({ collapsable: false }).props.onLayout({ nativeEvent: { layout: { height: now, width: 300 } } });
  });

  it('goes to the lower height, also when it learns of it on the way', async () => {
    const renderer = await show(card('1,2,3,4'));
    await height(renderer, 124);
    await show(card('1,2,4'), renderer);
    // The place of the chip is still closing, so its line is there.
    expect(styleOf(renderer).height!.now).toBe(124);
    await height(renderer, 88);
    expect(styleOf(renderer).height!.now).toBe(124);
    await finish();
    // Its own height again, which is the one it has come to.
    expect(styleOf(renderer).height).toBeUndefined();
    const last = film.length;
    await show(card('1,2,4'), renderer);
    expect(film).toHaveLength(last);
  });
});

describe('words that change in place', () => {
  const cell = (token: string) =>
    React.createElement(SeatLayerCartCellCrossFade, { children: React.createElement('Words' as never, { token }), token });
  const words = (renderer: ReactTestRenderer) =>
    renderer.root.findAllByType('Words' as never).map(({ props }) => props.token as string);
  const inks = (renderer: ReactTestRenderer) =>
    renderer.root.findAllByType('Animated.View' as never).map(({ props }) => (props.style?.opacity as { now: number } | undefined)?.now);

  it('stay until the new ones are there', async () => {
    const renderer = await show(cell('3 tickets'));
    expect(words(renderer)).toEqual(['3 tickets']);

    await show(cell('2 tickets'), renderer);
    expect(words(renderer)).toEqual(['2 tickets', '3 tickets']);
    expect(inks(renderer)[0]).toBe(0);
    // Another change of the page draws the cell again, and the fade goes on.
    await show(cell('2 tickets'), renderer);
    expect(film.every(({ stopped }) => !stopped)).toBe(true);

    await finish();
    expect(words(renderer)).toEqual(['2 tickets']);
    // At rest there is no animated strength that a later redraw could go back to.
    expect(inks(renderer)).toEqual([undefined]);
  });
});

describe('a card that arrives', () => {
  const card = (index: number) => React.createElement(
    SeatLayerCartRowArrival, { children: React.createElement('Card' as never), index },
  );
  const style = (renderer: ReactTestRenderer) => renderer.root.findByType('Animated.View' as never).props.style;

  it('has no animated strength once it is there', async () => {
    const renderer = await show(card(1));
    expect(style(renderer).opacity.now).toBe(0);
    await finish();
    expect(style(renderer)).toBeUndefined();
  });

  it('nor when the next page change cuts its arrival short', async () => {
    const renderer = await show(card(1));
    await show(card(-1), renderer);
    expect(film[film.length - 1]!.stopped).toBe(true);
    expect(style(renderer)).toBeUndefined();
  });

  it('is simply there where nothing arrived', async () => {
    expect(style(await show(card(-1)))).toBeUndefined();
  });
});

describe('a card swiped away', () => {
  const Ink = () => React.createElement('Ink' as never, { out: React.useContext(SeatLayerCartSwipedAway) });
  const card = (removing: boolean, onRemove = () => {}) => React.createElement(
    SeatLayerCartSwipeToRemove, { children: React.createElement(Ink), enabled: true, onRemove, removing },
  );
  const out = (renderer: ReactTestRenderer) => renderer.root.findByType('Ink' as never).props.out as boolean;
  const swipe = async (renderer: ReactTestRenderer) => act(async () => {
    renderer.root.findByProps({ testID: 'seatlayer-cart-swipe' }).props.onLayout({ nativeEvent: { layout: { width: 300 } } });
    gesture.onPanResponderMove!({}, { dx: -200, dy: 0 });
    gesture.onPanResponderRelease!({}, { dx: -200, dy: 0, vx: 0 });
  });
  const seen = (renderer: ReactTestRenderer) => styleOf(renderer).opacity!.now;

  it('is asked for with the release, and stays out while the page answers', async () => {
    const onRemove = vi.fn();
    const renderer = await show(card(false, onRemove));
    onRemove.mockImplementation(() => { void show(card(true, onRemove), renderer); });
    expect(out(renderer)).toBe(false);
    await swipe(renderer);
    expect(onRemove).toHaveBeenCalledTimes(1);
    // The card keeps its ink on the way: the red under it would show through.
    expect(out(renderer)).toBe(true);
    await finish();
    expect(seen(renderer)).toBe(0);
  });

  it('comes back when its ticket stays in the cart', async () => {
    const onRemove = vi.fn();
    const renderer = await show(card(false, onRemove));
    onRemove.mockImplementation(() => { void show(card(true, onRemove), renderer); });
    await swipe(renderer);
    await finish();
    await show(card(false), renderer);
    // Back the way it went, and not there again in one frame.
    expect(seen(renderer)).toBe(0);
    await finish();
    expect(seen(renderer)).toBe(1);
    expect(out(renderer)).toBe(false);
  });
});
