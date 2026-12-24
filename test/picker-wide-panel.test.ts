import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const loops = vi.hoisted(() => ({ started: 0, stopped: 0 }));
vi.mock('react-native', () => {
  const animation = () => ({ start: () => undefined, stop: () => undefined });
  return {
    AccessibilityInfo: { addEventListener: () => ({ remove: () => undefined }), isReduceMotionEnabled: () => Promise.resolve(false) },
    Animated: {
      loop: () => ({ start: () => { loops.started += 1; }, stop: () => { loops.stopped += 1; } }),
      sequence: animation, timing: animation,
      Value: class { setValue() {} },
      View: 'Animated.View',
    },
    Easing: { ease: 0, inOut: () => 0 },
    I18nManager: { isRTL: false }, Image: 'Image', Platform: { OS: 'ios' },
    Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
    useWindowDimensions: () => ({ fontScale: 1, height: 820, width: 1180 }),
    StyleSheet: {
      absoluteFill: {}, create: <T,>(value: T) => value, hairlineWidth: 1,
      flatten: (value: unknown) => Object.assign({}, ...[value].flat(9).filter(Boolean)),
    },
  };
});
let scope: Record<string, any>;
let reduced = false;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));
vi.mock('../src/picker/reducedMotion', () => ({ useSeatLayerPickerReducedMotion: () => reduced }));

import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { SeatLayerBookButton } from '../src/picker/checkoutButton';
import { SeatLayerPickerWidePriceList } from '../src/picker/SeatLayerPickerWidePriceList';
import { SeatLayerPickerWideSummary } from '../src/picker/SeatLayerPickerWideSummary';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import {
  SeatLayerBestSeatsBesideProvider, SeatLayerPickerWidePanelHeading, SeatLayerPickerWidePanelLoading,
} from '../src/picker/widePanelParts';

const { size } = seatLayerPickerTokens;
const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(9).filter(Boolean));

function setup(change: Record<string, unknown> = {}, categoryFilter: readonly string[] = []) {
  const setCategoryFilter = vi.fn(async () => undefined);
  const snapshot: any = {
    capabilities: [], cartLines: [], cartTotal: 0, currency: 'EUR', generalAdmissionAreas: [], hold: { active: false }, selection: [], ticketCount: 0,
    categories: [
      { key: 'one', label: 'Category 1', color: '#c00', priceMin: 169, priceMax: 169, free: 12, available: 12 },
      { key: 'two', label: 'Category 2', color: '#0c0', priceMin: 99, priceMax: 129, free: 3, available: 3 },
      { key: 'box', label: 'Boxes', color: '#00c' },
      { key: 'gone', label: 'Gods', color: '#cc0', priceMin: 15, priceMax: 15, free: 0, available: 0 },
      { key: 'shut', label: 'Not for sale', notForSale: true },
    ],
    event: { salesClosed: false }, map: { categoryFilter, buyerView: 'map' }, sections: [],
  };
  const mapController = { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true };
  scope = {
    controller: { bestAvailable: vi.fn(), checkout: vi.fn(), clearError: vi.fn(), getSnapshot: () => snapshot, mapController, setCategoryFilter, supportsJoinLine: false },
    snapshot, sessionId: 1, isReady: true, isBusy: false, blocksCheckout: false, readOnly: false, pendingSeat: null, reportError: vi.fn(), styles: {},
    formatMoney: (amount: number) => `€${amount}`,
    strings: { translate: (key: string) => key }, pricing: { formatter: (amount: number) => `€${amount}` },
    resolvedTheme: {
      themeMode: 'light', layout: {}, radii: {}, fontFamily: 'Brand',
      colors: { accent: '#0060F0', background: '#FFFFFF', divider: '#D9DCE3', mutedText: '#667085', onAccent: '#fff', surface: '#FFFFFF', text: '#172033' },
    },
    ...change,
  };
  return { setCategoryFilter, snapshot };
}

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(element); });
  return renderer;
}
const texts = (root: ReactTestRenderer['root']) => root.findAllByType('Text' as never).map((node) => node.props.children);

beforeEach(() => { loops.started = 0; loops.stopped = 0; reduced = false; });

describe('the side panel’s price list', () => {
  const list = () => render(React.createElement(SeatLayerPickerWidePriceList));
  const row = (tree: ReactTestRenderer, key: string) => tree.root.findByProps({ testID: `seatlayer-wide-price-${key}` });

  it('names every ticket type with its price, and none that is not for sale', async () => {
    setup();
    const tree = await list();
    expect(['one', 'two', 'box', 'gone'].map((key) => texts(row(tree, key)))).toEqual([
      ['Category 1', '€169'], ['Category 2', '€99–€129'], ['Boxes'], ['Gods', '€15'],
    ]);
    expect(tree.root.findAllByProps({ testID: 'seatlayer-wide-price-shut' })).toHaveLength(0);
    expect(row(tree, 'gone').props.accessibilityLabel).toBe('Gods — €15, soldOutTitle');
    expect(flat(row(tree, 'gone').findAllByType('Text' as never)[1]!.props.style).textDecorationLine).toBe('line-through');
  });

  it('narrows the map to one price, and a second press clears it', async () => {
    const first = setup();
    let tree = await list();
    expect(row(tree, 'one').props).toMatchObject({ accessibilityRole: 'button', accessibilityState: { selected: false } });
    await act(async () => { row(tree, 'one').props.onPress(); });
    expect(first.setCategoryFilter).toHaveBeenCalledWith(['one'], true);
    const second = setup({}, ['one']);
    tree = await list();
    expect(row(tree, 'one').props.accessibilityState.selected).toBe(true);
    await act(async () => { row(tree, 'one').props.onPress(); });
    expect(second.setCategoryFilter).toHaveBeenCalledWith([], true);
  });

  it.each(['#FFE86B', '#0B1A4A'])('keeps the chosen price readable in the brand’s colour (%s)', async (accent) => {
    setup({}, ['one']);
    scope.resolvedTheme.colors = { ...scope.resolvedTheme.colors, accent, ...(accent === '#0B1A4A' ? { surface: '#10131A', text: '#F4F6FA' } : {}) };
    const ink = flat(row(await list(), 'one').findAllByType('Text' as never)[0]!.props.style).color;
    expect(seatLayerPickerContrastRatio(ink, scope.resolvedTheme.colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('scrolls a long list in its own bound, and leaves an app’s chip styles in force', async () => {
    setup({ styles: { legendChipContainer: { backgroundColor: '#abcdef' }, legendChipText: { fontSize: 19 }, legendContainer: { backgroundColor: '#fedcba' } } });
    const tree = await list();
    expect(flat(tree.root.findByType('ScrollView' as never).props.style).maxHeight).toBe(size.widePriceListMaxHeight);
    expect(flat(tree.root.findByProps({ testID: 'seatlayer-wide-prices' }).props.style).backgroundColor).toBe('#fedcba');
    expect(flat(row(tree, 'one').findAllByType('View' as never)[0]!.props.style)).toMatchObject({ backgroundColor: '#abcdef', minHeight: size.widePriceRowHeight });
    expect(flat(row(tree, 'one').findAllByType('Text' as never)[0]!.props.style).fontSize).toBe(19);
  });
});

describe('the side panel’s foot and headings', () => {
  it('names its headings as headings, in the letters they are given', async () => {
    setup();
    const tree = await render(React.createElement(SeatLayerPickerWidePanelHeading, { children: 'Your seats', seats: true }));
    const heading = tree.root.findByType('Text' as never);
    expect(heading.props).toMatchObject({ accessibilityRole: 'header', children: 'Your seats' });
    expect(flat(heading.props.style).textTransform).toBeUndefined();
  });

  it('says there are no seats yet, in the ink of the panel', async () => {
    setup();
    const tree = await render(React.createElement(SeatLayerPickerWideSummary));
    expect(texts(tree.root)).toContain('noSeatsSelected');
    expect(tree.root.findAllByType('Text' as never).some((node) => flat(node.props.style).color === '#172033')).toBe(true);
  });

  it('is off with an empty cart, and names the way to seats that is there', async () => {
    const label = async (beside: boolean) => {
      const tree = await render(React.createElement(SeatLayerBestSeatsBesideProvider, {
        value: beside, children: React.createElement(SeatLayerBookButton, { onCheckout: () => undefined }),
      }));
      const { accessibilityLabel, disabled } = tree.root.findByProps({ testID: 'seatlayer-cart-checkout' }).props;
      return [accessibilityLabel, disabled];
    };
    setup();
    expect(await label(true)).toEqual(['findBestSeatsCta', true]);
    expect(await label(false)).toEqual(['selectSeats', true]);
    // A page that cannot find seats has only the map.
    scope.controller.mapController.supportsPickerCommand = (name: string) => name !== 'picker.bestAvailable';
    expect(await label(true)).toEqual(['selectSeats', true]);
  });
});

describe('the side panel until the first snapshot', () => {
  it('breathes, stands still under reduced motion, and says nothing to a screen reader', async () => {
    setup({ snapshot: undefined });
    let tree = await render(React.createElement(SeatLayerPickerWidePanelLoading));
    expect(loops.started).toBe(1);
    for (const bars of tree.root.findAllByType('Animated.View' as never)) {
      expect(bars.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
    }
    expect(texts(tree.root)).toEqual(['ticketPrices']);
    await act(async () => { tree.unmount(); });
    expect(loops.stopped).toBe(1);
    reduced = true;
    tree = await render(React.createElement(SeatLayerPickerWidePanelLoading));
    expect(loops.started).toBe(1);
  });
});
