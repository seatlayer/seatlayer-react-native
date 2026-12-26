// Every part an app can replace, in the whole ready-made picker: the real
// scope, layout, parts and bridge over a map page that only answers. For the
// phone and for the wide layout each slot is brought to where its part shows,
// and there the app's own part has to stand in its place.
import { readFileSync } from 'node:fs';
import React from 'react';
import { act } from 'react-test-renderer';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import type { SeatLayerPickerBuilders, SeatLayerPickerPartBuilder, SeatLayerPickerPartContext } from '../src/picker/builders';
import { SeatLayerPickerAccessibilityFilters } from '../src/picker/accessibility';
import { SeatLayerBestSeatsForm } from '../src/picker/SeatLayerBestSeatsForm';
import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { SeatLayerPickerSeatConfirmation } from '../src/picker/SeatLayerPickerSeatConfirmation';
import { SeatLayerPickerHoldCountdown } from '../src/picker/SeatLayerPickerHoldCountdown';
import { SeatLayerPickerBookedOverlay } from '../src/picker/SeatLayerPickerStateOverlays';
import { wholePicker, wholePickerCatalog, wholePickerSeat as seat, wholePickerTicket as ticket } from './fixtures/wholePicker';
import {
  again, count, event, fails, open, page, press, sells, settle, shows, stage, useWholePickerStage, type Layout, type Scene,
} from './fixtures/wholePickerStage';
import { suiteAsk } from './fixtures/suiteRequest';

type Slot = keyof SeatLayerPickerBuilders;

const own = (slot: string) => React.createElement(`own-${slot}`);

const ticketed = { selection: { seats: [seat('A-1')] }, cart: { items: [ticket('A-1')], quantity: 1, total: 70 }, hold: { active: true, ownership: 'picker', expiresAt: Date.UTC(2030, 0, 1) } };
const levels = [{ id: 'ground', name: 'Ground', level: 0 }, { id: 'upper', name: 'Upper', level: 1 }];

/** The state where the part of each slot shows. `undefined` for a layout that has no such part. */
const scenes: Record<Slot, Readonly<Record<Layout, Scene | undefined>>> = {
  header: { phone: {}, wide: {} },
  legend: { phone: {}, wide: {} },
  priceRail: { phone: {}, wide: {} },
  floorSelector: {
    phone: { page: { map: { buyerView: 'map', floorId: 'ground', floors: levels } } },
    wide: { page: { map: { buyerView: 'venue3d', view3dPlaces: { floors: levels, areas: [] } } } },
  },
  floorStrip: {
    phone: { options: { chrome: { floorStrip: true } }, page: { map: { buyerView: 'map', floorId: 'ground', floors: levels } } },
    wide: { page: { map: { buyerView: 'map', floorId: 'ground', floors: levels } } },
  },
  sectionNavigator: { phone: undefined, wide: { options: { chrome: { sectionNavigator: true } } } },
  dockBar: both({ options: { chrome: { showDockBar: true } }, page: { map: { buyerView: 'map', rung: 'seats', focusedSectionId: 'stalls' } } }),
  accessibilityFilters: both({ page: { map: { buyerView: 'map', accessNeeds: [{ key: 'wheelchair', count: 4 }] } } }),
  map: both({}),
  chart: both({}),
  mapControls: both({}),
  bestAvailable: { phone: { then: () => press('Open ticket panel') }, wide: {} },
  seatConfirmation: both({ then: () => shows({ selection: { seats: [seat('A-1')] } }) }),
  confirmCard: {
    phone: { then: () => shows({ selection: { seats: [seat('A-1')] } }) },
    wide: { page: ticketed, then: () => event('seat.retap', { seat: seat('A-1') }) },
  },
  generalAdmissionPrompt: both({
    page: { catalog: { ...wholePickerCatalog, gaAreas: [{ id: 'floor', label: 'Floor', available: 50, capacity: 50, categoryKey: 'standard', price: 70, currency: 'EUR' }] } },
    then: () => event('ga.click', { area: { id: 'floor' }, areaId: 'floor', id: 'floor' }),
  }),
  tablePrompt: both({ then: () => shows({ selection: { seats: [seat('T-1', { objectType: 'table', bookingMode: 'variable', minOccupancy: 2, maxOccupancy: 6, capacity: 6, quantity: 2 })] } }) }),
  suiteRequest: both({ then: () => event('suite.ask', suiteAsk()) }),
  cartList: { phone: { page: ticketed, then: () => press('Open ticket panel') }, wide: { page: ticketed } },
  selectionTray: { phone: { page: ticketed, then: () => press('Open ticket panel') }, wide: { page: ticketed } },
  cartSheet: { phone: {}, wide: undefined },
  venue3D: both({ page: { map: { buyerView: 'venue3d' } } }),
  seatViewChrome: both({ then: () => event('seatView.changed', { seatView: { seatId: 'A-1', title: 'A seat', caption: 'Towards the stage', real: true } }) }),
  holdLapse: both({ page: ticketed, then: lapse }),
  holdCountdown: both({ page: ticketed }),
  actionError: both({ page: ticketed, then: refused }),
  checkoutBar: both({ page: ticketed }),
  loading: both({ page: false }),
  error: both({ page: false, then: fails }),
  empty: both({ page: { catalog: {
    categories: [{ key: 'standard', label: 'Standard', color: '#336699', price: 70, available: 0 }],
    gaAreas: [{ id: 'floor', label: 'Floor', available: 0, capacity: 50, categoryKey: 'standard' }],
  } } }),
  accessPanel: both({ page: { access: { configured: true, status: 'expired' } } }),
  bookedOverlay: both({ page: ticketed, then: booked }),
  toast: both({ page: ticketed, then: lapse }),
};

function both(scene: Scene): Readonly<Record<Layout, Scene>> { return { phone: scene, wide: scene }; }

/** The buyer comes back to the app, and the hold has run out. */
async function lapse(): Promise<void> {
  page().answers['picker.lifecycle'] = () => ({ outcome: { holdLapsed: true, lapsedLabels: ['A-1'], recoverableLabels: ['A-1'], lost: [] } });
  for (const state of ['background', 'active']) await act(async () => { wholePicker.appState.forEach((listener) => listener(state)); });
  await settle(20);
}

/** The buyer has paid, and the app has told the picker. */
async function booked(): Promise<void> {
  sells();
  await press('Continue to checkout');
  await act(async () => { await stage.controller.markBooked({ holdId: 'hold-1' }); });
}

async function refused(): Promise<void> {
  page().answers['picker.continue'] = () => Promise.reject({ code: 'hold_refused', message: 'No.' });
  await press('Continue to checkout');
}

useWholePickerStage();

const layouts = ['phone', 'wide'] as const;
const seatCards = { phone: SeatLayerConfirmCard, wide: SeatLayerPickerSeatConfirmation };
const cases = Object.entries(scenes).flatMap(([slot, scene]) =>
  layouts.flatMap((layout) => scene[layout] === undefined ? [] : [{ slot: slot as Slot, layout, scene: scene[layout]! }]));

/** The parts the picker itself would have drawn in a slot. */
function readyMade(context: SeatLayerPickerPartContext): unknown[] {
  const child = context.defaultChild as React.ReactElement<{ children?: React.ReactNode }>;
  return child.type === React.Fragment
    ? React.Children.toArray(child.props.children).map((part) => (part as React.ReactElement).type)
    : [child.type];
}

describe('every part an app can replace', () => {
  it('is in this list', () => {
    const file = ts.createSourceFile('builders.ts', readFileSync(new URL('../src/picker/builders.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest);
    const slots = file.statements
      .filter((statement) => ts.isInterfaceDeclaration(statement))
      .find((statement) => statement.name.text === 'SeatLayerPickerBuilders')!
      .members.map((member) => (member.name as ts.Identifier).text);
    expect(Object.keys(scenes).sort()).toEqual([...slots].sort());
  });

  it('is in the README, with the layouts that have it', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const rows = readme.split('#### The parts you can replace')[1]!.split('\n#')[0]!
      .split('\n').filter((line) => line.startsWith('| `')).map((line) => line.split('|').map((cell) => cell.trim()));
    const listed = rows.flatMap(([, names, phone, wide]) => [...names!.matchAll(/`(\w+)`/g)].map(([, slot]) =>
      [slot!, { phone: phone !== 'no', wide: wide !== 'no' }] as const));
    expect(Object.fromEntries(listed)).toEqual(Object.fromEntries(Object.entries(scenes).map(([slot, scene]) =>
      [slot, { phone: scene.phone !== undefined, wide: scene.wide !== undefined }])));
    expect(readme).toContain(`${rows.length} complete parts (${listed.length} builder\n  keys`);
  });

  it.each(cases)('$slot on the $layout', async ({ layout, scene, slot }) => {
    // Wrapped: the picker's own part stands inside the app's.
    let types: unknown[] = [];
    const wrapped: SeatLayerPickerPartBuilder = (context) => {
      types = readyMade(context);
      return React.createElement(`own-${slot}`, null, context.defaultChild);
    };
    await open(layout, scene, { [slot]: wrapped });
    const drawn = types.filter((type) => count(type) > 0);
    expect(drawn).not.toEqual([]);
    for (const type of drawn) {
      expect(stage.root.findAll((node) => node.type === type).every((node) => {
        for (let at = node.parent; at !== null; at = at.parent) if ((at.type as string) === `own-${slot}`) return true;
        return false;
      })).toBe(true);
    }
    await again();

    // Without a builder the part is there; the app's own stands in its place. The
    // guests at a table are a question of the seat card, until an app has a card of
    // its own for them.
    await open(layout, scene);
    for (const type of slot === 'tablePrompt' ? [seatCards[layout]] : drawn) expect(count(type)).toBeGreaterThan(0);
    await again();

    const builder = vi.fn(() => own(slot));
    await open(layout, scene, { [slot]: builder });
    expect(count(`own-${slot}`)).toBe(1);
    for (const type of drawn) expect(count(type)).toBe(0);
    await again();

    // Removed: neither stands there.
    await open(layout, scene, { [slot]: () => null });
    for (const type of drawn) expect(count(type)).toBe(0);
  });

  it('is one layout\'s alone where the other has no such part', async () => {
    const alone = Object.entries(scenes).flatMap(([slot, scene]) =>
      layouts.flatMap((layout) => scene[layout] === undefined ? [`${slot}: not on the ${layout}`] : []));
    expect(alone).toEqual(['sectionNavigator: not on the phone', 'cartSheet: not on the wide']);

    await open('phone', scenes.sectionNavigator.wide, { sectionNavigator: () => own('sectionNavigator') });
    expect(count('own-sectionNavigator')).toBe(0);
    await again();
    await open('wide', scenes.cartSheet.phone, { cartSheet: () => own('cartSheet') });
    expect(count('own-cartSheet')).toBe(0);
  });

  it('needs no option for a level strip on a phone or a list of sections of its own', async () => {
    await open('phone', { page: { map: { buyerView: 'map', floorId: 'ground', floors: levels } } }, { floorStrip: () => own('floorStrip') });
    expect(count('own-floorStrip')).toBe(1);
    await again();
    await open('wide', {}, { sectionNavigator: () => own('sectionNavigator') });
    expect(count('own-sectionNavigator')).toBe(1);
  });

  it.each(layouts)('is drawn only while the picker has something for it, on the %s', async (layout) => {
    const asked = new Set<string>();
    const whole = ['header', 'map', 'chart', 'mapControls', 'cartSheet'];
    const builders = Object.fromEntries(Object.keys(scenes).map((slot) => [slot, (context: SeatLayerPickerPartContext) => {
      asked.add(slot);
      return whole.includes(slot) ? context.defaultChild : own(slot);
    }])) as SeatLayerPickerBuilders;
    await open(layout, {}, builders);
    if (layout === 'phone') await press('Open ticket panel');
    asked.clear();
    await shows({});
    expect(Object.keys(scenes).filter((slot) => count(`own-${slot}`) > 0).sort()).toEqual([
      'actionError', 'bestAvailable', 'checkoutBar', 'holdCountdown', 'holdLapse', 'legend',
      ...(layout === 'wide' ? ['cartList', 'sectionNavigator'] : []),
    ].sort());
    for (const slot of ['accessPanel', 'bookedOverlay', 'toast']) expect(asked).not.toContain(slot);
  });
});

describe('a part inside an app\'s own', () => {
  const framed: SeatLayerPickerPartBuilder = ({ defaultChild, part }) => React.createElement(`own-${part}`, null, defaultChild);

  it('finds the best seats from the checkout button of an empty phone cart', async () => {
    await open('phone', {}, { checkoutBar: framed });
    expect(count(SeatLayerBestSeatsForm)).toBe(0);
    await press('Find best seats');
    expect(count(SeatLayerBestSeatsForm)).toBe(1);
  });

  it.each(layouts)('starts the checkout, on the %s', async (layout) => {
    await open(layout, { page: ticketed }, { checkoutBar: framed });
    sells();
    await press('Continue to checkout');
    expect(page().asked('picker.continue')).toBe(1);
    expect(stage.checkouts).toEqual([expect.objectContaining({ holdId: 'hold-1' })]);
  });

  it.each(layouts)('gives the thank-you a way back to the map, on the %s', async (layout) => {
    const onClose = vi.fn();
    await open(layout, scenes.bookedOverlay[layout], { bookedOverlay: framed }, { onClose });
    await press('Back to map');
    expect(onClose).toHaveBeenCalledOnce();
    await again();

    // Without a way out of the picker the thank-you itself goes.
    await open(layout, scenes.bookedOverlay[layout], { bookedOverlay: framed }, { onClose: undefined });
    expect(count('own-bookedOverlay')).toBe(1);
    await press('Back to map');
    expect(count('own-bookedOverlay')).toBe(0);
    expect(count(SeatLayerPickerBookedOverlay)).toBe(0);
  });
});

describe('an app\'s own thank-you', () => {
  it.each(layouts)('gives the map back, on the %s', async (layout) => {
    const onBooked = vi.fn();
    await open(layout, scenes.bookedOverlay[layout], {
      bookedOverlay: ({ controller }) => React.createElement('own-thanks', {
        accessibilityLabel: `Paid ${controller.getBookedHandoff()!.total}`, onPress: () => controller.dismissBookedOverlay(),
      }),
    }, { callbacks: { onBooked } });
    await press('Paid 70');
    expect(count('own-thanks')).toBe(0);
    expect(stage.controller.getBookedHandoff()).toBeUndefined();
    expect(onBooked).toHaveBeenCalledOnce();
  });

  it('is not drawn where the app shows none', async () => {
    const builder = vi.fn(() => own('bookedOverlay'));
    await open('phone', { ...scenes.bookedOverlay.phone, options: { showBookedOverlay: false } }, { bookedOverlay: builder });
    expect(builder).not.toHaveBeenCalled();
  });
});

describe('the parts of the picker that an option turns off', () => {
  const button = React.createElement('own-filter');

  it.each(layouts)('has no hold clock with `showHoldPill: false`, on the %s', async (layout) => {
    await open(layout, { page: ticketed });
    expect(count(SeatLayerPickerHoldCountdown)).toBe(1);
    await again();
    await open(layout, { page: ticketed, options: { showHoldPill: false } });
    expect(count(SeatLayerPickerHoldCountdown)).toBe(0);
  });

  it.each(layouts)('has no accessibility button with `chrome.accessibility: false`, on the %s', async (layout) => {
    const { page: state } = scenes.accessibilityFilters[layout]!;
    await open(layout, { page: state, options: { chrome: { accessibility: false } } }, { accessibilityFilters: () => button });
    expect(count(SeatLayerPickerAccessibilityFilters)).toBe(0);
    expect(count('own-filter')).toBe(0);
  });
});
