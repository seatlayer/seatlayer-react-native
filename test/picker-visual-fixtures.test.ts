import React from 'react';
import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator', Image: 'Image', Keyboard: { addListener: () => ({ remove: () => undefined }), dismiss: () => undefined }, KeyboardAvoidingView: 'KeyboardAvoidingView',
  Modal: 'Modal', Platform: { OS: 'ios' }, Pressable: 'Pressable', ScrollView: 'ScrollView', StatusBar: 'StatusBar', Text: 'Text', TextInput: 'TextInput', View: 'View',
  Animated: {
    View: 'AnimatedView',
    Text: 'AnimatedText',
    Value: class { constructor(readonly value: number) {} interpolate() { return this.value; } setValue() {} stopAnimation(done?: (value: number) => void) { done?.(this.value); } addListener() { return 1; } removeListener() {} },
    delay: () => ({ start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => undefined }),
    sequence: () => ({ start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => undefined }),
    loop: () => ({ start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => undefined }),
    spring: () => ({ start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => undefined }),
    timing: () => ({ start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => undefined }),
  },
  PanResponder: { create: (config: Record<string, unknown>) => ({ panHandlers: {}, config }) },
  I18nManager: { isRTL: false },
  Easing: { bezier: () => undefined, ease: () => undefined, inOut: () => undefined },
  BackHandler: { addEventListener: () => ({ remove: () => undefined }) },
  AccessibilityInfo: { isReduceMotionEnabled: () => Promise.resolve(true), addEventListener: () => ({ remove: () => undefined }) },
  StyleSheet: { create: <Value,>(value: Value) => value, hairlineWidth: 1, absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, flatten: (value: unknown) => value },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));

// Adaptive imports its default chart eagerly even when this fixture replaces
// that part. Keep the transport implementation out of the node renderer.
vi.mock('../src/SeatLayerRenderer', () => ({ SeatLayerRenderer: 'runtime-map' }));

import { SeatLayerPickerAdaptiveLayout } from '../src/picker/SeatLayerPickerAdaptiveLayout';
import { SeatLayerCartSheet } from '../src/picker/SeatLayerCartSheet';
import { SeatLayerBestSeatsForm } from '../src/picker/SeatLayerBestSeatsForm';
import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { SeatLayerSuiteRequestCard } from '../src/picker/SeatLayerSuiteRequestCard';
import { SeatLayerSeatPanoramaChrome } from '../src/picker/SeatLayerSeatPanoramaChrome';
import { SeatLayerVenue3DChrome } from '../src/picker/SeatLayerVenue3DChrome';
import { SeatLayerPickerAccessibilityFilters } from '../src/picker/accessibility';
import { SeatLayerPickerGAPrompt, SeatLayerPickerTablePrompt } from '../src/picker/SeatLayerPickerDecisionPrompts';
import { SeatLayerPickerHeader } from '../src/picker/header';
import { NeutralMapSurface } from './fixtures/NeutralMapSurface';
import {
  SeatLayerPickerDarkVisualFixture,
  SeatLayerPickerLightVisualFixture,
  SeatLayerPickerVisualFixture,
  parseSeatLayerVisualFixture,
  seatLayerVisualFixtureHeight,
  seatLayerVisualFixtureSafeAreaInsets,
  seatLayerVisualFixtureScenarios,
  seatLayerVisualFixtureWideHeight,
  seatLayerVisualFixtureWideWidth,
  seatLayerVisualFixtureWidth,
} from './fixtures/PickerVisualFixture';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(element: React.ReactElement) {
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(element); });
  return tree;
}

describe('deterministic native picker visual fixtures', () => {
  it('renders the light fixture through actual adaptive and standalone components at 390×844', async () => {
    const tree = await render(React.createElement(SeatLayerPickerLightVisualFixture));
    const frame = tree.root.findByProps({ testID: 'seatlayer-visual-fixture-light-cart-expanded' });
    expect(frame.props.style).toEqual(expect.arrayContaining([
      expect.objectContaining({ width: seatLayerVisualFixtureWidth, height: seatLayerVisualFixtureHeight }),
    ]));
    const adaptive = tree.root.findByType(SeatLayerPickerAdaptiveLayout);
    expect(adaptive.props.safeAreaInsets).toBe(seatLayerVisualFixtureSafeAreaInsets);
    expect(tree.root.findAllByType(SeatLayerPickerHeader)).toHaveLength(1);
    expect(tree.root.findByType(SeatLayerCartSheet).props.expanded).toBe(true);
    expect(tree.root.findAllByType(NeutralMapSurface)).toHaveLength(1);
    expect(tree.root.findAllByProps({ testID: 'seatlayer-visual-fixture-map' })).toHaveLength(1);

    const mapSegment = tree.root.findByProps({ accessibilityLabel: 'Flat 2D map' });
    expect(mapSegment.props.style({ pressed: false })).toMatchObject({
      height: 44,
      minWidth: 38,
      paddingHorizontal: 8,
    });
    expect(mapSegment.props.style({ pressed: false })).not.toHaveProperty('width');
    expect(mapSegment.props.style({ pressed: false })).not.toHaveProperty('maxWidth');
    expect(mapSegment.findAllByType('View' as never)).toEqual(expect.arrayContaining([
      expect.objectContaining({ props: expect.objectContaining({ style: expect.arrayContaining([
        expect.objectContaining({ left: 0, position: 'absolute', right: 0 }),
      ]) }) }),
    ]));
  });

  it('uses the same native composition for dark mode and changes only the frozen fixture theme', async () => {
    const light = await render(React.createElement(SeatLayerPickerLightVisualFixture));
    const dark = await render(React.createElement(SeatLayerPickerDarkVisualFixture));
    expect(light.root.findAllByType(SeatLayerPickerAdaptiveLayout)).toHaveLength(1);
    expect(dark.root.findAllByType(SeatLayerPickerAdaptiveLayout)).toHaveLength(1);
    expect(light.root.findByProps({ testID: 'seatlayer-visual-fixture-light-cart-expanded' }).props.style[1].backgroundColor)
      .not.toBe(dark.root.findByProps({ testID: 'seatlayer-visual-fixture-dark-cart-expanded' }).props.style[1].backgroundColor);
    expect(dark.root.findAllByProps({ testID: 'seatlayer-visual-fixture-map' })).toHaveLength(1);
    expect(light.root.findByType('StatusBar' as never).props.barStyle).toBe('dark-content');
    expect(dark.root.findByType('StatusBar' as never).props.barStyle).toBe('light-content');
  });

  it('parses named light/dark captures while retaining the original aliases', () => {
    expect(parseSeatLayerVisualFixture('light')).toEqual({ mode: 'light', scenario: 'cart-expanded' });
    expect(parseSeatLayerVisualFixture('dark:confirmation')).toEqual({ mode: 'dark', scenario: 'confirmation' });
    expect(parseSeatLayerVisualFixture('light:not-a-state')).toBeUndefined();
    expect(parseSeatLayerVisualFixture(undefined)).toBeUndefined();
  });

  it('renders every named scenario through the same production composition', async () => {
    for (const scenario of seatLayerVisualFixtureScenarios) {
      const tree = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario }));
      expect(tree.root.findAllByProps({ testID: `seatlayer-visual-fixture-light-${scenario}` })).toHaveLength(1);
      expect(tree.root.findAllByType(SeatLayerPickerAdaptiveLayout)).toHaveLength(1);
      expect(tree.root.findAllByType(NeutralMapSurface)).toHaveLength(1);
      tree.unmount();
    }
  // Every scenario, each through the complete production composition. Under
  // the parallel suite this contends for the scheduler rather than doing more
  // work, so it gets a budget that fails on a real regression instead of on a
  // busy machine — it runs in about a quarter of this on its own.
  }, 30_000);

  it('exposes the production widget that owns each specialist fixture state', async () => {
    const confirmation = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'confirmation' }));
    expect(confirmation.root.findAllByType(SeatLayerConfirmCard)).toHaveLength(1);

    const bestSeats = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'best-seats' }));
    expect(bestSeats.root.findAllByType(SeatLayerBestSeatsForm).length).toBeGreaterThan(0);

    const venue = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'dark', scenario: 'venue-3d' }));
    expect(venue.root.findAllByType(SeatLayerVenue3DChrome)).toHaveLength(1);
    expect(venue.root.findByType(NeutralMapSurface).props.immersive).toBe(true);

    const panorama = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'dark', scenario: 'seat-view' }));
    expect(panorama.root.findAllByType(SeatLayerSeatPanoramaChrome)).toHaveLength(1);
    expect(panorama.root.findByType(NeutralMapSurface).props.immersive).toBe(true);

    const accessibility = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'accessibility' }));
    expect(accessibility.root.findAllByType(SeatLayerPickerAccessibilityFilters)).toHaveLength(1);

    const ga = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'general-admission' }));
    expect(ga.root.findAllByType(SeatLayerPickerGAPrompt)).toHaveLength(1);
    expect(ga.root.findAllByProps({ accessibilityRole: 'radiogroup' })).toHaveLength(1);

    const table = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'variable-table' }));
    expect(table.root.findAllByType(SeatLayerConfirmCard)).toHaveLength(1);
    expect(table.root.findAllByProps({ testID: 'seatLayerPlacesCount' }).length).toBeGreaterThan(0);

    const suite = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'suite-form' }));
    expect(suite.root.findAllByType(SeatLayerSuiteRequestCard)).toHaveLength(1);
    expect(suite.root.findAllByType('TextInput' as never)).toHaveLength(4);
    const sent = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'suite-sent' }));
    expect(sent.root.findAllByProps({ testID: 'seatLayerSuiteFormSent' }).length).toBeGreaterThan(0);

    const wide = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'wide' }));
    expect(wide.root.findByProps({ testID: 'seatlayer-visual-fixture-light-wide' }).props.style).toEqual(expect.arrayContaining([
      expect.objectContaining({ width: seatLayerVisualFixtureWideWidth, height: seatLayerVisualFixtureWideHeight }),
    ]));
    expect(wide.root.findByType(SeatLayerPickerAdaptiveLayout).props.options.layout).toBe('wide');
  }, 30_000);

  it('carries a chosen Child tier from the native confirmation into cart and checkout handoff', async () => {
    const tree = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'seat-tier' }));
    const child = tree.root.findByProps({ accessibilityLabel: 'Child · €60 · For children aged 12 and under.' });
    expect(child.props.accessibilityState).toMatchObject({ checked: false, disabled: false });

    await act(async () => { child.props.onPress(); });
    expect(tree.root.findByProps({ accessibilityLabel: 'Child · €60 · For children aged 12 and under.' }).props.accessibilityState)
      .toMatchObject({ checked: true, disabled: false });

    await act(async () => {
      // §3.8.3: a seat's primary answer reads `Add seat`; `Select` is for a
      // booth, a table or a general-admission unit.
      tree.root.findByProps({ testID: 'seatLayerConfirmPrimary' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(tree.root.findAllByType(SeatLayerConfirmCard)).toHaveLength(0);
    // §3.9: there is no second Continue on a collapsed bar any more — the
    // foot's own button is the one door, and the total is on the line above it.
    const checkout = tree.root.findByProps({ testID: 'seatlayer-cart-checkout' });
    expect(checkout.props.accessibilityLabel).toBe('Hold seats & checkout');
    expect(tree.root.findByProps({ testID: 'seatlayer-cart-foot-total' }).props.children).toBe('€60');

    await act(async () => {
      checkout.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(tree.root.findByProps({ testID: 'seatlayer-tier-checkout-handoff' }).props.accessibilityLabel)
      .toBe('Checkout handoff · Gold · Child · €60');
  });

  it('wires Gold and event-authored accessibility filters through the simulator fixture', async () => {
    const tree = await render(React.createElement(SeatLayerPickerVisualFixture, { mode: 'light', scenario: 'filters' }));
    const gold = tree.root.findAll((node) =>
      typeof node.props.accessibilityLabel === 'string' &&
      node.props.accessibilityLabel.startsWith('Gold —'),
    )[0];
    expect(gold).toBeDefined();

    await act(async () => {
      gold!.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(tree.root.findByProps({ testID: 'seatlayer-filter-evidence' }).props.accessibilityLabel)
      .toContain('categories gold');

    expect(tree.root.findAllByType(SeatLayerPickerAccessibilityFilters)).toHaveLength(1);
    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Accessibility and view filters' }).props.onPress();
    });
    const counted = (label: string) => tree.root.find(({ props }) =>
      props.accessibilityRole === 'switch' && String(props.accessibilityLabel).split(', ')[0] === label);
    expect(counted('Wheelchair').props.accessibilityState)
      .toMatchObject({ checked: false, disabled: true });
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Hearing support' })).toHaveLength(0);

    await act(async () => {
      counted('Step-free').props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      counted('Companion').props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Hide limited-view seats' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Colourblind-friendly colours' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(tree.root.findByProps({ testID: 'seatlayer-filter-evidence' }).props.accessibilityLabel)
      .toBe('Filter state · categories gold · needs step-free, companion · limited true · colourblind true');
  });

  it('retains the RN cart and 3D target across navigation, panorama, and map switches', async () => {
    const tree = await render(React.createElement(SeatLayerPickerVisualFixture, {
      mode: 'dark', scenario: 'venue-3d', touchNavigation3D: 'classic',
    }));
    expect(tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel)
      .toContain('cart retained guest-t22-1, guest-t22-2, guest-t22-3');

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Next seat' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel)
      .toContain('venue3d · guest-t22-3');
    expect(tree.root.findByProps({ accessibilityLabel: 'Next seat' }).props.accessibilityState)
      .toMatchObject({ disabled: true });

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Drag to rotate the venue' }).props.onPress();
      await Promise.resolve();
    });
    expect(tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel)
      .toContain('pan');

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'View from here' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(tree.root.findAllByType(SeatLayerVenue3DChrome)).toHaveLength(0);
    expect(tree.root.findAllByType(SeatLayerSeatPanoramaChrome)).toHaveLength(1);

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Close panorama' }).props.onPress();
    });
    expect(tree.root.findAllByType(SeatLayerVenue3DChrome)).toHaveLength(1);
    expect(tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel)
      .toContain('cart retained guest-t22-1, guest-t22-2, guest-t22-3');

    await act(async () => {
      tree.root.findByType(SeatLayerVenue3DChrome)
        .findByProps({ accessibilityLabel: 'Back to venue' }).props.onPress();
      await Promise.resolve();
    });
    expect(tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel)
      .toContain('venue3d · overview');
    const overviewChrome = tree.root.findByType(SeatLayerVenue3DChrome);
    expect(overviewChrome.findAllByProps({ accessibilityLabel: 'View from here' })).toHaveLength(0);
    expect(overviewChrome.findAllByProps({ accessibilityLabel: 'Back to venue' })).toHaveLength(0);
    expect(overviewChrome.findAllByProps({ accessibilityLabel: 'Show whole venue' })).toHaveLength(1);

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Flat 2D map' }).props.onPress();
      await Promise.resolve();
    });
    const mapEvidence = tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel;
    expect(mapEvidence).toContain('map · overview');
    expect(mapEvidence).toContain('cart retained guest-t22-1, guest-t22-2, guest-t22-3');

    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: 'Interactive 3D venue view' }).props.onPress();
      await Promise.resolve();
    });
    const returned3D = tree.root.findByProps({ testID: 'seatlayer-immersive-evidence' }).props.accessibilityLabel;
    expect(returned3D).toContain('venue3d · overview');
    expect(returned3D).toContain('cart retained guest-t22-1, guest-t22-2, guest-t22-3');
    expect(tree.root.findByType(SeatLayerVenue3DChrome)
      .findAllByProps({ accessibilityLabel: 'Show whole venue' })).toHaveLength(1);
  });
});
