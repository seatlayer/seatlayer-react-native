// An app's own error view, access panel and paused panel load the map again
// with the scope's `retry` or the controller's: in the ready-made picker, and
// in a layout of the app's own around the SDK's map.
import React from 'react';
import { act } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import type { SeatLayerPickerPartContext } from '../src/picker/builders';
import { SeatLayerPickerChart } from '../src/picker/SeatLayerPickerChart';
import { SeatLayerPickerScope, useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from '../src/picker/SeatLayerPickerScope';
import { wholePicker } from './fixtures/wholePicker';
import {
  count, fails, host, mount, open, page, press, settle, stage, starts, useWholePickerStage, type Layout,
} from './fixtures/wholePickerStage';

useWholePickerStage();

const layouts: readonly Layout[] = ['phone', 'wide'];
const closed = {
  expired: { configured: true, status: 'expired' },
  paused: { configured: true, status: 'unavailable', reason: 'paused' },
};
const ways: Readonly<Record<string, (scope: SeatLayerPickerScopeValue) => Promise<void>>> = {
  'the scope': (scope) => scope.retry(),
  'the controller': (scope) => scope.controller.retry(),
};
const onLayouts = layouts.flatMap((layout) => Object.keys(ways).map((way) => ({ layout, way })));

const button = (scope: SeatLayerPickerScopeValue, way: string) =>
  React.createElement('own-reload', { accessibilityLabel: 'Load again', onPress: () => { void ways[way]!(scope); } });
const slot = (way: string) => ({ scope }: SeatLayerPickerPartContext) => button(scope, way);

/** One new page, which starts and takes the app's own view away. */
async function loadedOnce(): Promise<void> {
  expect(wholePicker.pages).toHaveLength(2);
  await starts();
  await settle(2_000);
  expect(wholePicker.pages).toHaveLength(2);
  expect(count('own-reload')).toBe(0);
  expect(count('web-view')).toBe(1);
  expect(stage.controller.getSnapshot()?.event.key).toBe('ev');
}

describe('in the ready-made picker', () => {
  it.each(onLayouts)('an error view of its own loads the map again with $way, on the $layout', async ({ layout, way }) => {
    await open(layout, { page: false, then: fails }, { error: slot(way) });
    expect(count('own-reload')).toBe(1);
    await press('Load again');
    await loadedOnce();
  });

  it.each(onLayouts.flatMap((one) => (['expired', 'paused'] as const).map((why) => ({ ...one, why }))))(
    'a panel of its own for $why access loads the map again with $way, on the $layout',
    async ({ layout, way, why }) => {
      await open(layout, { page: { access: closed[why] } }, { accessPanel: slot(way) });
      expect(count('own-reload')).toBe(1);
      await press('Load again');
      await loadedOnce();
    },
  );

  it.each(layouts)('the panel stays the picker\'s own inside the app\'s, on the %s', async (layout) => {
    await open(layout, { page: { access: closed.paused } }, {
      accessPanel: ({ defaultChild }) => React.createElement('own-panel', null, defaultChild),
    });
    await press('Try again');
    expect(wholePicker.pages).toHaveLength(2);
    await starts();
    expect(count('own-panel')).toBe(0);
  });

  it('two presses while the page goes load one page', async () => {
    await open('phone', { page: { access: closed.expired } }, { accessPanel: slot('the scope') });
    const first = page();
    const gone: Array<() => void> = [];
    first.answers['picker.destroy'] = () => new Promise((resolve) => { gone.push(() => resolve({})); });
    await press('Load again');
    await press('Load again');
    // Each answer is on its own, so that every reload asked for has its render.
    for (let at = 0; at < gone.length; at += 1) {
      await act(async () => { gone[at]!(); });
      await settle();
    }
    expect(first.asked('picker.destroy')).toBe(1);
    await loadedOnce();
  });

  it('a press after a page that came loads another', async () => {
    await open('phone', { page: { access: closed.expired } }, { accessPanel: slot('the scope') });
    await press('Load again');
    await starts({ access: closed.expired });
    await press('Load again');
    expect(wholePicker.pages).toHaveLength(3);
  });
});

describe('in a layout of its own', () => {
  /** The SDK's map with the app's own view of what went wrong over it. */
  function Own({ way }: { readonly way: string }): React.ReactElement {
    const scope = useSeatLayerPickerScope();
    const failed = !scope.isReady && scope.error !== undefined;
    const shut = scope.snapshot?.accessStatus === 'expired' || scope.snapshot?.accessStatus === 'unavailable';
    return React.createElement(React.Fragment, null,
      React.createElement(SeatLayerPickerChart), failed || shut ? button(scope, way) : null);
  }
  const mounted = (way: string) => mount('phone', React.createElement(
    SeatLayerPickerScope, { children: React.createElement(Own, { way }), configuration: { event: 'ev' }, controller: stage.controller },
  ));

  it.each(Object.keys(ways))('an error view loads the map again with %s', async (way) => {
    await mounted(way);
    await fails();
    await press('Load again');
    await loadedOnce();
  });

  it.each(Object.keys(ways).flatMap((way) => (['expired', 'paused'] as const).map((why) => ({ way, why }))))(
    'a panel for $why access loads the map again with $way', async ({ way, why }) => {
      await mounted(way);
      await starts({ access: closed[why] });
      await press('Load again');
      await loadedOnce();
    },
  );
});
