// "Back to venue" beside a seat card in the 3D scene: one press goes back, and
// the question stays.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act } from 'react-test-renderer';

import { wholePicker, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { host, open, page, settle, shows, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const view = 'picker.setBuyerView';
const givesBack = 'picker.deselectObjects';

/** The buyer looks from the seat the card asks about. The way back is at 10, 60 and is 150 by 44. */
async function asked(layout: Layout) {
  wholePicker.speaks = { capabilities: ['venue-3d-v1'], commands: [view] };
  wholePicker.node = { measure: (done: (...box: number[]) => void) => done(0, 0, 150, 44, 10, 60) };
  await open(layout);
  page().answers[givesBack] = () => { page().has({ cart: { items: [] }, selection: { seats: [] } }); return {}; };
  await shows({
    capabilities: ['venue3d'],
    cart: { items: [wholePickerTicket('s3')] },
    map: { buyerView: 'venue3d', view3dTargetSeatId: 's3' },
    selection: { seats: [wholePickerSeat('s3', {})] },
  });
  await settle(2_000);
}

const cardUp = () => host((node) => node.props.testID === 'seatLayerConfirmPrimary').length > 0;

async function pressAt(x: number, y: number): Promise<void> {
  const outside = host((node) => node.props.testID === 'seatlayer-prompt-outside')[0]!;
  const event = { nativeEvent: { pageX: x, pageY: y } };
  await act(async () => { outside.props.onPressIn(event); outside.props.onPress(event); });
  await settle(2_000);
}

describe('"Back to venue" while a seat card is up', () => {
  it.each<Layout>(['phone', 'wide'])('goes back in one press and keeps the question (%s)', async (layout) => {
    await asked(layout);
    expect(cardUp()).toBe(true);
    await pressAt(80, 80);
    expect([cardUp(), page().asked(givesBack)]).toEqual([true, 0]);
    expect(page().told(view)).toEqual([expect.objectContaining({ resetView: true, view: 'venue3d' })]);
  });

  it('is left alone by a press on another place, which gives the seat back', async () => {
    await asked('phone');
    await pressAt(80, 300);
    expect([cardUp(), page().asked(givesBack), page().asked(view)]).toEqual([false, 1, 0]);
  });
});
