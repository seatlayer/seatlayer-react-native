// Mounts the whole ready-made picker, or a layout of an app's own, over the
// doubles of `wholePicker.ts`, and says what stands on the screen. A test that
// uses it mocks `react-native` and `react-native-webview` with those doubles.
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, vi } from 'vitest';

import type { SeatLayerPickerBuilders } from '../../src/picker/builders';
import { SeatLayerPickerController } from '../../src/picker/controller';
import type { SeatLayerPickerOptions } from '../../src/picker/options';
import { SeatLayerPicker } from '../../src/picker/SeatLayerPicker';
import { wholePicker, wholePickerTicket, type WholePickerPage } from './wholePicker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Layout = 'phone' | 'wide';
export type Scene = Readonly<{
  /** What the page says when it is ready; `false` leaves it loading. */
  page?: Record<string, unknown> | false;
  options?: SeatLayerPickerOptions;
  /** What happens then, until the part shows. */
  then?: () => Promise<void>;
}>;

const layouts = {
  phone: { width: 390, height: 844, fontScale: 1 },
  wide: { width: 1180, height: 820, fontScale: 1 },
};
let tree: ReactTestRenderer | undefined;

export const stage = {
  controller: undefined as unknown as SeatLayerPickerController,
  checkouts: [] as unknown[],
  get root(): ReactTestInstance { return tree!.root; },
};

function fresh(): void {
  wholePicker.pages.length = 0;
  wholePicker.appState.clear();
  wholePicker.back.length = 0;
  wholePicker.said.length = 0;
  wholePicker.speaks = { capabilities: [], commands: [] };
  stage.checkouts.length = 0;
  stage.controller = new SeatLayerPickerController();
}

export async function close(): Promise<void> {
  await act(async () => { tree?.unmount(); });
  tree = undefined;
  stage.controller.dispose();
}

/** The same picker once more, from nothing. */
export async function again(): Promise<void> {
  await close();
  fresh();
}

/** A clean stage and a clock that stands still for each test. */
export function useWholePickerStage(): void {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2029, 11, 31, 23, 55));
    fresh();
  });
  afterEach(async () => {
    await close();
    vi.useRealTimers();
  });
}

export const page = (): WholePickerPage => wholePicker.pages[wholePicker.pages.length - 1]!;
export const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const says = async (say: () => void) => { await act(async () => { say(); }); await settle(); };
export const event = (type: string, payload: unknown) => says(() => page().event(type, payload));
export const shows = (more: Record<string, unknown>) => says(() => page().show(more));
export const fails = () => says(() => page().failed());

export const host = (test: (node: ReactTestInstance) => boolean) =>
  stage.root.findAll((node) => typeof node.type === 'string' && test(node));

export async function press(label: string): Promise<void> {
  const buttons = host((node) => node.props.accessibilityLabel && node.props.onPress && !node.props.disabled);
  const button = buttons.find((node) => node.props.accessibilityLabel === label);
  if (button === undefined) {
    throw new Error(`There is no "${label}" to press, only ${buttons.map((node) => String(node.props.accessibilityLabel)).join(', ')}.`);
  }
  await says(() => button.props.onPress());
}

export async function mount(layout: Layout, element: React.ReactElement): Promise<void> {
  wholePicker.window = layouts[layout];
  await act(async () => { tree = create(element, { createNodeMock: () => wholePicker.node }); });
  await settle(1);
}

/** The page that is open starts, and has the event it is told to have. */
export async function starts(state: Record<string, unknown> = {}): Promise<void> {
  await says(() => page().hello());
  await says(() => page().ready(state));
  await settle(20);
}

export async function open(
  layout: Layout,
  scene: Scene = {},
  builders?: SeatLayerPickerBuilders,
  props?: Partial<React.ComponentProps<typeof SeatLayerPicker>>,
): Promise<void> {
  await mount(layout, React.createElement(SeatLayerPicker, {
    builders, configuration: { event: 'ev' }, controller: stage.controller, locale: 'en',
    onCheckout: (handoff) => { stage.checkouts.push(handoff); }, onClose: () => undefined, options: scene.options, ...props,
  }));
  const { height, width } = wholePicker.window;
  const root = host((node) => String(node.props.testID).startsWith('seatlayer-adaptive-') && node.props.onLayout)[0]!;
  await act(async () => { root.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height } } }); });
  await settle(1);
  // Without the picker's own map there is no page.
  if (page() === undefined) return;
  if (scene.page !== false) await starts(scene.page);
  await scene.then?.();
}

const flat = (value: unknown): Record<string, unknown> => Object.assign({}, ...[value].flat(9).filter(Boolean));

/** Drawn, and neither behind an invisible parent nor in the shut list of the phone's cart. */
function onScreen(node: ReactTestInstance): boolean {
  if (typeof node.type !== 'string' && node.findAll((child) => typeof child.type === 'string').length === 0) return false;
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) {
    const { display, opacity } = flat(at.props.style);
    if (opacity === 0 || display === 'none') return false;
    if (at.props.testID === 'seatlayer-cart-region' &&
      host((child) => child.props.accessibilityLabel === 'Collapse ticket panel').length === 0) return false;
  }
  return true;
}

/** How many of a component, or of a host element, are on the screen. */
export const count = (type: unknown): number =>
  stage.root.findAll((node) => (node.type as unknown) === type).filter(onScreen).length;

/** The page hands the hold of one ticket over, and lets the app say that it is booked. */
export function sells(): void {
  page().answers['picker.continue'] = () => ({ handoff: {
    holdId: 'hold-1', expiresAt: Date.UTC(2030, 0, 1), currency: 'EUR', total: 70, lineItems: [wholePickerTicket('A-1')],
  } });
  page().answers['picker.markBooked'] = () => ({ booked: true });
}
