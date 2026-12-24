import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', () => ({
  I18nManager: { isRTL: false }, Image: 'Image', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
  useWindowDimensions: () => ({ width: 390, height: 800 }),
  StyleSheet: { create: <T,>(value: T) => value, hairlineWidth: 1, absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } },
}));
let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({
  useSeatLayerPickerScope: () => scope,
  SeatLayerPickerScopeReprovider: ({ children }: { children: React.ReactNode }) => React.createElement('ScopeReprovider', undefined, children),
}));

import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { SeatLayerPickerFloorSelector } from '../src/picker/SeatLayerPickerFloorSelector';
import { SeatLayerPickerSectionNavigator } from '../src/picker/SeatLayerPickerSectionNavigator';
import type { SeatLayerPickerSnapshot } from '../src/picker/models';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { I18nManager } from 'react-native';

function snapshot(overrides: Partial<SeatLayerPickerSnapshot['map']> = {}): SeatLayerPickerSnapshot {
  return {
    schema: 'seatlayer.picker.snapshot/1', sessionId: 'runtime', revision: 1,
    event: { key: 'event', name: 'Event', mode: 'sale', currency: 'USD', salesClosed: false }, branding: { attributionRequired: false }, categories: [], zones: [], bestAvailableZones: [], generalAdmissionAreas: [],
    sections: [{ id: 'stalls', label: 'Stalls' }, { id: 'balcony', label: 'A long authored balcony section label' }],
    map: { rung: 'overview', viewMode: 'map', buyerView: 'map', view3DNavigationMode: 'orbit', colorblindSafe: false, hideLimitedView: false, canZoomIn: true, canZoomOut: true, categoryFilter: [], accessibilityFilter: [], focusedSectionId: 'stalls', floors: [{ id: 'ground', name: 'A long authored ground-floor label' }, { id: 'upper', name: 'Upper' }], activeFloorId: 'ground', floorMode: 'single', ...overrides },
    selection: [], maxSelection: 4, ticketCount: 0, cartLines: [], cartTotal: 0, currency: 'USD', hold: { active: false }, accessConfigured: true, accessStatus: 'available', capabilities: [], raw: null,
  };
}

function setup(initial = snapshot()) {
  let current = initial;
  const focus: string[] = []; const floors: string[] = []; const errors: unknown[] = []; const callbacks: string[] = [];
  let native = true; let sectionCommand = true; let floorCommand = true; let stack = true;
  let resolveFocus!: () => void; let resolveFloor!: () => void;
  const controller = {
    getSnapshot: () => current,
    mapController: {
      isReady: true,
      supportsPickerCapability: (name: string) => native && (name === 'native-chrome-contract-v1' || name === 'floor-stack-v1' && stack),
      supportsPickerCommand: (name: string) => name === 'picker.focusSection' ? sectionCommand : name === 'picker.setFloor' ? floorCommand : false,
    },
    focusSection: (id: string) => { focus.push(id); return new Promise<void>((done) => { resolveFocus = done; }); },
    setFloor: (id: string) => { floors.push(id); return new Promise<void>((done) => { resolveFloor = done; }); },
  };
  const publish = (sessionId = 1) => {
    scope = {
      controller, snapshot: current, sessionId, isBusy: false, readOnly: true, styles: {},
      presentation: { prompt: null },
      strings: { translate: (key: string) => key === 'allFloors' ? 'All levels' : key === 'floorWord' ? 'Floor' : key === 'close' ? 'Close' : key },
      resolvedTheme: { colors: { surface: '#fff', background: '#eee', text: '#111', accent: '#06f', onAccent: '#fff', divider: '#ccc' }, radii: { sheet: 14 }, fontFamily: 'Brand' },
      reportError: (error: unknown) => { errors.push(error); },
      back: async () => { scope = { ...scope, presentation: { prompt: null } }; return { type: 'dismissPrompt' }; },
      claimPrompt: (_owner: string, kind: string) => {
        const lease = { owner: 'floorSelector', epoch: 1, kind };
        return { lease, open: () => { scope = { ...scope, presentation: { prompt: { kind } } }; return true; }, dismiss: () => { scope = { ...scope, presentation: { prompt: null } }; return true; } };
      },
    };
  };
  publish();
  return {
    focus, floors, errors, callbacks, resolveFocus: () => resolveFocus(), resolveFloor: () => resolveFloor(),
    update: (next: SeatLayerPickerSnapshot, session = 1) => { current = next; publish(session); },
    setNative: (value: boolean) => { native = value; publish(); }, setStack: (value: boolean) => { stack = value; publish(); }, setSectionCommand: (value: boolean) => { sectionCommand = value; publish(); }, setFloorCommand: (value: boolean) => { floorCommand = value; publish(); },
    replaceController: () => { scope = { ...scope, controller: { ...controller } }; },
  };
}

describe('wide section and floor navigation', () => {
  it('hides section navigation without a native-owned, non-seat section directory', async () => {
    const runtime = setup(snapshot({ rung: 'seats' })); let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerSectionNavigator)); });
    expect(renderer.toJSON()).toBeNull();
    runtime.update(snapshot({})); (scope.snapshot as any).sections = [];
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerSectionNavigator)); });
    expect(renderer.toJSON()).toBeNull();
    runtime.update(snapshot()); runtime.setNative(false);
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerSectionNavigator)); });
    expect(renderer.toJSON()).toBeNull();
    runtime.setNative(true); runtime.setSectionCommand(false);
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerSectionNavigator)); });
    expect(renderer.toJSON()).toBeNull();
  });

  it('keeps the panel’s own look beside the 3D venue', async () => {
    const ink = async (buyerView: string) => {
      setup(snapshot({ buyerView } as never)); scope.resolvedTheme.roles = {}; let renderer!: ReactTestRenderer;
      await act(async () => { renderer = create(React.createElement(SeatLayerPickerSectionNavigator)); });
      const label = renderer.root.findByProps({ accessibilityLabel: 'A long authored balcony section label' }).findByType('Text' as any);
      return Object.assign({}, ...[label.props.style].flat(3)).color;
    };
    expect(await ink('map')).toBe('#111');
    expect(await ink('venue3d')).toBe('#111');
  });

  it('focuses an exact section once with selected, long-label and 44/40/9 geometry', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerSectionNavigator, { onSectionFocused: (id) => { runtime.callbacks.push(id); } })); });
    const balcony = renderer.root.findByProps({ accessibilityLabel: 'A long authored balcony section label' });
    expect(balcony.props.style[1]).toEqual({ minWidth: 44, minHeight: 44 });
    expect(balcony.findByType('Text' as any).props.numberOfLines).toBe(1);
    await act(async () => { balcony.props.onPress(); balcony.props.onPress(); });
    expect(runtime.focus).toEqual(['balcony']); runtime.resolveFocus();
    await act(async () => { await Promise.resolve(); });
    expect(runtime.callbacks).toEqual(['balcony']);
    expect(balcony.findByType('View' as any).props.style.at(-1).borderRadius).toBe(9);
    // The platform turns a row with the reading direction: turned here as well,
    // it would read the wrong way round.
    (I18nManager as { isRTL: boolean }).isRTL = true;
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerSectionNavigator)); });
    expect(renderer.root.findByType('ScrollView' as any).props.contentContainerStyle.flexDirection).toBe('row');
    (I18nManager as { isRTL: boolean }).isRTL = false;
  });

  it('retires a section failure after a scope/controller replacement', async () => {
    const runtime = setup(); let reject!: (error: Error) => void; let renderer!: ReactTestRenderer;
    scope.controller.focusSection = () => new Promise<void>((_, fail) => { reject = fail; });
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerSectionNavigator)); });
    await act(async () => { renderer.root.findByProps({ accessibilityLabel: 'A long authored balcony section label' }).props.onPress(); });
    runtime.replaceController(); scope = { ...scope, sessionId: 2 };
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerSectionNavigator)); });
    await act(async () => { reject(new Error('retired')); });
    expect(runtime.errors).toEqual([]);
  });

  it('keeps the current section owner through the expected seats projection, but not a replacement', async () => {
    const runtime = setup(); const observed: string[] = []; let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(React.createElement(SeatLayerPickerSectionNavigator, {
        onSectionFocused: (id) => { observed.push(id); },
      }));
    });
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'A long authored balcony section label' }).props.onPress();
      runtime.update(snapshot({ rung: 'seats', focusedSectionId: 'balcony' }));
      renderer.update(React.createElement(SeatLayerPickerSectionNavigator, {
        onSectionFocused: (id) => { observed.push(id); },
      }));
    });
    expect(renderer.toJSON()).toBeNull();
    runtime.resolveFocus();
    await act(async () => { await Promise.resolve(); });
    expect(observed).toEqual(['balcony']);

    runtime.update(snapshot());
    await act(async () => {
      renderer.update(React.createElement(SeatLayerPickerSectionNavigator, {
        onSectionFocused: (id) => { observed.push(id); },
      }));
    });
    await act(async () => { renderer.root.findByProps({ accessibilityLabel: 'A long authored balcony section label' }).props.onPress(); });
    runtime.replaceController(); scope = { ...scope, sessionId: 2 };
    await act(async () => {
      renderer.update(React.createElement(SeatLayerPickerSectionNavigator, {
        onSectionFocused: (id) => { observed.push(id); },
      }));
    });
    runtime.resolveFocus();
    await act(async () => { await Promise.resolve(); });
    expect(observed).toEqual(['balcony']);
  });

  it('gates the floor selector and sends literal all only through the stack contract', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    const trigger = renderer.root.findAllByProps({ accessibilityLabel: 'Floor, A long authored ground-floor label' })[0]!;
    expect(trigger.props.style({ pressed: false })[1]).toMatchObject({ minWidth: 44, minHeight: 44 });
    await act(async () => { trigger.props.onPress(); });
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    expect(renderer.root.findByType('ScopeReprovider' as any)).toBeTruthy();
    await act(async () => { renderer.root.findByProps({ accessibilityLabel: 'All levels' }).props.onPress(); });
    expect(runtime.floors).toEqual(['all']); runtime.resolveFloor();
    await act(async () => { await Promise.resolve(); });
    runtime.setStack(false);
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    expect(renderer.root.findAllByProps({ accessibilityLabel: 'All levels' })).toHaveLength(0);
    runtime.setFloorCommand(false);
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    expect(renderer.toJSON()).toBeNull();

    const unknown = setup(snapshot({ floorMode: 'mystery' }));
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => { renderer.root.findAllByProps({ accessibilityLabel: 'Floor, A long authored ground-floor label' })[0]!.props.onPress(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    expect(renderer.root.findAllByProps({ accessibilityLabel: 'All levels' })).toHaveLength(0);
    expect(unknown.floors).toEqual([]);
  });

  it('names the level on one small plate, and lists the levels in their order with all of them first', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    const button = renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!;
    expect(Object.assign({}, ...button.findAllByType('View' as any)[0]!.props.style.flat(3))).toMatchObject({
      backgroundColor: seatLayerPickerTokens.color.light.chrome,
      minHeight: seatLayerPickerTokens.size.levelButtonHeight,
    });
    await act(async () => { button.props.onPress(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    const rows = renderer.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.accessibilityRole === 'menuitem');
    expect(rows.map((row) => [row.props.accessibilityLabel, row.props.accessibilityState.selected])).toEqual([
      ['All levels', false], ['A long authored ground-floor label', true], ['Upper', false],
    ]);
    // The level the map is on closes the list and asks the page for nothing.
    await act(async () => { rows[1]!.props.onPress(); });
    expect(runtime.floors).toEqual([]);
    expect(scope.presentation.prompt).toBeNull();
  });

  it('sends a chosen level once, and closes the list with the press', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!.props.onPress();
      renderer.update(React.createElement(SeatLayerPickerFloorSelector));
    });
    const upper = renderer.root.findByProps({ accessibilityLabel: 'Upper' });
    await act(async () => { upper.props.onPress(); upper.props.onPress(); });
    expect(runtime.floors).toEqual(['upper']);
    expect(scope.presentation.prompt).toBeNull();
  });

  it.each([
    // The button's place in a window 390 wide, the reading direction, and where the list stands.
    ['on the start side', { width: 96, x: 12 }, false, { alignItems: 'flex-start', paddingEnd: 12, paddingStart: 12 }],
    ['on the end side', { width: 96, x: 250 }, false, { alignItems: 'flex-end', paddingEnd: 44, paddingStart: 12 }],
    ['right to left', { width: 96, x: 282 }, true, { alignItems: 'flex-start', paddingEnd: 12, paddingStart: 12 }],
  ])('opens upwards over its button, %s', async (_place, box, rtl, expected) => {
    setup(); let renderer!: ReactTestRenderer;
    (I18nManager as { isRTL: boolean }).isRTL = rtl;
    await act(async () => {
      renderer = create(React.createElement(SeatLayerPickerFloorSelector), {
        createNodeMock: () => ({
          measureInWindow: (done: (x: number, y: number, width: number, height: number) => void) => done(box.x, 700, box.width, 44),
        }),
      });
    });
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!.props.onPress();
      renderer.update(React.createElement(SeatLayerPickerFloorSelector));
    });
    const place = renderer.root.findByProps({ testID: 'seatlayer-level-list' }).parent!;
    expect(Object.assign({}, ...place.props.style)).toMatchObject({ ...expected, height: 692, top: 0 });
    (I18nManager as { isRTL: boolean }).isRTL = false;
  });

  it('closes with a press beside the list, without a choice', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    const props = { safeAreaInsets: { top: 7, right: 19, bottom: 23, left: 3 } };
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector, props)); });
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!.props.onPress();
      renderer.update(React.createElement(SeatLayerPickerFloorSelector, props));
    });
    const beside = renderer.root.findByProps({ testID: 'seatlayer-level-list-beside' });
    expect(beside.props.accessibilityLabel).toBe('Close');
    await act(async () => { beside.props.onPress(); });
    expect(runtime.floors).toEqual([]);
    expect(scope.presentation.prompt).toBeNull();
  });

  it('opens again after a choice, and after a press beside the list', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    // The picker's own render follows a press, with the list let go in the same one.
    const press = async (find: () => { props: any }) => {
      await act(async () => { find().props.onPress(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    };
    const button = () => renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!;
    const open = () => renderer.root.findByType('Modal' as any).props.visible;
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await press(button);
    await press(() => renderer.root.findByProps({ accessibilityLabel: 'Upper' }));
    expect(open()).toBe(false);
    await act(async () => { runtime.resolveFloor(); });
    await press(button);
    expect(open()).toBe(true);
    await press(() => renderer.root.findByProps({ testID: 'seatlayer-level-list-beside' }));
    expect(open()).toBe(false);
    await press(button);
    expect(open()).toBe(true);
  });

  it('lists the levels and the zones over the 3D view, and goes to each with its own command', async () => {
    const places = {
      floors: [{ id: 'ground', name: 'Ground' }, { id: 'upper', name: 'Upper' }],
      areas: [
        { id: 'north', kind: 'zone', label: 'North stand', note: 'From €60' },
        { id: 'box-a', kind: 'section', label: 'Box A', floorId: 'upper' },
      ],
    };
    const inScene = (view3DPlaces: object, overrides: object = {}) =>
      snapshot({ buyerView: 'venue3d', view3DPlaces, ...overrides } as never);
    const runtime = setup(inScene(places)); let renderer!: ReactTestRenderer;
    const changed: string[] = [];
    const render = async () => act(async () => {
      const element = React.createElement(SeatLayerPickerFloorSelector, { onFloorChanged: (id: string) => { changed.push(id); } });
      if (renderer) renderer.update(element); else renderer = create(element);
    });
    const open = async (label: string) => { await act(async () => { renderer.root.findByProps({ accessibilityLabel: label }).props.onPress(); }); await render(); };
    const rows = () => renderer.root.findAllByProps({ accessibilityRole: 'menuitem' }).filter((row) => (row.type as unknown) === 'Pressable');
    const press = async (label: string) => act(async () => { rows().find((row) => row.props.accessibilityLabel === label)!.props.onPress(); });
    await render();

    // With all of it on show the button says what there is to choose.
    await open('levelsAndAreas');
    expect(renderer.root.findAll((node) => (node.type as unknown) === 'Text' && node.props.accessibilityRole === 'header').map((node) => node.props.children))
      .toEqual(['levels', 'areas']);
    expect(rows().map((row) => row.props.accessibilityLabel)).toEqual(['All levels', 'Ground', 'Upper', 'North stand, From €60', 'Box A']);
    expect(rows().map((row) => row.props.accessibilityState.selected)).toEqual([true, false, false, false, false]);
    await press('North stand, From €60');
    expect([runtime.focus, runtime.floors]).toEqual([['north'], []]);
    runtime.update(inScene({ ...places, areaId: 'north' })); runtime.resolveFocus();
    await act(async () => { await Promise.resolve(); }); await render();

    // Then it says where the buyer is. The same area again is a choice: the
    // buyer may have turned the scene since.
    await open('levelsAndAreas, North stand');
    await press('North stand, From €60');
    expect(runtime.focus).toEqual(['north', 'north']); runtime.resolveFocus();
    await act(async () => { await Promise.resolve(); }); await render();
    expect(changed).toEqual([]);

    await open('levelsAndAreas, North stand');
    await press('Ground');
    expect(runtime.floors).toEqual(['ground']);
    runtime.update(inScene({ ...places, floorId: 'ground' })); runtime.resolveFloor();
    await act(async () => { await Promise.resolve(); }); await render();
    expect(changed).toEqual(['ground']);
    // An area of a level that is not on show is not in the list.
    await open('levelsAndAreas, Ground');
    expect(rows().map((row) => row.props.accessibilityLabel)).toEqual(['All levels', 'Ground', 'Upper', 'North stand, From €60']);
    expect(runtime.errors).toEqual([]);

    // A list with one kind has no titles, and a seat as the target no button.
    runtime.update(inScene({ floors: [], areas: places.areas }), 2); await render();
    await open('areas');
    expect(renderer.root.findAllByProps({ accessibilityRole: 'header' })).toEqual([]);
    runtime.update(inScene(places, { view3DTargetSeatId: 'seat-1', floors: [] }), 3); await render();
    expect(renderer.toJSON()).toBeNull();
  });

  it('keeps the app’s own styles on the button and in the list', async () => {
    setup(); let renderer!: ReactTestRenderer;
    scope.styles = { floorChip: { backgroundColor: '#fedcba' }, floorChipText: { color: '#abcdef' }, floorStripContainer: { backgroundColor: '#123456' } };
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!.props.onPress();
      renderer.update(React.createElement(SeatLayerPickerFloorSelector));
    });
    const drawn = (node: any) => Object.assign({}, ...[node.props.style].flat(4));
    const button = renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!;
    expect(drawn(button.findAllByType('View' as any)[0]).backgroundColor).toBe('#123456');
    expect(drawn(button.findByType('Text' as any)).color).toBe('#abcdef');
    expect(drawn(renderer.root.findByProps({ testID: 'seatlayer-level-list' })).backgroundColor).toBe('#123456');
    const row = renderer.root.findByProps({ accessibilityLabel: 'Upper' });
    expect(drawn(row.findAllByType('View' as any)[0]).backgroundColor).toBe('#fedcba');
    expect(drawn(row.findByType('Text' as any)).color).toBe('#abcdef');
    // A long name takes another line, and is never cut.
    expect(renderer.root.findByProps({ testID: 'seatlayer-level-list' }).findAllByType('Text' as any).every((node) => node.props.numberOfLines === undefined)).toBe(true);
  });

  it('keeps the chosen level’s name readable on a dark plate', async () => {
    setup(); let renderer!: ReactTestRenderer;
    const dark = { ...scope.resolvedTheme.colors, background: '#111622', surface: '#1c2233', text: '#ffffff', accent: '#c4122f' };
    scope.resolvedTheme = { ...scope.resolvedTheme, colors: dark, themeMode: 'dark' };
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'seatlayer-level-button' })[0]!.props.onPress();
      renderer.update(React.createElement(SeatLayerPickerFloorSelector));
    });
    const drawn = (node: any) => Object.assign({}, ...[node.props.style].flat(4));
    const list = renderer.root.findByProps({ testID: 'seatlayer-level-list' });
    const chosen = list.findAll((node) => node.props.accessibilityState?.selected === true)[0]!;
    const { color } = drawn(chosen.findByType('Text' as any));
    expect(color).not.toBe(dark.text);
    expect(seatLayerPickerContrastRatio(color, drawn(list).backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });

  it('backs out of the scope-owned floor modal and reports only a current rejection', async () => {
    const runtime = setup(); let renderer!: ReactTestRenderer;
    scope.controller.setFloor = async () => { throw new Error('current floor failure'); };
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => { renderer.root.findAllByProps({ accessibilityLabel: 'Floor, A long authored ground-floor label' })[0]!.props.onPress(); });
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    const modal = renderer.root.findByType('Modal' as any);
    await act(async () => { await modal.props.onRequestClose(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    expect(renderer.root.findByType('Modal' as any).props.visible).toBe(false);
    await act(async () => { renderer.root.findAllByProps({ accessibilityLabel: 'Floor, A long authored ground-floor label' })[0]!.props.onPress(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => { renderer.root.findByProps({ accessibilityLabel: 'Upper' }).props.onPress(); });
    expect(runtime.errors).toHaveLength(1);
  });

  it('retires a floor completion after scope replacement and contains observer failure', async () => {
    const runtime = setup(); let reject!: (error: Error) => void; let renderer!: ReactTestRenderer;
    scope.controller.setFloor = () => new Promise<void>((_, fail) => { reject = fail; });
    await act(async () => { renderer = create(React.createElement(SeatLayerPickerFloorSelector, { onFloorChanged: () => { throw new Error('observer'); } })); });
    await act(async () => { renderer.root.findAllByProps({ accessibilityLabel: 'Floor, A long authored ground-floor label' })[0]!.props.onPress(); renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => { renderer.root.findByProps({ accessibilityLabel: 'Upper' }).props.onPress(); });
    runtime.replaceController(); scope = { ...scope, sessionId: 2 };
    await act(async () => { renderer.update(React.createElement(SeatLayerPickerFloorSelector)); });
    await act(async () => { reject(new Error('retired')); });
    expect(runtime.errors).toEqual([]);
  });
});
