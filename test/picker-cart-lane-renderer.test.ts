import React from 'react';
import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const announced: string[] = [];
vi.mock('react-native', () => ({
  AccessibilityInfo: {
    addEventListener: () => ({ remove: () => {} }),
    announceForAccessibility: (message: string) => { announced.push(message); },
    isReduceMotionEnabled: async () => false,
  },
  Animated: {
    View: 'Animated.View',
    Value: class { interpolate() { return 'interpolated'; } setValue() {} stopAnimation() {} },
    delay: () => ({ start: () => {}, stop: () => {} }),
    loop: () => ({ start: () => {}, stop: () => {} }),
    sequence: () => ({ start: () => {}, stop: () => {} }),
    spring: () => ({ start: () => {}, stop: () => {} }),
    timing: () => ({ start: () => {}, stop: () => {} }),
  },
  Easing: { bezier: () => 'easing', linear: 'linear' },
  Image: 'Image',
  LayoutAnimation: { configureNext: () => {} },
  PanResponder: { create: () => ({ panHandlers: {} }) },
  Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
  useWindowDimensions: () => ({ width: 390, height: 800 }), I18nManager: { isRTL: false },
  StyleSheet: { create: <T,>(value: T) => value, hairlineWidth: 1, flatten: (value: unknown) => value },
}));
let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({
  useSeatLayerPickerScope: () => scope,
  SeatLayerPickerScopeReprovider: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('ScopeReprovider', undefined, children),
}));
import { SeatLayerPickerHeaderView } from '../src/picker/header';
import { SeatLayerCartList } from '../src/picker/SeatLayerCartList';
import { SeatLayerBestSeatsForm } from '../src/picker/SeatLayerBestSeatsForm';
import { SeatLayerPickerToastLayer } from '../src/picker/SeatLayerPickerToast';
import { SeatLayerToastQueue } from '../src/picker/toastQueue';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatLayerSheetRestoreFraction } from '../src/picker/sheetDrag';
import { SeatLayerPickerUiGlyph } from '../src/picker/uiGlyph';

async function render(element: React.ReactElement) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => { renderer = create(element); });
  return renderer;
}

function theme() {
  return {
    colors: {
      accent: '#0066ff', background: '#f7f7f8', divider: '#d9d9de', error: '#b00020',
      mutedText: '#5a5a63', onAccent: '#ffffff', surface: '#ffffff', text: '#111114',
    },
    roles: {
      header: { background: '#ffffff', foreground: '#111114', border: '#d9d9de' },
      sheet: { background: '#fff', border: '#ccc' },
      notice: { background: '#fff', border: '#ccc' },
    },
    radii: { sheet: 14 },
    fontFamily: undefined,
  } as any;
}

function setupScope(over: Record<string, unknown> = {}) {
  const removed: unknown[][] = [];
  const snapshot: any = {
    sessionId: 's', revision: 1, event: { salesClosed: false, name: 'Arena night' },
    branding: { attributionRequired: false }, map: { buyerView: 'map', categoryFilter: [] },
    cartLines: [], selection: [], categories: [], bestAvailableZones: [], sections: [],
    hold: { active: false, owner: 'picker' }, maxSelection: 6, currency: 'EUR',
    selectionValidity: { isValid: true },
  };
  const controller: Record<string, any> = {
    getSnapshot: () => snapshot,
    removeCartLine: async (...args: unknown[]) => { removed.push(args); },
    bestAvailable: async () => {},
    supportsFrameSeat: false,
    frameSeat: async () => ({ dy: 0 }),
    openSeatView: async () => {},
    mapController: {
      isReady: true,
      supportsPickerCapability: () => true,
      supportsPickerCommand: () => true,
    },
  };
  scope = {
    controller, snapshot, sessionId: 1, isSessionActive: () => true, pendingSeat: null,
    readOnly: false, isBusy: false, isReady: true, holdLapsed: false, presentation: { prompt: null },
    claimViewportInsetBand: () => ({ set: () => {}, remove: () => {} }), claimPrompt: () => undefined,
    resolvedTheme: theme(), styles: {},
    formatMoney: (amount: number, currency: string) => `${currency === 'EUR' ? '€' : ''}${amount}`,
    strings: { translate: (key: string) => key }, reportError: () => {},
    blocksCheckout: false, busyAction: null, clearError: () => {}, setBusyAction: () => {}, emitHaptic: () => {},
    ...over,
  };
  return { controller, removed, snapshot };
}

const headerProps = {
  closeLabel: 'close',
  heldFor: (clock: string) => clock,
  removeInset: () => {},
  reportError: () => {},
  reportInset: () => {},
  theme: theme(),
  title: 'Arena night',
};

describe('§3.1 header renderer', () => {
  it('sits on the picker ground at its generated height with a letter mark and a 26 pt close ring', async () => {
    const renderer = await render(React.createElement(SeatLayerPickerHeaderView, {
      ...headerProps, brandName: 'Riverside Hall', onClose: () => {},
    }));
    const root = renderer.root.findByProps({ accessibilityRole: 'header' });
    const flattened = (root.props.style as unknown[]).filter(Boolean) as Record<string, unknown>[];
    // The ground and its ink are resolved as a PAIR through the header's slot.
    expect(flattened.some((style) => style.backgroundColor === '#ffffff')).toBe(true);
    // The rail beneath it is the first surface, so the header carries no line
    // of its own: two grounds meeting is the boundary, and a hairline as well
    // read as a rule drawn through one plate.
    expect(flattened.some((style) => 'borderBottomWidth' in style)).toBe(false);
    expect(flattened.some((style) => style.height === seatLayerPickerTokens.size.headerHeight)).toBe(true);
    // The venue-and-date meta line is NOT drawn on a phone.
    const output = JSON.stringify(renderer.toJSON());
    expect(output).toContain('Arena night');
    expect(output).toContain('"R"');
    const ring = renderer.root.findByProps({ testID: 'seatlayer-header-close' })
      .findAll((node) => Array.isArray(node.props.style) && node.props.style.some((style: any) =>
        style && style.width === seatLayerPickerTokens.size.headerCloseSize &&
        style.borderRadius === seatLayerPickerTokens.radius.pill));
    expect(ring).toHaveLength(1);
    // The press target is expanded past the touch floor: the ring carries ten
    // points of reach on each side, so it ends ten points from the trailing
    // edge while the target still runs out to the corner.
    expect(renderer.root.findByProps({ testID: 'seatlayer-header-close' })
      .props.style({ pressed: false })[0]).toMatchObject({
      width: seatLayerPickerTokens.size.headerCloseSize + 20,
      height: seatLayerPickerTokens.size.minimumHitTarget,
    });
  });

  it('keeps the hold pill up for the whole hold, whoever owns it', async () => {
    const now = 1_000_000;
    const props = (owner: string, showHoldPill?: boolean) => React.createElement(SeatLayerPickerHeaderView, {
      ...headerProps, clock: () => now, hold: { active: true, expiresAt: now + 605_000, owner },
      ...(showHoldPill === undefined ? {} : { showHoldPill }),
    });
    const picker = await render(props('picker'));
    const pill = picker.root.findByProps({ testID: 'seatlayer-header-hold-pill' });
    expect(JSON.stringify(picker.toJSON())).toContain('10:05');
    expect(pill.props.accessibilityLiveRegion).toBe('polite');
    // The reference draws the clock on a hold handed to the host too: the
    // buyer's time is running either way (§3.1).
    const host = await render(props('host'));
    expect(host.root.findAllByProps({ testID: 'seatlayer-header-hold-pill' })).toHaveLength(1);
    expect(JSON.stringify(host.toJSON())).toContain('10:05');
    // The one way it goes away is the host asking, through `showHoldPill`.
    const off = await render(props('host', false));
    expect(off.root.findAllByProps({ testID: 'seatlayer-header-hold-pill' })).toHaveLength(0);
  });

  it('keeps a pill eight points clear of the edge where no close control follows it', async () => {
    const now = 1_000_000;
    const hold = { active: true, expiresAt: now + 605_000, owner: 'picker' };
    const trailing = async (extra: object) => {
      const bar = await render(React.createElement(SeatLayerPickerHeaderView, {
        ...headerProps, clock: () => now, onClose: undefined, ...extra,
      }));
      const row = bar.root.findByProps({ accessibilityRole: 'header', numberOfLines: 1 }).parent!.parent!;
      return Object.assign({}, ...[row.props.style].flat()).paddingRight;
    };
    expect(await trailing({ hold })).toBe(8);
    expect(await trailing({ hold, holdCountdown: React.createElement('View') })).toBe(8);
    expect(await trailing({ hold, holdCountdown: null })).toBe(0);
    expect(await trailing({ salesClosed: true, salesClosedLabel: 'Sales closed' })).toBe(8);
    expect(await trailing({})).toBe(0);
    expect(await trailing({ hold, onClose: () => undefined })).toBe(0);
  });

  it('says the throttled sentence rather than the running clock', async () => {
    const now = 1_000_000;
    const said: string[] = [];
    const renderer = await render(React.createElement(SeatLayerPickerHeaderView, {
      ...headerProps,
      announceHold: (key: string, count: number) => { said.push(`${key}:${count}`); return `${key}:${count}`; },
      clock: () => now,
      hold: { active: true, expiresAt: now + 600_000, owner: 'picker' },
    }));
    expect(renderer.root.findByProps({ testID: 'seatlayer-header-hold-pill' }).props.accessibilityLabel)
      .toBe('holdMinutesLeft:10');
    expect(said).toEqual(['holdMinutesLeft:10']);
  });

  it('draws the neutral sales-closed pill with its padlock', async () => {
    const renderer = await render(React.createElement(SeatLayerPickerHeaderView, {
      ...headerProps, salesClosed: true, salesClosedLabel: 'Sales are closed',
    }));
    const pill = renderer.root.findByProps({ testID: 'seatlayer-header-sales-closed-pill' });
    expect(pill.props.accessibilityLabel).toBe('Sales are closed');
    // Drawn in the words' own ink: an emoji keeps the platform's colours.
    expect(pill.findAllByType(SeatLayerPickerUiGlyph).map((node: any) => node.props.name)).toEqual(['padlock']);
    expect(pill.findAllByType('Text' as any).map((node: any) => node.children[0])).toEqual(['Sales are closed']);
    // Long words leave the event's name the other half of the header.
    expect(Object.assign({}, ...pill.props.style)).toMatchObject({ maxWidth: '50%' });
  });
});

describe('§3.10.2 cart cards', () => {
  const line = (over: Record<string, unknown> = {}) => ({
    lineKey: 'one', label: 'A-1', objectId: 'one', quantity: 1, unitPrice: 25, currency: 'EUR',
    sectionLabel: '103', rowLabel: 'A', seatNumber: '9', ...over,
  });

  it('draws a bordered card at the generated height, in words that are never cut', async () => {
    const runtime = setupScope();
    runtime.snapshot.cartLines = [line()];
    const renderer = await render(React.createElement(SeatLayerCartList));
    // THE PLATE IS GONE: one card per ticket, on its own surface, at the
    // generated corner — not a bordered list inside a bordered sheet.
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-plate' })).toHaveLength(0);
    const card = renderer.root.findByProps({ testID: 'seatlayer-cart-card' });
    expect((card.props.style as any[])[0]).toMatchObject({
      backgroundColor: '#ffffff',
      borderRadius: seatLayerPickerTokens.size.cartCardRadius,
      minHeight: seatLayerPickerTokens.size.cartCardMinHeight,
      opacity: 1,
    });
    const texts = card.findAllByType('Text' as never);
    // One run: the words quiet, the place and the values in the ink.
    const words = renderer.root.findByProps({ testID: 'seatlayer-cart-card-words' });
    expect(words.props.numberOfLines).toBeUndefined();
    expect((words.props.style as any[])[0]).toMatchObject({
      color: '#5a5a63',
      fontSize: seatLayerPickerTokens.type.cartText.size,
      lineHeight: seatLayerPickerTokens.size.cartLineHeight,
    });
    expect(words.findAllByType('Text' as never).slice(1).map((node) => [node.props.children, node.props.style.color]))
      .toEqual([['103', '#111114'], ['A', '#111114'], ['9', '#111114']]);
    const amount = texts.find((node) => node.props.children === '€25')!;
    expect((amount.props.style as any[])[0]).toMatchObject({
      fontSize: seatLayerPickerTokens.type.cartAmount.size,
    });
    // The FACE of the card is the one node: the name, the position and the
    // amount in one sentence, with the eye and the ✕ left outside it as their
    // own buttons.
    const face = renderer.root.findByProps({ testID: 'seatlayer-cart-card-face' });
    expect(face.props.accessible).toBe(true);
    expect(face.props.accessibilityLabel).toContain('103 · rowWord A · seatWord 9');
    expect(card.props.accessible).toBe(false);
  });

  it('draws a dashed outline round what the picker does not hold yet', async () => {
    const runtime = setupScope();
    runtime.snapshot.hold = { active: true, owner: 'picker' };
    runtime.snapshot.cartLines = [
      line({ held: true, label: 'A-1', lineKey: '1', seatNumber: '1' }),
      line({ held: false, label: 'A-2', lineKey: '2', seatNumber: '2' }),
      line({ held: false, label: 'B-5', lineKey: '5', rowLabel: 'B', seatNumber: '5' }),
    ];
    const outlines = async () => {
      const renderer = await render(React.createElement(SeatLayerCartList));
      const chips = renderer.root.findAllByProps({ testID: 'seatlayer-cart-seat' });
      const cards = renderer.root.findAllByProps({ testID: 'seatlayer-cart-card' });
      return {
        cards: cards.map((card) => (card.props.style as any[])[0].borderStyle),
        chips: chips.map((chip) => (chip.children[0] as any).props.style.borderStyle),
      };
    };
    expect(await outlines()).toEqual({ cards: ['dashed'], chips: [undefined, 'dashed'] });
    // With a hold of the app the lock says which seats are on it: the new seat
    // of their row has a card of its own.
    runtime.snapshot.hold.owner = 'host';
    expect(await outlines()).toEqual({ cards: [undefined, undefined, undefined], chips: [] });
  });

  /** Seats 1, 2, … of row A, each with the seat behind it. */
  const row = (runtime: ReturnType<typeof setupScope>, seats: readonly Record<string, any>[]) => {
    runtime.snapshot.cartLines = seats.map(({ seat: _seat, ...over }, index) => line({
      label: `A-${index + 1}`, lineKey: `line-${index + 1}`, objectId: `seat-${index + 1}`,
      seatId: `seat-${index + 1}`, seatNumber: String(index + 1), ...over,
    }));
    runtime.snapshot.selection = seats.map(({ seat }, index) => ({ id: `seat-${index + 1}`, label: `A-${index + 1}`, ...seat }));
  };
  const words = (node: any): string => typeof node === 'string' ? node.replace(/\u00a0/gu, ' ') : node.children.map(words).join('');
  const drawn = (renderer: any) => renderer.root.findAll((node: any) => node.type === 'Text' && node.parent?.type !== 'Text')
    .map(words);

  it('draws the seats of one row on one card, with the row and the price once', async () => {
    const runtime = setupScope();
    row(runtime, [{}, {}, {}]);
    const renderer = await render(React.createElement(SeatLayerCartList));
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-row' })).toHaveLength(1);
    expect(drawn(renderer)).toEqual(['103 · rowWord A', '3 × €25', '1', '2', '3']);
    // The row is said first, then each seat with its price, then its ×.
    expect(renderer.root.findByProps({ testID: 'seatlayer-cart-row-head' }).props.accessibilityLabel)
      .toBe('103 · rowWord A, seatsFree');
    expect(renderer.root.findAll((node: any) => node.type === 'Pressable').map((node) => node.props.accessibilityLabel).slice(0, 2))
      .toEqual(['103 · rowWord A · seatWord 1, €25', 'removeSeat 103 1']);
  });

  it('says each price once, beside the seats that cost it', async () => {
    const runtime = setupScope();
    row(runtime, [{}, { unitPrice: 15 }, {}]);
    expect(drawn(await render(React.createElement(SeatLayerCartList))))
      .toEqual(['103 · rowWord A · seatsFree', '1', '3', '2 × €25', '2', '€15']);
  });

  it('lists the seats one under the other where one of them has a note', async () => {
    const runtime = setupScope();
    row(runtime, [{ seat: { commercial: { restrictedView: true } } }, {}]);
    expect(drawn(await render(React.createElement(SeatLayerCartList))))
      .toEqual(['103 · rowWord A · seatsFree', 'seatWord 1', 'restrictedView', '€25', 'seatWord 2', '€25']);
  });

  it('takes one seat of a row out, and fades only that one', async () => {
    const runtime = setupScope();
    row(runtime, [{}, {}]);
    const taken: unknown[] = [];
    runtime.controller.removeCartLine = (label: unknown) => { taken.push(label); return new Promise<void>(() => {}); };
    const renderer = await render(React.createElement(SeatLayerCartList));
    const cross = () => renderer.root.findAll((node: any) => node.type === 'Pressable' && node.props.testID === 'seatlayer-cart-card-remove');
    await act(async () => { cross()[1]!.props.onPress(); });
    expect(taken).toEqual(['A-2']);
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-seat' })).toHaveLength(1);
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-seat-removing' })).toHaveLength(1);
    expect(cross().map((node) => node.props.disabled)).toEqual([false, true]);
  });

  it('gives every × of a row a whole touch target, and the chip half of one more', async () => {
    const runtime = setupScope();
    row(runtime, [{}, {}]);
    const renderer = await render(React.createElement(SeatLayerCartList));
    const { cartChipHeight, cartChipMinWidth, minimumHitTarget } = seatLayerPickerTokens.size;
    const [chip] = renderer.root.findAllByProps({ testID: 'seatlayer-cart-seat' });
    expect(chip!.props.style).toMatchObject({
      minHeight: minimumHitTarget, minWidth: cartChipMinWidth + (minimumHitTarget - cartChipHeight) / 2,
    });
    expect(chip!.findByProps({ testID: 'seatlayer-cart-card-remove' }).props.style)
      .toEqual({ height: minimumHitTarget, width: minimumHitTarget });
  });

  it('says the seat\'s notes ONCE and in words, under a hairline inside the card', async () => {
    const runtime = setupScope();
    runtime.snapshot.cartLines = [line({ seatId: 'seat-1' })];
    runtime.snapshot.selection = [{
      id: 'seat-1', label: 'A-1', accessibility: ['wheelchair'], wheelchairSpaceType: 'no-seat',
      commercial: { restrictedView: true, premium: true, note: 'Pillar at the aisle end' },
    }];
    const renderer = await render(React.createElement(SeatLayerCartList));
    const notes = renderer.root.findByProps({ testID: 'seatlayer-cart-card-notes' });
    const rows = notes.findAllByType('Text' as never)
      .filter((node) => Array.isArray(node.props.style) === false && node.props.style?.fontSize);
    // The provision replaces the plain wheelchair accommodation, restricted and
    // premium are SEPARATE rows, and the organizer's sentence rides the first
    // selling mark rather than standing on a line of its own.
    expect(rows).toHaveLength(3);
    expect(JSON.stringify(renderer.toJSON())).toContain('Pillar at the aisle end');
    expect(rows[0]!.props.style.fontSize).toBe(seatLayerPickerTokens.type.cartNoteText.size);
    // No glyphs here: the icon rows belong to the seat card (§3.8), and drawing
    // both made the cart read as the same fact printed twice.
    expect(notes.findAllByProps({ testID: 'seatlayer-seat-note-icon' })).toHaveLength(0);
  });

  it('fades a pressed card to the generated opacity, makes its × inert, and restores it on failure', async () => {
    const runtime = setupScope();
    runtime.snapshot.cartLines = [line()];
    let fail = false;
    runtime.controller.removeCartLine = async () => { if (fail) throw new Error('server'); };
    const renderer = await render(React.createElement(SeatLayerCartList));
    let resolve!: () => void;
    runtime.controller.removeCartLine = () => new Promise<void>((done) => { resolve = () => done(); });
    await act(async () => { renderer.root.findByProps({ testID: 'seatlayer-cart-card-remove' }).props.onPress(); });
    const removing = renderer.root.findByProps({ testID: 'seatlayer-cart-card-removing' });
    expect((removing.props.style as any[])[0]).toMatchObject({
      opacity: seatLayerPickerTokens.opacity.removing,
    });
    expect(renderer.root.findByProps({ testID: 'seatlayer-cart-card-remove' }).props.accessibilityState)
      .toMatchObject({ disabled: true });
    // A reply that left the line standing brings the card back.
    await act(async () => { resolve(); await Promise.resolve(); await Promise.resolve(); });
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-card-removing' })).toHaveLength(0);
    expect(fail).toBe(false);
  });

  it('washes a held card and locks its mark, and keeps its remove control', async () => {
    const runtime = setupScope();
    runtime.snapshot.hold = { active: true, owner: 'host' };
    runtime.snapshot.cartLines = [line()];
    const renderer = await render(React.createElement(SeatLayerCartList));
    const lock = renderer.root.findByProps({ testID: 'seatlayer-cart-held-lock' });
    // Drawn, never an emoji: the platform paints U+1F512 in its own colours,
    // and the one state with consequences has to survive both the accent and
    // greyscale.
    expect(JSON.stringify(renderer.toJSON())).not.toContain('\u{1F512}');
    expect(lock.findAllByType('Text' as never)).toHaveLength(0);
    expect(lock.findAllByType('View' as never).length).toBeGreaterThanOrEqual(2);
    // The dot it replaces is not drawn as well.
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-card-dot' })).toHaveLength(0);
    // §3.13.13 — the × stays: pressing it is how a buyer whose hold the host
    // owns is told the state, and how a held card releases one seat.
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-card-remove' }).length)
      .toBeGreaterThan(0);
  });

  it('takes the map to the seat and KEEPS the sheet open when a card is pressed', async () => {
    const framed: unknown[][] = [];
    const sheet: unknown[] = [];
    const runtime = setupScope({ setPresentation: (event: unknown) => sheet.push(event) });
    runtime.controller.supportsFrameSeat = true;
    runtime.controller.frameSeat = async (...args: unknown[]) => { framed.push(args); };
    runtime.snapshot.cartLines = [line({ seatId: 'seat-1' })];
    runtime.snapshot.selection = [{ id: 'seat-1', label: 'A-1' }];
    const renderer = await render(React.createElement(SeatLayerCartList));
    await act(async () => { renderer.root.findByProps({ testID: 'seatlayer-cart-card-face' }).props.onPress(); });
    expect(framed[0]![0]).toBe('seat-1');
    expect(framed[0]![1]).toMatchObject({ fraction: seatLayerSheetRestoreFraction });
    // Both platforms: the sheet stays. A tap on a cart card asks
    // "where is this one?", and closing the list the buyer was reading through
    // to answer it made checking a second seat cost a re-open every time.
    expect(sheet).toEqual([]);
  });

  it("leaves the card's keys outside its one spoken node (§4.10)", async () => {
    const runtime = setupScope();
    runtime.controller.supportsFrameSeat = true;
    runtime.controller.frameSeat = async () => undefined;
    runtime.snapshot.cartLines = [line({ seatId: 'seat-1' })];
    runtime.snapshot.selection = [{ id: 'seat-1', label: 'A-1' }];
    const renderer = await render(React.createElement(SeatLayerCartList));
    const face = renderer.root.findByProps({ testID: 'seatlayer-cart-card-face' });
    // An accessible box around the whole ticket folds both keys into the
    // sentence on iOS, and a buyer using VoiceOver can then see the ink and
    // never reach it.
    expect(face.findAllByProps({ testID: 'seatlayer-cart-card-remove' })).toHaveLength(0);
    const card = renderer.root.findByProps({ testID: 'seatlayer-cart-card' });
    expect(card.findAllByProps({ testID: 'seatlayer-cart-card-remove' })).toHaveLength(1);
  });

  it('draws one card per cart line, with no run model left to fold them', async () => {
    // The folded runs and the `+N more` row went with the dense tokens; the
    // collapsed sheet caps the list and scrolls instead.
    const runtime = setupScope();
    runtime.snapshot.cartLines = Array.from({ length: 6 }, (_, index) => line({
      lineKey: `l-${index}`, label: `L-${index}`, objectId: `l-${index}`,
      sectionLabel: `S${index}`, seatNumber: String(index),
    }));
    const renderer = await render(React.createElement(SeatLayerCartList));
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-more-row' })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-cart-card' })).toHaveLength(6);
  });
});

describe('§3.11 best-seats form', () => {
  it('gives each decision its own row, omits a single-category select and drops the zone row', async () => {
    const runtime = setupScope();
    runtime.snapshot.categories = [{ key: 'adult', label: 'Adult' }];
    let renderer = await render(React.createElement(SeatLayerBestSeatsForm));
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-best-seats-category' })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-best-seats-zone' })).toHaveLength(0);
    runtime.snapshot.categories = [{ key: 'adult', label: 'Adult' }, { key: 'child', label: 'Child' }];
    runtime.snapshot.bestAvailableZones = [{ id: 'z1', label: 'Front' }];
    renderer = await render(React.createElement(SeatLayerBestSeatsForm));
    const select = renderer.root.findByProps({ testID: 'seatlayer-best-seats-category' });
    expect(select.props.style).toMatchObject({ alignSelf: 'stretch' });
    expect(select.findAll((node) => Array.isArray(node.props.style) && node.props.style.some((style: any) =>
      style && style.height === seatLayerPickerTokens.size.bestSeatsSelectHeight &&
      style.borderRadius === seatLayerPickerTokens.radius.control))).toHaveLength(1);
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-best-seats-zone' })).toHaveLength(1);
    expect(renderer.root.findByProps({ testID: 'seatlayer-best-seats-stepper' }).props.style)
      .toMatchObject({
        width: seatLayerPickerTokens.size.bestSeatsStepperWidth,
        height: seatLayerPickerTokens.size.minimumHitTarget,
      });
  });

  it('carries a one-line title and hides its sentence behind a ⓘ', async () => {
    const runtime = setupScope();
    runtime.snapshot.categories = [{ key: 'adult', label: 'Adult' }];
    const renderer = await render(React.createElement(SeatLayerBestSeatsForm));
    const title = renderer.root.findByProps({ testID: 'seatlayer-best-seats-title' });
    // SHORT on purpose, and it shrinks by truncating: the long form wrapped
    // onto a second line above a card whose whole point is that it is compact.
    expect(title.props.children).toBe('findSeatsTogether');
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.ellipsizeMode).toBe('tail');
    // The explanation rides an ⓘ right after the title, not under it.
    expect(renderer.root.findAllByProps({ testID: 'seatlayer-best-seats-about-text' })).toHaveLength(0);
    const about = renderer.root.findByProps({ testID: 'seatlayer-best-seats-about' });
    expect(about.props.accessibilityLabel).toBe('aboutBestSeats');
    expect(about.props.accessibilityState).toMatchObject({ expanded: false });
    await act(async () => { about.props.onPress(); });
    expect(renderer.root.findByProps({ testID: 'seatlayer-best-seats-about-text' }).props.children)
      .toBe('closestGroupChosenInstantly');
  });

  it('says findBestSeats at rest and findingBestSeats while it works', async () => {
    const runtime = setupScope();
    runtime.snapshot.categories = [{ key: 'adult', label: 'Adult' }];
    let resolve!: () => void;
    runtime.controller.bestAvailable = () => new Promise<void>((done) => { resolve = () => done(); });
    const renderer = await render(React.createElement(SeatLayerBestSeatsForm));
    expect(JSON.stringify(renderer.toJSON())).toContain('findBestSeats');
    // Large text takes another line, and the button grows with it.
    const action = renderer.root.findByProps({ testID: 'seatlayer-best-seats-action' });
    expect(action.findAllByType('Text' as never).every((node) => node.props.numberOfLines === undefined)).toBe(true);
    const paint = Object.assign({}, ...[action.findAllByType('View' as never)[0]!.props.style].flat(3).filter(Boolean));
    expect([paint.height, paint.minHeight]).toEqual([undefined, 44]);
    await act(async () => { renderer.root.findByProps({ testID: 'seatlayer-best-seats-action' }).props.onPress(); });
    expect(JSON.stringify(renderer.toJSON())).toContain('findingBestSeats');
    await act(async () => { resolve(); await Promise.resolve(); await Promise.resolve(); });
  });
});

describe('§3.12 toast surface', () => {
  it('centres one card above the lift, announces it outright, and gives the action a 44 pt box', async () => {
    setupScope();
    announced.length = 0;
    const queue = new SeatLayerToastQueue({
      setTimeout: () => 1, clearTimeout: () => {},
    });
    queue.show({ message: 'Sales are closed for this event.', tone: 'warning', actionLabel: 'Retry', onAction: () => {} });
    const renderer = await render(React.createElement(SeatLayerPickerToastLayer, { queue }));
    expect(renderer.root.findByProps({ testID: 'seatlayer-picker-toast-layer' }).props.style[0])
      .toMatchObject({ alignItems: 'center', bottom: seatLayerPickerTokens.size.toastCardLift });
    const card = renderer.root.findByProps({ testID: 'seatlayer-picker-toast' });
    expect(card.props.accessibilityLiveRegion).toBe('polite');
    // Tones change only the border; a warning takes the accent.
    expect((card.props.style as any[])[0]).toMatchObject({ borderColor: '#0066ff', borderRadius: 16 });
    expect(announced).toEqual(['Sales are closed for this event.']);
    expect(renderer.root.findByProps({ testID: 'seatlayer-picker-toast-action' }).props.style)
      .toMatchObject({
        height: seatLayerPickerTokens.size.minimumHitTarget,
        minWidth: seatLayerPickerTokens.size.minimumHitTarget,
      });
  });

  it('draws nothing when the queue is empty', async () => {
    setupScope();
    const queue = new SeatLayerToastQueue({ setTimeout: () => 1, clearTimeout: () => {} });
    const renderer = await render(React.createElement(SeatLayerPickerToastLayer, { queue }));
    expect(renderer.toJSON()).toBeNull();
  });
});

describe('§3.13.6 standalone hold countdown', () => {
  it('mirrors the header pill: the clock runs whoever owns the hold, and the sentence is throttled', async () => {
    setupScope();
    const { SeatLayerPickerHoldCountdownView } = await import('../src/picker/SeatLayerPickerHoldCountdown');
    const now = 1_000_000;
    const base = {
      announceHold: (key: string, count: number) => `${key}:${count}`,
      clock: () => now,
      heldFor: (clock: string) => clock,
      theme: theme(),
    };
    const picker = await render(React.createElement(SeatLayerPickerHoldCountdownView, {
      ...base, hold: { active: true, expiresAt: now + 120_000, owner: 'picker' },
    }));
    const pill = picker.root.findByProps({ testID: 'seatlayer-hold-countdown' });
    expect(pill.props.accessibilityLabel).toBe('holdMinutesLeft:2');
    expect(pill.props.accessibilityLiveRegion).toBe('polite');
    const host = await render(React.createElement(SeatLayerPickerHoldCountdownView, {
      ...base, hold: { active: true, expiresAt: now + 120_000, owner: 'host' },
    }));
    expect(host.root.findByProps({ testID: 'seatlayer-hold-countdown' })
      .props.accessibilityLabel).toBe('holdMinutesLeft:2');
  });

  it('inverts to the full accent in its last minute', async () => {
    setupScope();
    const { SeatLayerPickerHoldCountdownView } = await import('../src/picker/SeatLayerPickerHoldCountdown');
    const now = 1_000_000;
    const renderer = await render(React.createElement(SeatLayerPickerHoldCountdownView, {
      clock: () => now,
      heldFor: (clock: string) => clock,
      hold: { active: true, expiresAt: now + 45_000, owner: 'picker' },
      theme: theme(),
    }));
    const pill = renderer.root.findByProps({ testID: 'seatlayer-hold-countdown' });
    expect((pill.props.style as any[])[1]).toMatchObject({ backgroundColor: '#0066ff' });
  });
});
