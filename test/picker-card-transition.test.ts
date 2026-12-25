import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());

import { useSeatLayerPickerHeldCard } from '../src/picker/cardPresence';
import { SeatLayerPickerCardTransition, type SeatLayerPickerCardTransitionProps } from '../src/picker/cardTransition';
import { useSeatLayerPickerOutsideAnswer } from '../src/picker/promptOutside';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';

const { cardEnter, exit } = seatLayerPickerTokens.motion.duration;
let tree: ReactTestRenderer | undefined;

beforeEach(() => { seatCardDouble.reset(); });
afterEach(async () => { await act(async () => { tree?.unmount(); }); tree = undefined; vi.restoreAllMocks(); });

const last = <Item,>(list: readonly Item[]): Item => list[list.length - 1]!;
const text = (words: string) => React.createElement('Text', undefined, words);
async function draw(props: Partial<SeatLayerPickerCardTransitionProps>): Promise<void> {
  const element = React.createElement(SeatLayerPickerCardTransition, {
    card: null, cardKey: null, foot: true, onOutsidePress: () => undefined, place: { docked: true }, sessionId: 'one', ...props,
  });
  await act(async () => { if (tree === undefined) tree = create(element); else tree.update(element); });
}
const styleOf = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean)) as Record<string, any>;
const layer = () => tree!.root.findAll((node) => typeof node.type === 'string' && node.props.testID === 'seatlayer-card-layer')[0]!;
const slots = () => tree!.root.findAllByType('Animated.View' as never);
const words = () => tree!.root.findAllByType('Text' as never).map((node) => node.children.join(''));
const beside = () => tree!.root.findAllByType('Pressable' as never);
const finish = () => act(async () => { for (const end of seatCardDouble.waiting.splice(0)) end(); });

describe('a card over the picker', () => {
  it('comes in, and stays as it was while it goes', async () => {
    seatCardDouble.waits = true;
    await draw({ card: text('A'), cardKey: 'a', scrimColor: '#0008' });
    expect(seatCardDouble.started).toEqual([{ delay: 0, duration: cardEnter, toValue: 1 }]);
    await finish();
    await draw({ card: text('A, once more'), cardKey: 'a', scrimColor: '#0008' });
    expect([words(), seatCardDouble.started]).toEqual([['A, once more'], expect.objectContaining({ length: 1 })]);
    await draw({});
    expect(seatCardDouble.started[1]).toEqual({ delay: 0, duration: exit, toValue: 0 });
    // It still says what it said, over the wash it had, and takes no touch.
    expect([words(), styleOf(layer()).backgroundColor, layer().props.pointerEvents]).toEqual([['A, once more'], '#0008', 'none']);
    await finish();
    expect([words(), styleOf(layer()).backgroundColor]).toEqual([[], 'transparent']);
  });

  it('gives its place to the next one, which comes in over it', async () => {
    seatCardDouble.waits = true;
    await draw({ card: text('A'), cardKey: 'a' });
    await finish();
    await draw({ card: text('B'), cardKey: 'b' });
    expect(words()).toEqual(['A', 'B']);
    expect(slots().map((slot) => slot.props.pointerEvents)).toEqual(['none', 'box-none']);
    await finish();
    expect(words()).toEqual(['B']);
  });

  it('is gone at once with its session, and where the buyer asked for less movement', async () => {
    seatCardDouble.waits = true;
    await draw({ card: text('A'), cardKey: 'a' });
    await draw({ card: text('B'), cardKey: 'b', sessionId: 'two' });
    expect(words()).toEqual(['B']);
    await act(async () => { tree!.unmount(); });
    tree = undefined;
    seatCardDouble.reduced = true;
    await draw({ card: text('A'), cardKey: 'a' });
    await draw({ card: text('A'), cardKey: 'a' });
    seatCardDouble.started.length = 0;
    await draw({});
    expect([words(), seatCardDouble.started]).toEqual([[], []]);
  });

  it('may stay a moment after its answer', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(5_000);
    seatCardDouble.waits = true;
    const Card = ({ live }: { live: boolean }) => {
      const card = useSeatLayerPickerHeldCard({ id: 'a', live: live ? 'question' : undefined, session: 'one' });
      return card === undefined ? null : React.createElement('Pressable', { onPress: () => card.hold(300), testID: 'answer' }, card.leaving ? 'leaving' : 'asking');
    };
    await draw({ card: React.createElement(Card, { live: true }), cardKey: 'a', onOutsidePress: undefined });
    await act(async () => { tree!.root.findByProps({ testID: 'answer' }).props.onPress(); });
    await draw({ onOutsidePress: undefined });
    expect(last(seatCardDouble.started)).toEqual({ delay: 300, duration: exit, toValue: 0 });
    expect(tree!.root.findByProps({ testID: 'answer' }).children).toEqual(['leaving']);
  });

  it('stands on the foot of the area, over it by its rest, or in the middle', async () => {
    await draw({ card: text('A'), cardKey: 'a' });
    expect(styleOf(slots()[0]!)).toMatchObject({ justifyContent: 'flex-end', paddingBottom: 0 });
    await draw({ card: text('B'), cardKey: 'b', rest: 26 });
    expect(styleOf(last(slots()))).toMatchObject({ justifyContent: 'flex-end', paddingBottom: 26 });
    await draw({ card: text('C'), cardKey: 'c', foot: false });
    expect(styleOf(last(slots()))).toMatchObject({ justifyContent: 'center' });
  });
});

describe('a press beside the card', () => {
  const at = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y } });
  const tap = (to = at(10, 10)) => { const { onPress, onPressIn } = beside()[0]!.props; onPressIn(at(10, 10)); onPress(to); };

  it('closes it, but not one that was meant for the map', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    const outside = vi.fn();
    await draw({ card: text('A'), cardKey: 'a', onOutsidePress: outside });
    // It is no control of its own: the card's Cancel is the way out that is read.
    expect(beside()[0]!.props).toMatchObject({ accessible: false, importantForAccessibility: 'no' });
    // The card lets the press through beside itself.
    expect(slots()[0]!.props.pointerEvents).toBe('box-none');
    tap();
    expect(outside).not.toHaveBeenCalled();
    now.mockReturnValue(1_000 + cardEnter);
    tap(at(60, 10));
    expect(outside).not.toHaveBeenCalled();
    tap(at(13, 12));
    expect(outside).toHaveBeenCalledTimes(1);
    // A second question has its own arrival.
    await draw({ card: text('B'), cardKey: 'b', onOutsidePress: outside });
    tap();
    expect(outside).toHaveBeenCalledTimes(1);
    // The card that is up answers for itself, where it can.
    const own = vi.fn();
    const Card = () => { useSeatLayerPickerOutsideAnswer(own); return null; };
    await draw({ card: React.createElement(Card), cardKey: 'c', onOutsidePress: outside });
    now.mockReturnValue(9_000);
    tap();
    expect([own.mock.calls.length, outside.mock.calls.length]).toEqual([1, 1]);
    await draw({ onOutsidePress: outside });
    expect(beside()).toHaveLength(0);
  });

  it('does nothing where the card has no such way out, and never reaches the map', async () => {
    await draw({ card: text('A'), cardKey: 'a', onOutsidePress: undefined });
    expect(beside()).toHaveLength(0);
    expect([layer().props.pointerEvents, slots()[0]!.props.pointerEvents]).toEqual(['auto', 'auto']);
  });

  it('is the map’s own where that stays open to it', async () => {
    await draw({ card: text('A'), cardKey: 'a', mapStaysLive: true });
    expect(beside()).toHaveLength(0);
    expect([layer().props.pointerEvents, slots()[0]!.props.pointerEvents]).toEqual(['box-none', 'box-none']);
  });
});
