// A page double for the seat card, and a way to mount the card over it. A test
// that uses it mocks `react-native` and the picker's scope with
// `seatCardDoubles.ts`.
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach } from 'vitest';

import { createSeatLayerPickerStringResolver } from '../../src/picker/locale';
import { SeatLayerConfirmCard } from '../../src/picker/SeatLayerConfirmCard';
import { seatLayerPickerAssetLoaderFor } from '../../src/picker/seatConfirmationRemoval';
import { resolveSeatLayerPickerTheme } from '../../src/picker/theme';
import { seatCardDouble } from './seatCardDoubles';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Raw = Record<string, any>;
export const picture = 'data:image/jpeg;base64,ZHJhd24=';
export const photograph = 'data:image/jpeg;base64,cGhvdG8=';
export const photographed = { seatViewThumb: { reference: '/pub/events/event/assets/a1', kind: 'real' } };

export const seatOf = (id: string, more: Raw = {}): Raw => ({
  id, label: `label-${id}`, objectType: 'seat', categoryKey: 'gold', sectionLabel: 'Orchestra', rowLabel: 'D', seatNumber: '3',
  price: 42, currency: 'USD', ...more,
});

export interface SeatCardPageOptions {
  readonly seat?: Raw;
  /** Every seat of the selection, the pressed one among them. */
  readonly selection?: readonly Raw[];
  /** What `snapshot.capabilities` names. */
  readonly features?: readonly string[];
  readonly map?: Raw;
  readonly snapshot?: Raw;
  /** The page says what the venue's photographs are called. */
  readonly thumbnails?: boolean;
  /** What the loader brings for a photograph. */
  readonly photo?: string | null;
  /** Where the page draws a seat's view: in 3D, on the map too, or nowhere. */
  readonly draws?: 'venue3d' | 'everywhere';
  readonly drawn?: (seatId: string) => Promise<string | null>;
  /** The page can select the seats beside the pressed one. */
  readonly together?: boolean;
  readonly theme?: 'light' | 'dark';
  readonly locale?: string;
}

/** A page that has `seat` pressed, and what the card tells it. */
export function seatCardPage(options: SeatCardPageOptions = {}) {
  const seat = options.seat ?? seatOf('seat-a');
  const commands: unknown[][] = [];
  const errors: unknown[] = [];
  const cues: string[] = [];
  const retapped = new Set<(seat: unknown) => void>();
  const seatViewHeard = new Set<() => void>();
  const answered = { confirmed: 0, cancelled: 0 };
  let seatView: { seatId: string } | undefined;
  let focusAnswer: (() => Promise<void>) | undefined;
  let current: Raw = {
    schema: 'seatlayer.picker.snapshot/1', sessionId: 'runtime', revision: 1,
    event: { key: 'event', name: 'Event', mode: 'sale', currency: 'USD', salesClosed: false },
    categories: [{ key: 'gold', label: 'Gold', color: '#F5E663', price: 42 }], sections: [{ id: 'orchestra', label: 'Orchestra' }],
    map: { buyerView: 'map', ...options.map }, selection: options.selection ?? [seat], cartLines: [],
    currency: 'USD', hold: { active: false }, capabilities: options.features ?? [], ...options.snapshot,
  };
  const controller = {
    getSnapshot: () => current,
    mapController: {
      isReady: true,
      supportsPickerCapability: (name: string) => name === 'seat-view-thumbnail-v1' ? options.thumbnails === true : name === 'tiers',
      supportsPickerCommand: (name: string) => name === 'picker.setSeatTier',
    },
    supportsNativeSeatViewChrome: true,
    supportsSelectionFocus: true,
    supportsSeatsTogether: options.together === true,
    supportsSeatStill: options.draws !== undefined,
    supportsSeatStillOnMap: options.draws === 'everywhere',
    get supportsSeatView() { return current.capabilities.includes('seatView'); },
    get supportsVenue3D() { return current.capabilities.includes('venue3d'); },
    seatStill: (id: string) => { commands.push(['seatStill', id]); return (options.drawn ?? (async () => picture))(id); },
    setSelectionFocus: (id: string | null, more?: { count?: number }) => {
      commands.push(more?.count === undefined ? ['focus', id] : ['focus', id, more.count]);
      return focusAnswer?.() ?? Promise.resolve();
    },
    setSeatTier: async (id: string, tierId: string) => { commands.push(['tier', id, tierId]); },
    removeCartLine: async (label: string) => { commands.push(['removeCartLine', label]); },
    openSeatView: async (id: string) => { commands.push(['seatView', id]); page.covers(id); },
    setBuyerView: async (view: string, more: Raw) => { commands.push(['venue3d', more.flyToSeatId]); page.says({ map: { buyerView: view } }); },
    subscribeSeatRetap: (listener: (value: unknown) => void) => { retapped.add(listener); return () => retapped.delete(listener); },
    getSeatView: () => seatView,
    subscribeSeatView: (listener: () => void) => { seatViewHeard.add(listener); return () => seatViewHeard.delete(listener); },
  };
  const theme = resolveSeatLayerPickerTheme({ themeMode: options.theme ?? 'light' });
  seatCardDouble.scope = {
    controller, snapshot: current, pendingSeat: seat, sessionId: 1, isBusy: false, isReady: true, readOnly: false,
    configuration: { event: 'event', buyerAccessToken: { token: 't' } }, styles: {}, resolvedTheme: theme,
    confirmPending: () => { answered.confirmed += 1; page.set({ pendingSeat: null }); },
    cancelPending: async () => { answered.cancelled += 1; page.set({ pendingSeat: null }); return true; },
    emitHaptic: (cue: string) => { cues.push(cue); },
    reportError: (error: unknown) => { errors.push(error); },
    formatMoney: (amount: number, currency: string) => `${currency === 'USD' ? '$' : `${currency} `}${amount}`,
    strings: createSeatLayerPickerStringResolver({ locale: options.locale ?? 'en' }),
  };
  const loader = seatLayerPickerAssetLoaderFor(seatCardDouble.scope as never)!;
  const loads: string[] = [];
  loader.load = async (reference: string) => { loads.push(reference); return options.photo ?? undefined; };
  const page = {
    answered, commands, controller, cues, errors, loads,
    theme: theme.colors as Raw,
    /** What the card asked of the page with one command, in order. */
    asked: (command: string) => commands.filter(([name]) => name === command),
    set: (next: Raw) => { seatCardDouble.scope = { ...seatCardDouble.scope, ...next }; },
    /** The page reports something new. */
    says: (next: Raw) => {
      current = { ...current, revision: current.revision + 1, ...next };
      page.set({ snapshot: current });
    },
    /** The view from a seat covers the map, or leaves it. */
    covers: (seatId?: string) => {
      seatView = seatId === undefined ? undefined : { seatId };
      for (const listener of [...seatViewHeard]) listener();
    },
    retap: (value: unknown = seat) => { for (const listener of [...retapped]) listener(value); },
    /** How long the page takes to answer the next numbers of seats. */
    answersFocus: (answer: (() => Promise<void>) | undefined) => { focusAnswer = answer; },
  };
  return page;
}

const mounted: ReactTestRenderer[] = [];

/** Puts every double back, and takes every card down. */
export function useSeatCardStage(): void {
  beforeEach(() => { seatCardDouble.reset(); });
  afterEach(async () => { await act(async () => { for (const tree of mounted.splice(0)) tree.unmount(); }); });
}

export async function mountElement(element: React.ReactElement): Promise<ReactTestRenderer> {
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(element, { createNodeMock: () => ({ measureInWindow: (done: (...box: number[]) => void) => done(30, 400, 330, 200) }) }); });
  mounted.push(tree);
  return tree;
}

/** The card and what a test asks of it. */
export async function mountSeatCard(props: Raw = {}, Card: React.ComponentType<any> = SeatLayerConfirmCard) {
  let own = props;
  const tree = await mountElement(React.createElement(Card, own));
  return seatCardOf(tree, () => React.createElement(Card, own), (next) => { own = next; });
}

export function seatCardOf(tree: ReactTestRenderer, element: () => React.ReactElement, use: (props: Raw) => void = () => undefined) {
  const all = (testID: string): ReactTestInstance[] =>
    tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === testID);
  const one = (testID: string): ReactTestInstance => {
    const [node] = all(testID);
    if (node === undefined) throw new Error(`There is no "${testID}" on the card.`);
    return node;
  };
  const words = (testID: string) => all(testID).map((node) => said(node)).join('|');
  const card = {
    tree, all, one, words,
    has: (testID: string) => all(testID).length > 0,
    get up() { return tree.toJSON() !== null; },
    style: (testID: string) => styleOf(one(testID)),
    /** Every word that is drawn, in reading order. */
    texts: () => tree.root.findAll((node) => (node.type as unknown) === 'Text' && !inRuler(node)).map(said),
    press: (testID: string) => act(async () => { one(testID).props.onPress(); }),
    /** Draws the card again, with what the page has said since. */
    draw: (next?: Raw) => act(async () => { if (next !== undefined) use(next); tree.update(element()); }),
    act: (what: () => unknown) => act(async () => { await what(); tree.update(element()); }),
    /** A native layout pass over one part. */
    lay: (testID: string, box: Raw) => act(async () => {
      one(testID).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 0, ...box } } });
    }),
    /** What the ruler reads for the words it has not measured yet. */
    measure: (width: (text: string) => number) => act(async () => {
      for (const node of tree.root.findAll((item) => (item.type as unknown) === 'Text' && typeof item.props.onLayout === 'function')) {
        node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: width(said(node)), height: 20 } } });
      }
    }),
  };
  return card;
}

export type SeatCard = ReturnType<typeof seatCardOf>;

function inRuler(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) if (at.props.testID === 'seatlayer-cart-ruler') return true;
  return false;
}

/** The words inside `node`, without the marks that keep them in order. */
export function said(node: ReactTestInstance): string {
  return node.children.map((child) => typeof child === 'string' ? child : said(child)).join('')
    .replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
}

export const styleOf = (node: ReactTestInstance): Raw => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));

/** A promise that a test settles. */
export function later<Value>() {
  let settle!: (value: Value) => void;
  const promise = new Promise<Value>((resolve) => { settle = resolve; });
  return { promise, settle };
}
