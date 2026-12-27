// The seats as a list: the page draws it, and the picker has the way in and out of it.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act } from 'react-test-renderer';

import { seatLayerEventInit } from '../src/bridge/init';
import { pickerBridgeProfile } from '../src/bridge/profile';
import { seatLayerPickerBridgeConfigFromOptions } from '../src/picker/options';
import type { BundleInfo } from '../src/types';
import { wholePicker } from './fixtures/wholePicker';
import { host, open, page, press, settle, shows, stage, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const view = 'picker.setBuyerView';
const insets = 'picker.setViewportInsets';
const floors = [{ id: 'f1', name: 'Stalls', index: 0 }, { id: 'f2', name: 'Circle', index: 1 }];

/** A page that has the list, for a venue with 3D or without. */
async function offers(layout: Layout, venue3d = false): Promise<void> {
  wholePicker.speaks = { capabilities: ['seat-list-v1'], commands: [view, 'picker.setFloor'] };
  await open(layout, { page: { features: { venue3d } } });
}

const labels = () => host((node) => node.props.accessibilityRole === 'button' && node.props.accessibilityLabel !== undefined)
  .map((node) => String(node.props.accessibilityLabel));
const views = () => labels().filter((label) => /^(Flat 2D map|Interactive 3D venue view|Choose seats from a list)$/.test(label));
const upIs = (label: string) => host((node) => node.props.accessibilityLabel === label)[0]!.props.accessibilityState.selected;

async function back(): Promise<boolean> {
  let handled = false;
  await act(async () => { handled = wholePicker.back.some((listener) => listener()); });
  await settle(20);
  return handled;
}

describe('the switch between the views', () => {
  it.each<Layout>(['phone', 'wide'])('has the list beside the map, without 3D too (%s)', async (layout) => {
    await offers(layout);
    expect(views()).toHaveLength(2);
    expect(upIs('Choose seats from a list')).toBe(false);
    await press('Choose seats from a list');
    expect(page().told(view)).toEqual([expect.objectContaining({ view: 'list' })]);
    await shows({ map: { buyerView: 'list' } });
    expect(upIs('Choose seats from a list')).toBe(true);
    await press(views()[0]!);
    expect(page().told(view)[1]).toMatchObject({ view: 'map' });
  });

  it('has all three where the venue has 3D', async () => {
    await offers('phone', true);
    await shows({ map: { buyerView: 'list' } });
    expect(views()).toHaveLength(3);
  });

  it.each<Layout>(['phone', 'wide'])('has no list where the app takes it out (%s)', async (layout) => {
    wholePicker.speaks = { capabilities: ['seat-list-v1'], commands: [view] };
    await open(layout, { page: { features: { venue3d: true } }, options: { enableList: false } });
    expect(views()).toEqual(['Flat 2D map', 'Interactive 3D venue view']);
    // The app's own button still opens it, and the buyer finds the way back.
    await stage.controller.setBuyerView('list');
    expect(page().told(view)).toEqual([expect.objectContaining({ view: 'list' })]);
    await shows({ map: { buyerView: 'list' } });
    expect(upIs('Choose seats from a list')).toBe(true);
    await press('Flat 2D map');
    expect(page().told(view)[1]).toMatchObject({ view: 'map' });
  });

  it.each<Layout>(['phone', 'wide'])('is not there with neither the list nor 3D (%s)', async (layout) => {
    wholePicker.speaks = { capabilities: ['seat-list-v1'], commands: [view] };
    await open(layout, { page: { features: { venue3d: false } }, options: { enableList: false } });
    expect(views()).toEqual([]);
  });

  it('is not there on a page without either', async () => {
    await open('phone', { page: { features: {} } });
    expect([views(), stage.controller.supportsSeatList]).toEqual([[], false]);
    await stage.controller.setBuyerView('list');
    expect(page().asked(view)).toBe(0);
  });
});

describe('while the list is up', () => {
  it.each<Layout>(['phone', 'wide'])('nothing that moves the map stands over it (%s)', async (layout) => {
    await offers(layout);
    await shows({ map: { buyerView: 'map', floors } });
    const onMap = labels();
    await shows({ map: { buyerView: 'list', floors } });
    const gone = onMap.filter((label) => !labels().includes(label));
    expect(labels().filter((label) => /zoom|whole venue|level|stalls|circle/i.test(label))).toEqual([]);
    expect(gone.length).toBeGreaterThan(0);
  });

  it('lets a screen reader into the page', async () => {
    await offers('phone');
    const chart = () => host((node) => node.props.testID === 'seatlayer-chart-owner')[0]!.props;
    expect(chart().accessibilityRole).toBe('image');
    await shows({ map: { buyerView: 'list' } });
    expect(chart().accessibilityRole).toBeUndefined();
  });

  it('tells the page what a wide layout covers of it, and nothing of the map', async () => {
    await offers('wide');
    await settle(500);
    const before = page().asked(insets);
    await shows({ map: { buyerView: 'list' } });
    await settle(500);
    expect(page().asked(insets)).toBeGreaterThan(before);
    const last = () => page().told(insets).slice(-1)[0] as { bottom?: number; top?: number };
    expect(last().bottom).toBeGreaterThanOrEqual(44);
    await shows({ map: { buyerView: 'map' } });
    await settle(500);
    expect(last()).toMatchObject({ bottom: 0, top: 0 });
  });
});

describe('the way back', () => {
  it('goes from the rows to the sections, to the map, and then out of the picker', async () => {
    await offers('phone');
    await shows({ map: { buyerView: 'list', listSectionId: 'a' } });
    expect(await back()).toBe(true);
    expect([page().asked('picker.overview'), page().asked(view)]).toEqual([1, 0]);
    await shows({ map: { buyerView: 'list' } });
    expect(await back()).toBe(true);
    expect(page().told(view)).toEqual([expect.objectContaining({ view: 'map' })]);
    await shows({ map: { buyerView: 'map' } });
    expect(await back()).toBe(false);
  });

  it('leads from a look in 3D to the list it began on, by the button and by Back', async () => {
    await offers('phone', true);
    await shows({ map: { buyerView: 'venue3d', view3dReturnsTo: 'list', view3dTargetSeatId: 's3' } });
    await press('Back');
    expect(await back()).toBe(true);
    expect(page().told(view)).toEqual([
      expect.objectContaining({ view: 'list' }), expect.objectContaining({ view: 'list' }),
    ]);
  });
});

describe('the first view', () => {
  /** What a page that names these capabilities is told. */
  function told(...capabilities: string[]) {
    const profile = pickerBridgeProfile({
      config: {
        ...seatLayerPickerBridgeConfigFromOptions({ enable3D: false, initialBuyerView: 'list' }),
        venueSketch: { ground: '#ffffff' },
      },
    });
    const page: BundleInfo = { version: '1.7.19', protocol: { min: 1, max: 2 }, capabilities, commands: [], events: [], raw: undefined };
    return seatLayerEventInit({ event: 'ev' }, profile, page).config;
  }

  it('is the list where the page opens in it, without the shape of the venue before it', () => {
    const config = told('seat-list-v1', 'first-view-list-v1');
    expect(config).toMatchObject({ initialBuyerView: 'list' });
    expect(config).not.toHaveProperty('venueSketch');
  });

  it('is the map on an older page, which refuses to start with the list', () => {
    expect(told('seat-list-v1', 'first-view-v1')).toMatchObject({ initialBuyerView: 'map', venueSketch: { ground: '#ffffff' } });
  });
});
