// The page has lost its connection: the picker says so over the map and over
// the 3D venue alike.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { SeatLayerPickerConnectionStatus } from '../src/picker/connectionStatus';
import { wholePicker } from './fixtures/wholePicker';
import { count, event, open, settle, shows, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

describe('a lost connection', () => {
  it.each<[Layout, string]>([
    ['phone', 'map'], ['phone', 'venue3d'], ['wide', 'map'], ['wide', 'venue3d'],
  ])('is told on a %s layout over the %s view', async (layout, buyerView) => {
    wholePicker.speaks = { capabilities: ['connection-state-v1', 'venue-3d-v1'], commands: ['picker.setBuyerView'] };
    await open(layout);
    await shows({ capabilities: ['venue3d'], map: { buyerView } });
    expect(count(SeatLayerPickerConnectionStatus)).toBe(0);
    await event('connection.changed', { state: 'offline' });
    await settle(4_000);
    expect(count(SeatLayerPickerConnectionStatus)).toBe(1);
  });
});
