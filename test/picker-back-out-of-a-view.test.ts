// Android's Back while something stands over the flat map: it is the first to go.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act } from 'react-test-renderer';

import { wholePicker, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, open, page, settle, shows, useWholePickerStage } from './fixtures/wholePickerStage';

useWholePickerStage();

const view = 'picker.setBuyerView';
const closesView = 'picker.closeSeatView';
const givesBack = 'picker.deselectObjects';

/** The device's Back button; false when the app may close the picker. */
async function back(): Promise<boolean> {
  let handled = false;
  await act(async () => { handled = wholePicker.back.some((listener) => listener()); });
  await settle(20);
  return handled;
}

describe('Back in 3D', () => {
  it('goes from a seat to the venue, to the map, and then out of the picker', async () => {
    wholePicker.speaks = { capabilities: ['venue-3d-v1'], commands: [view] };
    await open('phone');
    await shows({ capabilities: ['venue3d'], map: { buyerView: 'venue3d', view3dTargetSeatId: 's3' } });
    expect(await back()).toBe(true);
    expect(page().told(view)).toEqual([expect.objectContaining({ resetView: true, view: 'venue3d' })]);
    await shows({ capabilities: ['venue3d'], map: { buyerView: 'venue3d' } });
    expect(await back()).toBe(true);
    expect(page().told(view)[1]).toMatchObject({ view: 'map' });
    await shows({ capabilities: ['venue3d'], map: { buyerView: 'map' } });
    expect(await back()).toBe(false);
    expect(page().asked(view)).toBe(2);
  });

  it('takes the card that asks about a seat first', async () => {
    wholePicker.speaks = { capabilities: ['venue-3d-v1'], commands: [view] };
    await open('phone');
    await shows({
      capabilities: ['venue3d'], cart: { items: [wholePickerTicket('s3')] },
      map: { buyerView: 'venue3d', view3dTargetSeatId: 's3' }, selection: { seats: [wholePickerSeat('s3', {})] },
    });
    await settle(2_000);
    expect(await back()).toBe(true);
    expect([page().asked(givesBack), page().asked(view)]).toEqual([1, 0]);
  });
});

describe('Back in the view from a seat', () => {
  const looks = async () => {
    await open('phone');
    await shows({ cart: { items: [wholePickerTicket('s3')] }, selection: { seats: [wholePickerSeat('s3', {})] } });
    await settle(2_000);
    await event('seatView.changed', { seatView: { seatId: 's3', title: 'A seat', caption: 'Towards the stage', real: true } });
  };

  it('closes the view, and the card under it stays', async () => {
    wholePicker.speaks = { capabilities: [], commands: [closesView] };
    await looks();
    expect(await back()).toBe(true);
    expect([page().asked(closesView), page().asked(givesBack)]).toEqual([1, 0]);
    await event('seatView.changed', { seatView: null });
    expect(await back()).toBe(true);
    expect([page().asked(closesView), page().asked(givesBack)]).toEqual([1, 1]);
  });

  it('is not asked of a page that cannot close it', async () => {
    await looks();
    await back();
    expect(page().asked(closesView)).toBe(0);
  });
});
