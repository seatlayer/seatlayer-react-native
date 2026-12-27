import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SeatLayerError } from '../../src/errors';
import { formatSeatLayerPickerMoney } from '../../src/picker/format';
import type { CategoryTier, SelectedSeat } from '../../src/types';
import { SeatLayerPickerAdaptiveLayout } from '../../src/picker/SeatLayerPickerAdaptiveLayout';
import { SeatLayerPickerHoldCountdown } from '../../src/picker/SeatLayerPickerHoldCountdown';
import {
  SeatLayerPickerColorblindButton,
  SeatLayerPickerOverviewButton,
  SeatLayerPickerViewModeControl,
  SeatLayerPickerZoomInButton,
  SeatLayerPickerZoomOutButton,
  SeatLayerPickerZoomToFitButton,
} from '../../src/picker/SeatLayerPickerMapButtons';
import type { SeatLayerPickerController } from '../../src/picker/controller';
import type { SeatLayerPickerScopeValue } from '../../src/picker/SeatLayerPickerScope';
import { decodeSeatLayerPickerSnapshot } from '../../src/picker/decode';
import { createSeatLayerPickerStringResolver } from '../../src/picker/locale';
import {
  reduceSeatLayerPickerPresentationState,
  seatLayerPickerInitialPresentationState,
  type SeatLayerPickerLocalPresentationEvent,
  type SeatLayerPickerPresentationState,
  type SeatLayerPickerPromptKind,
} from '../../src/picker/presentationState';
import { SeatLayerPickerPromptOwnership } from '../../src/picker/promptOwnership';
import { decodeSeatLayerPickerSuiteRequest } from '../../src/picker/suiteRequest';
import { seatLayerSuiteFormOf } from '../../src/picker/suiteRequestFormState';
import { resolveSeatLayerPickerTheme, type SeatLayerResolvedThemeMode } from '../../src/picker/theme';
import {
  seatLayerPickerSnapshotSchema,
  type SeatLayerPickerCartLine,
  type SeatLayerPickerCheckoutHandoff,
  type SeatLayerPickerSnapshot,
  type SeatLayerSeatView,
} from '../../src/picker/models';

import { FixtureScopeProvider } from './FixtureScopeProvider';
import { NeutralMapSurface } from './NeutralMapSurface';
import { pricesHall, pricesSnapshot } from './prices';
import { seatCardCategory, seatCardFixture } from './seatCards';
import { suiteAsk } from './suiteRequest';

/** Fixed dimensions keep component rendering deterministic in automated tests. */
export const seatLayerVisualFixtureWidth = 390;
export const seatLayerVisualFixtureHeight = 844;
export const seatLayerVisualFixtureWideWidth = 1024;
export const seatLayerVisualFixtureWideHeight = 1366;
export const seatLayerVisualFixtureClock = 1_735_689_600_000;
export const seatLayerVisualFixtureSafeAreaInsets = Object.freeze({
  top: 47,
  right: 0,
  bottom: 34,
  left: 0,
});
export const seatLayerVisualFixtureWideSafeAreaInsets = Object.freeze({
  top: 24,
  right: 0,
  bottom: 20,
  left: 0,
});

export const seatLayerVisualFixtureScenarios = Object.freeze([
  'overview',
  'section',
  'confirmation',
  'cart-peek',
  'cart-expanded',
  'cart-dense',
  'best-seats',
  'floors',
  'venue-3d',
  'venue-places',
  'venue-card',
  'seat-view',
  'loading',
  'error',
  'hold-countdown',
  'held',
  'long-total',
  'securing',
  'secured',
  'sales-not-open',
  'sales-closed',
  'sales-closed-held',
  'sold-out',
  'price-gone',
  'hold-lapse',
  'action-error',
  'empty',
  'long-copy',
  'custom-controls',
  'accessibility',
  'filters',
  'general-admission',
  'seat-tier',
  'variable-table',
  'table-card',
  'notes-card',
  'seat-card',
  'seats-together',
  'seat-card-full',
  'seat-card-3d',
  'remove-card',
  'offer',
  'prices',
  'suite-card',
  'suite-form',
  'suite-sent',
  'wide',
  'rtl',
] as const);

export type SeatLayerVisualFixtureMode = 'light' | 'dark';
export type SeatLayerVisualFixtureScenario = typeof seatLayerVisualFixtureScenarios[number];
export interface SeatLayerVisualFixtureSelection {
  readonly mode: SeatLayerVisualFixtureMode;
  readonly scenario: SeatLayerVisualFixtureScenario;
}

/** The view from a seat as the page would draw it: a stage behind two rows of chairs. */
const fixtureSeatStill = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><path fill="#1B2233" d="M0 0h160v90H0z"/>' +
    '<path fill="#6B6257" d="M0 58h160v32H0z"/><path fill="#E8C15A" d="M52 26h56v28H52z"/>' +
    '<path fill="#D45C87" d="M8 66h144v6H8zM0 78h160v8H0z"/></svg>',
)}`;

const noOp = () => undefined;
const asyncNoOp = async () => undefined;

const fixtureCategories = Object.freeze([
  Object.freeze({ key: 'premium', label: 'Premium', color: '#B98600', priceMin: 165, priceMax: 165, available: 20, notForSale: false, tiers: Object.freeze([]) }),
  Object.freeze({ key: 'sponsor', label: 'Sponsor tables', color: '#D97017', priceMin: 130, priceMax: 130, available: 36, notForSale: false, tiers: Object.freeze([]) }),
  Object.freeze({ key: 'guest', label: 'Guest tables', color: '#D45C87', priceMin: 95, priceMax: 95, available: 88, notForSale: false, tiers: Object.freeze([]) }),
  Object.freeze({ key: 'gallery', label: 'Gallery tables', color: '#9A6FD2', priceMin: 70, priceMax: 70, available: 72, notForSale: false, tiers: Object.freeze([]) }),
]);

/** The guest tables while an early bird sets their price, and the offer in the page's words. */
const fixtureOfferCategories = Object.freeze(fixtureCategories.map((category) => category.key === 'guest'
  ? Object.freeze({ ...category, onOffer: Object.freeze({ name: 'Early bird', earlyBird: true, previousPrice: 120 }) })
  : category));
const fixtureOffer = Object.freeze({
  running: true,
  earlyBird: true,
  name: 'Early bird',
  kicker: 'Current ticket offer',
  line: '€95 · 12 available · 2d 5h left',
  detail: 'Seats at this price are limited.',
  detailLabel: 'How the Early bird offer works',
});

/** One category for every kind of price: a spread, a free one, whole suites beside seats, suites on request, none. */
const fixturePriceCategories = decodeSeatLayerPickerSnapshot(pricesSnapshot(pricesHall))!.categories;

const fixtureFloors = Object.freeze([
  Object.freeze({ id: 'ground', name: 'Ground floor', level: 0 }),
  Object.freeze({ id: 'balcony', name: 'Balcony', level: 1 }),
  Object.freeze({ id: 'gallery', name: 'Gallery', level: 2 }),
]);

const fixtureVenuePlaces = Object.freeze({
  floors: Object.freeze(fixtureFloors.slice(0, 2)),
  areas: Object.freeze([
    Object.freeze({ id: 'main', kind: 'zone', label: 'Main room', note: 'From €95' }),
    Object.freeze({ id: 'gallery', kind: 'zone', label: 'Gallery', note: 'From €70' }),
  ]),
});

const fixtureGAArea = Object.freeze({
  id: 'standing-floor',
  label: 'Floor standing',
  capacity: 120,
  available: 24,
  categoryKey: 'gallery',
  currency: 'EUR',
  price: 70,
  tiers: [
    Object.freeze({ id: 'adult', name: 'Adult', price: 70, currency: 'EUR' }),
    Object.freeze({
      id: 'companion',
      name: 'Companion',
      price: 0,
      currency: 'EUR',
      restriction: 'companion',
      buyerMessage: 'Available with an eligible accessibility ticket.',
    }),
  ],
});

const fixtureGACandidate = Object.freeze({
  areaId: fixtureGAArea.id,
  clickEpoch: 1,
});

const fixtureSeatTiers: readonly Readonly<CategoryTier>[] = Object.freeze([
  Object.freeze({ id: 'adult', name: 'Adult', price: 100, currency: 'EUR' }),
  Object.freeze({
    id: 'child',
    name: 'Child',
    price: 60,
    currency: 'EUR',
    restriction: 'child',
    buyerMessage: 'For children aged 12 and under.',
  }),
]);

const fixtureGoldCategory = Object.freeze({
  key: 'gold',
  label: 'Gold',
  color: '#B98600',
  priceMin: 60,
  priceMax: 100,
  available: 40,
  notForSale: false,
  tiers: fixtureSeatTiers,
});

const fixtureSilverCategory = Object.freeze({
  key: 'silver',
  label: 'Silver',
  color: '#7A8799',
  priceMin: 45,
  priceMax: 45,
  available: 64,
  notForSale: false,
  tiers: Object.freeze([]),
});

/** A suite the organizer sells on request, and the buyer has pressed. */
const fixtureSuite = decodeSeatLayerPickerSuiteRequest(suiteAsk({ categoryKey: 'premium' }))!;
const suiteScenarios: ReadonlySet<SeatLayerVisualFixtureScenario> = new Set(['suite-card', 'suite-form', 'suite-sent']);

interface FixtureFilterState {
  readonly categoryKeys: readonly string[];
  readonly accessKeys: readonly string[];
  readonly limited: boolean;
  readonly colorblind: boolean;
  readonly trace: string;
}

interface FixtureFilterValidation {
  readonly state: FixtureFilterState;
  readonly setCategoryKeys: (keys: readonly string[]) => void;
  readonly setAccessKeys: (keys: readonly string[]) => void;
  readonly setLimited: (on: boolean) => void;
  readonly setColorblind: (on: boolean) => void;
}

interface FixtureImmersiveState {
  readonly buyerView: 'map' | 'venue3d';
  readonly targetSeatId?: string;
  readonly navigationMode: 'orbit' | 'pan';
  readonly seatView?: SeatLayerSeatView;
  readonly trace: string;
}

interface FixtureImmersiveValidation {
  readonly state: FixtureImmersiveState;
  readonly setBuyerView: (
    view: 'map' | 'venue3d',
    options?: Readonly<{ flyToSeatId?: string; resetView?: boolean }>,
  ) => void;
  readonly setNavigationMode: (mode: 'orbit' | 'pan') => void;
  readonly openSeatView: (seatId: string) => void;
  readonly closeSeatView: () => void;
  readonly recordCamera: (command: string) => void;
}

function fixtureSeat(number: number, overrides: Readonly<{
  categoryKey?: string;
  price?: number;
  rowLabel?: string;
  sectionLabel?: string;
}> = {}): Readonly<SelectedSeat> {
  const categoryKey = overrides.categoryKey ?? 'guest';
  const price = overrides.price ?? 95;
  const rowLabel = overrides.rowLabel ?? 'T22';
  const sectionLabel = overrides.sectionLabel ?? 'Guest Tables';
  const id = `${categoryKey}-${rowLabel.toLocaleLowerCase()}-${number}`;
  return Object.freeze({
    id,
    objectId: id,
    objectType: 'seat',
    label: `${sectionLabel}-${rowLabel}-${number}`,
    displayLabel: `${sectionLabel} · Row ${rowLabel} · Seat ${number}`,
    categoryKey,
    price,
    currency: 'EUR',
    quantity: 1,
    sectionLabel,
    rowLabel,
    seatNumber: String(number),
  });
}

function fixtureVariableTable(): Readonly<SelectedSeat> {
  return Object.freeze({
    ...fixtureSeat(12),
    id: 'table-main-12',
    objectId: 'table-main-12',
    label: 'Main floor table 12',
    displayLabel: 'Main floor · Table 12',
    objectType: 'table',
    bookingMode: 'variable',
    quantity: 4,
    minOccupancy: 2,
    maxOccupancy: 8,
    capacity: 8,
    seatNumber: '12',
  });
}

/** A table booked as one, as the runtime sends it: its name as the row, no seat number. */
function fixtureWholeTable(): Readonly<SelectedSeat> {
  const { seatNumber: _seatNumber, ...seat } = fixtureSeat(2, { rowLabel: 'T2' });
  return Object.freeze({
    ...seat,
    id: 'table-t2',
    objectId: 'table-t2',
    label: 'Guest Tables-T2',
    displayLabel: 'T2',
    objectType: 'table',
    bookingMode: 'whole',
    quantity: 4,
    capacity: 4,
    price: 380,
  });
}

/** A seat that carries every kind of note, so the card reaches its height. */
function fixtureNotedSeat(): Readonly<SelectedSeat> {
  return Object.freeze({
    ...fixtureSeat(5),
    accessibility: ['wheelchair', 'companion', 'hearing', 'step-free'],
    commercial: {
      restrictedView: true,
      obstructedView: true,
      premium: true,
      note: 'Reached by six steps from the side aisle.',
    },
  } as SelectedSeat);
}

function fixtureTierSeat(tierId: 'adult' | 'child'): Readonly<SelectedSeat> {
  const tier = fixtureSeatTiers.find((candidate) => candidate.id === tierId) ?? fixtureSeatTiers[0]!;
  return Object.freeze({
    ...fixtureSeat(1, {
      categoryKey: fixtureGoldCategory.key,
      price: tier.price,
      rowLabel: 'G',
      sectionLabel: 'Main Stalls',
    }),
    tierId: tier.id,
    tiers: fixtureSeatTiers.map((tier) => ({ ...tier })),
  });
}

const denseFixtureSeats = Object.freeze([
  fixtureSeat(1),
  fixtureSeat(2),
  fixtureSeat(3),
  fixtureSeat(4, { rowLabel: 'T23' }),
  fixtureSeat(5, { categoryKey: 'gallery', price: 70, rowLabel: 'G1', sectionLabel: 'Gallery Tables' }),
  fixtureSeat(6, { categoryKey: 'gallery', price: 70, rowLabel: 'G2', sectionLabel: 'Gallery Tables' }),
  fixtureSeat(7, { categoryKey: 'premium', price: 165, rowLabel: 'T24' }),
  fixtureSeat(8, { categoryKey: 'sponsor', price: 130, rowLabel: 'T25' }),
]);

/** Six seats of one section. */
const oneSectionSeats = Object.freeze([6, 7, 8, 9, 10, 11].map((number) =>
  fixtureSeat(number, { rowLabel: 'C', sectionLabel: 'Dress Circle' })));
const longTotalSeats = Object.freeze(oneSectionSeats.map((seat) =>
  Object.freeze({ ...seat, price: 2_075.75, currency: 'KWD' })));
const cartRowScenarios: ReadonlySet<SeatLayerVisualFixtureScenario> =
  new Set(['held', 'long-total', 'securing', 'secured', 'sales-closed-held']);

function fixtureCartLine(seat: Readonly<SelectedSeat>): Readonly<SeatLayerPickerCartLine> {
  return Object.freeze({
    lineKey: `line-${seat.id}`,
    label: seat.label,
    displayLabel: seat.displayLabel,
    objectId: seat.objectId ?? seat.id,
    objectType: seat.objectType ?? 'seat',
    categoryKey: seat.categoryKey ?? 'guest',
    unitPrice: seat.price ?? 95,
    currency: seat.currency ?? 'EUR',
    quantity: seat.quantity ?? 1,
    ...(seat.tierId === undefined ? {} : { tierId: seat.tierId }),
    seatId: seat.id,
    sectionLabel: seat.sectionLabel,
    rowLabel: seat.rowLabel,
    seatNumber: seat.seatNumber,
  });
}

function scenarioSeats(
  scenario: SeatLayerVisualFixtureScenario,
  tierId: 'adult' | 'child' = 'adult',
): readonly Readonly<SelectedSeat>[] {
  const card = seatCardFixture(scenario);
  if (card !== undefined) return card.seats;
  if (scenario === 'cart-dense') return denseFixtureSeats;
  if (cartRowScenarios.has(scenario)) return scenario === 'long-total' ? longTotalSeats : oneSectionSeats;
  if (scenario === 'seat-tier') return Object.freeze([fixtureTierSeat(tierId)]);
  if (scenario === 'variable-table') return Object.freeze([fixtureVariableTable()]);
  if (scenario === 'table-card') return Object.freeze([fixtureWholeTable()]);
  if (scenario === 'notes-card') return Object.freeze([fixtureNotedSeat()]);
  if (scenario === 'wide') return Object.freeze([
    fixtureSeat(1),
    fixtureSeat(2),
    fixtureSeat(3, { categoryKey: 'premium', price: 165, rowLabel: 'T24' }),
    fixtureSeat(4, { categoryKey: 'gallery', price: 70, rowLabel: 'G1', sectionLabel: 'Gallery Tables' }),
  ]);
  if (scenario === 'prices') return Object.freeze([fixtureSeat(1, { categoryKey: 'balcony', price: 0, sectionLabel: 'Balcony' })]);
  if (scenario === 'venue-3d') {
    return Object.freeze([fixtureSeat(1), fixtureSeat(2), fixtureSeat(3)]);
  }
  if (scenario === 'confirmation' || scenario === 'venue-card' || scenario === 'cart-peek' || scenario === 'cart-expanded' || scenario === 'offer' ||
    scenario === 'seat-view') {
    return Object.freeze([fixtureSeat(1)]);
  }
  return Object.freeze([]);
}

function fixtureSnapshot(
  scenario: SeatLayerVisualFixtureScenario,
  tierId: 'adult' | 'child' = 'adult',
  filters?: FixtureFilterState,
  immersive?: FixtureImmersiveState,
): SeatLayerPickerSnapshot {
  const selection = scenarioSeats(scenario, tierId);
  const card = seatCardFixture(scenario);
  const cartLines = Object.freeze(selection.map(fixtureCartLine));
  const overview = scenario === 'overview' || scenario === 'best-seats' || scenario === 'loading' ||
    scenario === 'error' || scenario === 'empty' || scenario === 'general-admission' || scenario === 'prices';
  const floors = scenario === 'floors' || scenario === 'wide'
    ? fixtureFloors
    : Object.freeze([fixtureFloors[0]!]);
  const venue3D = scenario === 'venue-3d' || scenario === 'venue-places' || scenario === 'venue-card' || card?.immersive === true;
  const buyerView = venue3D ? immersive?.buyerView ?? 'venue3d' : 'map';
  const targetSeatId = venue3D
    ? scenario === 'venue-card' || card !== undefined ? undefined : immersive === undefined ? selection[1]?.id : immersive.targetSeatId
    : undefined;
  const targetIndex = targetSeatId === undefined
    ? -1
    : selection.findIndex((seat) => seat.id === targetSeatId);
  return Object.freeze({
    schema: seatLayerPickerSnapshotSchema,
    sessionId: `fixture-${scenario}`,
    revision: 1,
    event: Object.freeze({
      key: 'visual-fixture',
      name: scenario === 'long-copy'
        ? 'A very long authored event title that must remain calm and readable'
        : scenario === 'rtl'
          ? 'أمسية الموسيقى في المسرح الكبير'
        : '27 aug event seatlayer',
      mode: 'test',
      currency: 'EUR',
      venue: scenario === 'long-copy'
        ? 'The exceptionally long international venue name'
        : scenario === 'rtl'
          ? 'المسرح الكبير'
        : 'SeatLayer venue',
      startsAtLabel: 'Sat 27 Aug 2027, 19:30',
      salesClosed: scenario.startsWith('sales-'),
      ...(scenario.startsWith('sales-')
        ? { salesState: scenario === 'sales-not-open' ? 'testable' : 'paused', venueSelling: true }
        : {}),
    }),
    branding: Object.freeze({
      attributionRequired: true,
      brandName: 'SeatLayer',
      accent: '#EF4056',
      accentInk: '#111827',
    }),
    categories: card !== undefined ? Object.freeze([seatCardCategory]) : scenario === 'filters'
      ? Object.freeze([fixtureGoldCategory, fixtureSilverCategory])
      : scenario === 'seat-tier'
      ? Object.freeze([fixtureGoldCategory])
      : scenario === 'offer'
      ? fixtureOfferCategories
      : scenario === 'prices'
      ? fixturePriceCategories
      : scenario === 'price-gone'
      ? Object.freeze(fixtureCategories.map((category, index) =>
        Object.freeze({ ...category, free: index < 2 ? 0 : category.available })))
      : scenario === 'empty' || scenario === 'sold-out'
      ? Object.freeze(fixtureCategories.map((category) => Object.freeze({ ...category, available: 0 })))
      : fixtureCategories,
    zones: Object.freeze([
      Object.freeze({ id: 'main', label: 'Main room', color: '#D45C87' }),
      Object.freeze({ id: 'gallery', label: 'Gallery', color: '#9A6FD2' }),
    ]),
    sections: Object.freeze([
      Object.freeze({
        id: 'guest-tables',
        label: scenario === 'rtl' ? 'طاولات الضيوف' : 'Guest Tables',
        color: '#D45C87', dominantCategoryKey: 'guest', zoneId: 'main',
        zoneLabel: scenario === 'rtl' ? 'القاعة الرئيسية' : 'Main room',
        seatsLeft: 88, priceMin: 95, priceMax: 95,
      }),
      Object.freeze({ id: 'gallery-tables', label: 'Gallery Tables', color: '#9A6FD2', dominantCategoryKey: 'gallery', zoneId: 'gallery', zoneLabel: 'Gallery', seatsLeft: 72, priceMin: 70, priceMax: 70 }),
    ]),
    generalAdmissionAreas: scenario === 'general-admission'
      ? Object.freeze([fixtureGAArea])
      : Object.freeze([]),
    bestAvailableZones: Object.freeze([
      Object.freeze({ id: 'main', label: 'Main room', color: '#D45C87' }),
      Object.freeze({ id: 'gallery', label: 'Gallery', color: '#9A6FD2' }),
    ]),
    map: Object.freeze({
      rung: overview ? 'overview' : 'seats',
      viewMode: buyerView === 'venue3d' ? '3d' : 'map',
      buyerView,
      view3DNavigationMode: immersive?.navigationMode ?? 'orbit',
      ...(venue3D ? {
        view3DFocusedSectionId: targetSeatId === undefined ? null : 'guest-tables',
      } : {}),
      ...(venue3D && targetSeatId !== undefined ? {
        view3DTargetSeatId: targetSeatId,
        view3DTargetSeat: selection[targetIndex],
        view3DPreviousSeatId: targetIndex > 0
          ? selection[targetIndex - 1]?.id
          : null,
        view3DNextSeatId: targetIndex >= 0 && targetIndex + 1 < selection.length
          ? selection[targetIndex + 1]?.id
          : null,
      } : {}),
      ...(scenario === 'venue-places' ? { view3DPlaces: fixtureVenuePlaces } : {}),
      activeFloorId: floors[0]!.id,
      ...(overview ? {} : {
        focusedSectionId: 'guest-tables',
        focusedSection: Object.freeze({
          id: 'guest-tables',
          label: scenario === 'rtl' ? 'طاولات الضيوف' : 'Guest Tables',
        }),
      }),
      colorblindSafe: filters?.colorblind ?? false,
      hideLimitedView: filters?.limited ?? false,
      canZoomIn: true,
      canZoomOut: true,
      categoryFilter: Object.freeze(filters?.categoryKeys ?? (scenario === 'price-gone' ? ['sponsor'] : [])),
      accessibilityFilter: scenario === 'filters'
        ? Object.freeze(filters?.accessKeys ?? [])
        : scenario === 'accessibility'
        ? Object.freeze(['wheelchair'])
        : Object.freeze([]),
      ...(scenario === 'filters' ? {
        accessNeeds: Object.freeze([
          Object.freeze({ key: 'step-free', count: 12 }),
          Object.freeze({ key: 'wheelchair', count: 0 }),
          Object.freeze({ key: 'companion', count: 4 }),
        ]),
      } : scenario === 'accessibility' || scenario === 'venue-places' ? {
        accessNeeds: Object.freeze([
          Object.freeze({ key: 'wheelchair', count: 14 }),
          Object.freeze({ key: 'companion', count: 8 }),
          Object.freeze({ key: 'step-free', count: 24 }),
          Object.freeze({ key: 'hearing', count: 6 }),
        ]),
      } : {}),
      floors,
      floorMode: scenario === 'floors' ? 'all' : 'single',
    }),
    selection,
    ...(card?.together === undefined ? {} : { together: card.together }),
    maxSelection: 8,
    ticketCount: selection.length,
    cartLines,
    cartTotal: cartLines.reduce((total, line) => total + line.unitPrice * line.quantity, 0),
    currency: 'EUR',
    hold: scenario === 'hold-countdown' || scenario === 'held' || scenario === 'sales-closed-held'
      ? Object.freeze({ active: true, owner: 'picker', expiresAt: seatLayerVisualFixtureClock + 272_000 })
      : Object.freeze({ active: false, owner: 'picker' }),
    accessConfigured: false,
    accessStatus: 'notRequired',
    ...(scenario === 'offer' ? { offer: fixtureOffer } : {}),
    capabilities: Object.freeze([
      'venue3d',
      'seatView',
      ...(scenario === 'seat-tier' ? ['tiers'] : []),
      ...(scenario === 'general-admission' ? ['ga'] : []),
      ...(scenario === 'accessibility' || scenario === 'filters' || scenario === 'venue-places'
        ? ['accessibilityFilter', 'limitedViewFilter']
        : []),
    ]),
    raw: Object.freeze({}),
  });
}

function fixtureSeatView(scenario: SeatLayerVisualFixtureScenario): SeatLayerSeatView | undefined {
  if (scenario !== 'seat-view') return undefined;
  return Object.freeze({
    seatId: 'guest-t22-1',
    title: 'Guest Tables · T22 · Seat 1',
    caption: 'View towards the stage',
    badge: 'Real view',
    dragHint: 'Drag to look around',
    real: true,
    generated: false,
  });
}

function fixtureScope(
  mode: SeatLayerResolvedThemeMode,
  scenario: SeatLayerVisualFixtureScenario,
  tierValidation?: Readonly<{
    tierId: 'adult' | 'child';
    setTierId: (tierId: 'adult' | 'child') => void;
    confirm: () => void;
    pending: boolean;
  }>,
  filterValidation?: FixtureFilterValidation,
  immersiveValidation?: FixtureImmersiveValidation,
  rtl = scenario === 'rtl',
  touchNavigation3D?: 'map' | 'classic',
  locale?: string,
): SeatLayerPickerScopeValue {
  const snapshot = fixtureSnapshot(
    scenario,
    tierValidation?.tierId,
    filterValidation?.state,
    immersiveValidation?.state,
  );
  const seatView = immersiveValidation?.state.seatView ?? fixtureSeatView(scenario);
  const card = seatCardFixture(scenario);
  const gaCandidate = scenario === 'general-admission' ? fixtureGACandidate : undefined;
  const suite = suiteScenarios.has(scenario) ? fixtureSuite : null;
  const mapController = {
    isReady: true,
    supportsPickerCapability: () => true,
    supportsPickerCommand: () => true,
    supportsPickerEvent: () => true,
    on: () => noOp,
  };
  const controller = {
    mapController,
    getSnapshot: () => snapshot,
    subscribe: () => noOp,
    getGACandidate: () => gaCandidate,
    subscribeGACandidate: () => noOp,
    clearGACandidate: noOp,
    getSeatView: () => seatView,
    subscribeSeatView: () => noOp,
    subscribeSeatRetap: (listener: (seat: Readonly<SelectedSeat>) => void) => {
      const [seat] = snapshot.selection;
      if (card?.remove === true && seat !== undefined) listener(seat);
      return noOp;
    },
    subscribeBooked: () => noOp,
    getBookedHandoff: () => undefined,
    getSuiteRequest: () => suite,
    subscribeSuiteRequest: () => noOp,
    sendSuiteRequest: async () => ({ sent: true, nameText: null, emailText: null, messageText: null }),
    dismissSuiteRequest: asyncNoOp,
    leaveSuiteRequestByPress: noOp,
    getCheckoutHandoff: () => undefined,
    supportsFloorStack: true,
    supportsViewportInsets: true,
    supportsVenue3D: true,
    supportsSeatView: true,
    supportsSeatStill: scenario === 'venue-card' || (card?.still === true && card.immersive === true),
    supportsSeatStillOnMap: card?.still === true,
    supportsSelectionFocus: true,
    supportsSeatsTogether: card !== undefined,
    setSelectionFocus: asyncNoOp,
    seatStill: async () => fixtureSeatStill,
    supportsNativeSeatViewChrome: true,
    setMapInteractionEnabled: asyncNoOp,
    setCategoryFilter: async (keys: readonly string[]) => {
      filterValidation?.setCategoryKeys(keys);
    },
    setFloor: asyncNoOp,
    setAccessibilityFilter: async (keys: readonly string[]) => {
      filterValidation?.setAccessKeys(keys);
    },
    setLimitedViewHidden: async (on: boolean) => {
      filterValidation?.setLimited(on);
    },
    setColorblindSafe: async (on: boolean) => {
      filterValidation?.setColorblind(on);
    },
    setBuyerView: async (
      view: 'map' | 'venue3d',
      options?: Readonly<{ flyToSeatId?: string; resetView?: boolean }>,
    ) => {
      immersiveValidation?.setBuyerView(view, options);
    },
    setViewMode: async (view: 'map' | '3d') => {
      immersiveValidation?.setBuyerView(view === '3d' ? 'venue3d' : 'map');
    },
    setView3DNavigationMode: async (mode: 'orbit' | 'pan') => {
      immersiveValidation?.setNavigationMode(mode);
    },
    set3DNavigationMode: async (mode: 'orbit' | 'pan') => {
      immersiveValidation?.setNavigationMode(mode);
    },
    openSeatView: async (seatId: string) => {
      immersiveValidation?.openSeatView(seatId);
    },
    zoomIn: async () => immersiveValidation?.recordCamera('picker.zoomIn'),
    zoomOut: async () => immersiveValidation?.recordCamera('picker.zoomOut'),
    zoomToFit: async () => immersiveValidation?.recordCamera('picker.zoomToFit'),
    overview: asyncNoOp,
    checkout: async () => scenario === 'securing' ? new Promise<never>(() => undefined) : ({ holdId: 'fixture-hold', expiresAt: seatLayerVisualFixtureClock, currency: 'EUR', lineItems: snapshot.cartLines, total: snapshot.cartTotal }),
    bestAvailable: asyncNoOp,
    setGeneralAdmissionQuantity: asyncNoOp,
    setSeatTier: async (_seatId: string, tierId: string | null) => {
      if (scenario === 'seat-tier' && (tierId === 'adult' || tierId === 'child')) tierValidation?.setTierId(tierId);
    },
    setTableQuantity: asyncNoOp,
    removeObject: asyncNoOp,
    undoRemoveCartLine: asyncNoOp,
    selectObjects: asyncNoOp,
  } as unknown as SeatLayerPickerController;
  if (suite !== null && scenario !== 'suite-card') {
    const form = seatLayerSuiteFormOf(controller);
    form?.open();
    if (scenario === 'suite-sent') void form?.send({ emitHaptic: noOp, strings: createSeatLayerPickerStringResolver({}) });
  }
  const theme = resolveSeatLayerPickerTheme({
    themeMode: mode,
    organizerBranding: snapshot.branding,
  });
  const strings = createSeatLayerPickerStringResolver({
    locale: locale ?? (rtl ? 'ar' : 'en'),
    ...(scenario === 'long-copy' ? { overrides: {
      accessibility: 'Accessibility, colour and visibility preferences',
      fitVenue: 'Fit the complete venue to the available screen',
      holdAndCheckout: 'Hold these selected places and continue securely',
    } } : {}),
  });
  const expanded = scenario === 'cart-expanded' || scenario === 'cart-dense' || scenario === 'best-seats' ||
    scenario === 'hold-lapse' || scenario === 'action-error' || scenario === 'offer';
  const overview = snapshot.map.rung !== 'seats';
  const ready = scenario !== 'loading' && scenario !== 'error';
  const bridgeConfig: SeatLayerPickerScopeValue['bridgeConfig'] = Object.freeze({ ...(touchNavigation3D === undefined ? {} : { touchNavigation3D }) });
  const pendingSeat = scenario === 'confirmation' || scenario === 'venue-card' || scenario === 'table-card' || scenario === 'notes-card' ||
    (card !== undefined && card.remove !== true) || (scenario === 'seat-tier' && tierValidation?.pending)
    ? snapshot.selection[0] ?? null
    : null;
  return Object.freeze({
    controller,
    snapshot,
    configuration: Object.freeze({ event: 'visual-fixture', currency: 'EUR' }),
    bridgeConfig,
    themeMode: mode,
    resolvedTheme: theme,
    styles: Object.freeze({}),
    pricing: undefined,
    formatMoney: (amount: number, currency: string) => formatSeatLayerPickerMoney(amount, currency, undefined, undefined, undefined, strings.translate('free')),
    strings,
    presentation: Object.freeze({
      ...seatLayerPickerInitialPresentationState,
      sheet: expanded ? 'expanded' : 'collapsed',
      focusedSection: overview ? null : Object.freeze({ sectionId: 'guest-tables' }),
      isOverview: overview,
      mapRung: snapshot.map.rung,
    }),
    error: scenario === 'action-error'
      ? SeatLayerError.bridge({ code: 'conflict', message: 'conflict', details: { status: 409, conflicts: [{ label: 'A-12' }] } })
      : scenario === 'error' ? SeatLayerError.transport('The page did not load.') : undefined,
    isBusy: false,
    isReady: ready,
    readOnly: false,
    availability: Object.freeze({ floorStack: true, viewportInsets: true, venue3D: true, seatView: true, nativeSeatViewChrome: true }),
    sessionId: 1,
    isSessionActive: () => true,
    pendingSeat: scenario === 'variable-table' ? snapshot.selection[0] ?? null : pendingSeat,
    emitHaptic: () => undefined,
    busyAction: null,
    blocksCheckout: false,
    setBusyAction: () => undefined,
    holdLapsed: scenario === 'hold-lapse',
    holdLapse: scenario === 'hold-lapse' ? Object.freeze({
      key: 'fixture-hold-lapse',
      heldForMs: 300_000,
      lapsedLabels: Object.freeze(['Guest Tables-T22-1', 'Guest Tables-T22-2']),
      recoverableLabels: Object.freeze(['Guest Tables-T22-1']),
      revision: 1,
    }) : undefined,
    isHoldLapseBusy: false,
    setPresentation: noOp,
    reportError: noOp,
    clearError: noOp,
    retry: asyncNoOp,
    markReady: noOp,
    subscribeChartLoad: () => noOp,
    confirmPending: scenario === 'seat-tier' ? tierValidation?.confirm ?? noOp : noOp,
    cancelPending: async () => false,
    dismissHoldLapse: noOp,
    reselectHoldLapse: async () => false,
    setViewportInsetBand: noOp,
    removeViewportInsetBand: noOp,
    claimViewportInsetBand: () => Object.freeze({ set: noOp, remove: noOp }),
    claimPrompt: () => undefined,
    canHandleBack: () => false,
    back: async () => ({ type: 'delegateToHost' } as const),
  });
}

export function parseSeatLayerVisualFixture(
  value: string | undefined,
): SeatLayerVisualFixtureSelection | undefined {
  if (value === 'light' || value === 'dark') {
    return Object.freeze({ mode: value, scenario: 'cart-expanded' });
  }
  const [mode, scenario, extra] = value?.split(':') ?? [];
  if (extra !== undefined || (mode !== 'light' && mode !== 'dark') ||
    !seatLayerVisualFixtureScenarios.includes(scenario as SeatLayerVisualFixtureScenario)) return undefined;
  return Object.freeze({ mode, scenario: scenario as SeatLayerVisualFixtureScenario });
}

/** The screen a fixture fills, instead of its own fixed frame. */
export interface SeatLayerVisualFixtureDevice {
  readonly insets: Readonly<{ top: number; right: number; bottom: number; left: number }>;
  readonly rtl?: boolean;
  /** The picker's language; Arabic where `rtl`, else English. */
  readonly locale?: string;
}

/** A fixed-size native-chrome screen. It intentionally replaces only the map builder. */
export function SeatLayerPickerVisualFixture({
  device,
  mode,
  scenario = 'cart-expanded',
  touchNavigation3D,
}: Readonly<{
  device?: SeatLayerVisualFixtureDevice;
  mode: SeatLayerVisualFixtureMode;
  scenario?: SeatLayerVisualFixtureScenario;
  touchNavigation3D?: 'map' | 'classic';
}>): React.ReactElement {
  return <SeatLayerPickerVisualFixtureSession key={`${mode}:${scenario}`} device={device} mode={mode} scenario={scenario} touchNavigation3D={touchNavigation3D} />;
}

function SeatLayerPickerVisualFixtureSession({
  device,
  mode,
  scenario,
  touchNavigation3D,
}: Readonly<{
  device?: SeatLayerVisualFixtureDevice;
  mode: SeatLayerVisualFixtureMode;
  scenario: SeatLayerVisualFixtureScenario;
  touchNavigation3D?: 'map' | 'classic';
}>): React.ReactElement {
  const selectedTierRef = useRef<'adult' | 'child'>('adult');
  const [tierPending, setTierPending] = useState(true);
  const [checkoutHandoff, setCheckoutHandoff] = useState<Readonly<SeatLayerPickerCheckoutHandoff>>();
  const [filterState, setFilterState] = useState<FixtureFilterState>(() => Object.freeze({
    categoryKeys: Object.freeze([]),
    accessKeys: Object.freeze([]),
    limited: false,
    colorblind: false,
    trace: 'Session filters-1 · no commands sent',
  }));
  const [immersiveState, setImmersiveState] = useState<FixtureImmersiveState>(() => Object.freeze({
    buyerView: 'venue3d',
    targetSeatId: 'guest-t22-2',
    navigationMode: 'orbit',
    trace: 'Session immersive-1 · target guest-t22-2',
  }));
  const setSelectedTier = useCallback((tierId: 'adult' | 'child') => {
    selectedTierRef.current = tierId;
  }, []);
  const confirmTier = useCallback(() => setTierPending(false), []);
  const tierValidation = useMemo(() => scenario === 'seat-tier' ? Object.freeze({
    tierId: selectedTierRef.current,
    setTierId: setSelectedTier,
    confirm: confirmTier,
    pending: tierPending,
  }) : undefined, [confirmTier, scenario, setSelectedTier, tierPending]);
  const setFilterCategoryKeys = useCallback((categoryKeys: readonly string[]) => {
    setFilterState((current) => Object.freeze({
      ...current,
      categoryKeys: Object.freeze([...categoryKeys]),
      trace: `Sent picker.setCategoryFilter · ${categoryKeys.join(', ') || 'all'}`,
    }));
  }, []);
  const setFilterAccessKeys = useCallback((accessKeys: readonly string[]) => {
    setFilterState((current) => Object.freeze({
      ...current,
      accessKeys: Object.freeze([...accessKeys]),
      trace: `Sent picker.setAccessibilityFilter · ${accessKeys.join(', ') || 'none'}`,
    }));
  }, []);
  const setFilterLimited = useCallback((limited: boolean) => {
    setFilterState((current) => Object.freeze({
      ...current,
      limited,
      trace: `Sent picker.setLimitedViewHidden · ${limited}`,
    }));
  }, []);
  const setFilterColorblind = useCallback((colorblind: boolean) => {
    setFilterState((current) => Object.freeze({
      ...current,
      colorblind,
      trace: `Sent picker.setColorblindSafe · ${colorblind}`,
    }));
  }, []);
  const filterValidation = useMemo<FixtureFilterValidation | undefined>(
    () => scenario === 'filters' ? Object.freeze({
      state: filterState,
      setCategoryKeys: setFilterCategoryKeys,
      setAccessKeys: setFilterAccessKeys,
      setLimited: setFilterLimited,
      setColorblind: setFilterColorblind,
    }) : undefined,
    [filterState, scenario, setFilterAccessKeys, setFilterCategoryKeys, setFilterColorblind, setFilterLimited],
  );
  const setImmersiveBuyerView = useCallback((
    buyerView: 'map' | 'venue3d',
    options?: Readonly<{ flyToSeatId?: string; resetView?: boolean }>,
  ) => {
    setImmersiveState((current) => {
      const targetSeatId = buyerView === 'map'
        ? undefined
        : options?.flyToSeatId ?? (options?.resetView ? undefined : current.targetSeatId);
      return Object.freeze({
        ...current,
        buyerView,
        targetSeatId,
        seatView: undefined,
        trace: `Sent picker.setBuyerView · ${buyerView} · ${targetSeatId ?? 'overview'}`,
      });
    });
  }, []);
  const setImmersiveNavigationMode = useCallback((navigationMode: 'orbit' | 'pan') => {
    setImmersiveState((current) => Object.freeze({
      ...current,
      navigationMode,
      trace: `Sent picker.set3DNavigationMode · ${navigationMode}`,
    }));
  }, []);
  const openImmersiveSeatView = useCallback((seatId: string) => {
    const seatParts = seatId.split('-');
    const seatNumber = seatParts[seatParts.length - 1] ?? seatId;
    setImmersiveState((current) => Object.freeze({
      ...current,
      seatView: Object.freeze({
        seatId,
        title: `View from Guest Tables · T22-${seatNumber}`,
        caption: 'Real authored view · cart and 3D target retained',
        badge: 'Real 360°',
        dragHint: 'Drag to look around · pinch to zoom',
        real: true,
        generated: false,
      }),
      trace: `Opened panorama · ${seatId} · session immersive-1`,
    }));
  }, []);
  const closeImmersiveSeatView = useCallback(() => {
    setImmersiveState((current) => Object.freeze({
      ...current,
      seatView: undefined,
      trace: `Closed panorama · restored ${current.targetSeatId ?? 'overview'}`,
    }));
  }, []);
  const recordImmersiveCamera = useCallback((command: string) => {
    setImmersiveState((current) => Object.freeze({
      ...current,
      trace: `Sent ${command} · session immersive-1`,
    }));
  }, []);
  const immersiveValidation = useMemo<FixtureImmersiveValidation | undefined>(
    () => scenario === 'venue-3d' ? Object.freeze({
      state: immersiveState,
      setBuyerView: setImmersiveBuyerView,
      setNavigationMode: setImmersiveNavigationMode,
      openSeatView: openImmersiveSeatView,
      closeSeatView: closeImmersiveSeatView,
      recordCamera: recordImmersiveCamera,
    }) : undefined,
    [
      closeImmersiveSeatView,
      immersiveState,
      openImmersiveSeatView,
      recordImmersiveCamera,
      scenario,
      setImmersiveBuyerView,
      setImmersiveNavigationMode,
    ],
  );
  const baseScope = useMemo(
    () => fixtureScope(mode, scenario, tierValidation, filterValidation, immersiveValidation, device?.rtl, touchNavigation3D, device?.locale),
    [device, touchNavigation3D, filterValidation, immersiveValidation, mode, scenario, tierValidation],
  );
  const [presentation, setPresentationState] = useState<SeatLayerPickerPresentationState>(baseScope.presentation);
  const promptOwnership = useRef(new SeatLayerPickerPromptOwnership());
  useEffect(() => () => promptOwnership.current.reset(), []);
  const setPresentation = useCallback((event: SeatLayerPickerLocalPresentationEvent) => {
    setPresentationState((current) => reduceSeatLayerPickerPresentationState(current, event));
  }, []);
  const claimPrompt = useCallback((owner: string, kind: SeatLayerPickerPromptKind, context?: unknown) => {
    const lease = promptOwnership.current.claim(owner, kind, context);
    if (!lease) return undefined;
    return Object.freeze({
      lease,
      open: () => {
        if (!promptOwnership.current.isActive(lease)) return false;
        setPresentationState((current) => reduceSeatLayerPickerPresentationState(current, {
          type: 'openPrompt',
          prompt: promptOwnership.current.asPresentation(lease),
        }));
        return true;
      },
      dismiss: () => {
        if (!promptOwnership.current.dismiss(lease)) return false;
        setPresentationState((current) => reduceSeatLayerPickerPresentationState(current, { type: 'dismissPrompt' }));
        return true;
      },
    });
  }, []);
  const back = useCallback(async () => {
    const active = promptOwnership.current.current;
    if (!active || !promptOwnership.current.dismiss(active)) return { type: 'delegateToHost' } as const;
    setPresentationState((current) => reduceSeatLayerPickerPresentationState(current, { type: 'dismissPrompt' }));
    return { type: 'dismissPrompt' } as const;
  }, []);
  const scope = useMemo<SeatLayerPickerScopeValue>(() => Object.freeze({
    ...baseScope,
    presentation,
    setPresentation,
    claimPrompt,
    canHandleBack: () => promptOwnership.current.current !== undefined,
    back,
  }), [back, baseScope, claimPrompt, presentation, setPresentation]);
  const builders = useMemo(() => Object.freeze({
    map: () => scenario === 'venue-3d' && immersiveValidation
      ? <FixtureImmersiveMapSurface
          onClosePanorama={immersiveValidation.closeSeatView}
          evidence={device === undefined}
          state={immersiveValidation.state}
          theme={scope.resolvedTheme}
        />
      : <NeutralMapSurface immersive={scenario === 'seat-view' || scenario === 'venue-places' || scenario === 'venue-card' || seatCardFixture(scenario)?.immersive === true} theme={scope.resolvedTheme} />,
    ...(scenario === 'hold-countdown' ? {
      holdCountdown: () => <SeatLayerPickerHoldCountdown clock={() => seatLayerVisualFixtureClock} />,
    } : {}),
    ...(scenario === 'custom-controls' ? {
      mapControls: () => <View pointerEvents="box-none" style={styles.customControlsOwner}>
        <View style={styles.customControlsTop}>
          <SeatLayerPickerOverviewButton />
          <SeatLayerPickerViewModeControl />
        </View>
        <View style={styles.customControlsBottom}>
          <SeatLayerPickerColorblindButton />
          <SeatLayerPickerZoomInButton />
          <SeatLayerPickerZoomOutButton />
          <SeatLayerPickerZoomToFitButton />
        </View>
      </View>,
    } : {}),
  }), [device, immersiveValidation, scenario, scope.resolvedTheme]);
  const onCheckout = useCallback((handoff: SeatLayerPickerCheckoutHandoff) => {
    if (scenario === 'secured') return new Promise<never>(() => undefined);
    if (scenario === 'seat-tier') setCheckoutHandoff(handoff);
    return undefined;
  }, [scenario]);
  const wide = device === undefined && scenario === 'wide';
  const panelInitiallyCollapsed = baseScope.presentation.sheet !== 'expanded';
  return (
    <FixtureScopeProvider value={scope}>
      <View
        testID={`seatlayer-visual-fixture-${mode}-${scenario}`}
        style={[device ? styles.deviceFrame : wide ? styles.wideFrame : styles.frame, { backgroundColor: scope.resolvedTheme.colors.background }]}
      >
        <SeatLayerPickerAdaptiveLayout
          builders={builders}
          onCheckout={onCheckout}
          options={{
            layout: device ? 'adaptive' : wide ? 'wide' : 'phone',
            haptics: false,
            panelInitiallyCollapsed,
            enable3D: scenario !== 'filters',
            seatCard: seatCardFixture(scenario)?.seatCard,
          }}
          safeAreaInsets={device ? device.insets : wide ? seatLayerVisualFixtureWideSafeAreaInsets : seatLayerVisualFixtureSafeAreaInsets}
        />
        {device === undefined && scenario === 'filters' ? <FilterEvidence state={filterState} scope={scope} /> : null}
        {checkoutHandoff ? <TierCheckoutEvidence handoff={checkoutHandoff} scope={scope} /> : null}
      </View>
    </FixtureScopeProvider>
  );
}

function FilterEvidence({ state, scope }: Readonly<{
  state: FixtureFilterState;
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const categories = state.categoryKeys.length ? state.categoryKeys.join(', ') : 'all';
  const needs = state.accessKeys.length ? state.accessKeys.join(', ') : 'none';
  const label = `Filter state · categories ${categories} · needs ${needs} · limited ${state.limited} · colourblind ${state.colorblind}`;
  return <View
    accessible
    accessibilityLabel={label}
    pointerEvents="none"
    testID="seatlayer-filter-evidence"
    style={[styles.filterEvidence, {
      backgroundColor: scope.resolvedTheme.colors.surface,
      borderColor: scope.resolvedTheme.colors.divider,
    }]}
  >
    <Text style={[styles.filterEvidenceTitle, { color: scope.resolvedTheme.colors.text }]}>FILTER STATE</Text>
    <Text style={[styles.filterEvidenceText, { color: scope.resolvedTheme.colors.text }]}>{`Categories: ${categories}`}</Text>
    <Text style={[styles.filterEvidenceText, { color: scope.resolvedTheme.colors.text }]}>{`Needs: ${needs}`}</Text>
    <Text style={[styles.filterEvidenceText, { color: scope.resolvedTheme.colors.text }]}>{`Limited: ${state.limited} · Colourblind: ${state.colorblind}`}</Text>
    <Text style={[styles.filterEvidenceTrace, { color: scope.resolvedTheme.colors.mutedText }]}>{state.trace}</Text>
  </View>;
}

function FixtureImmersiveMapSurface({
  evidence,
  state,
  theme,
  onClosePanorama,
}: Readonly<{
  evidence: boolean;
  state: FixtureImmersiveState;
  theme: SeatLayerPickerScopeValue['resolvedTheme'];
  onClosePanorama: () => void;
}>): React.ReactElement {
  const target = state.targetSeatId ?? 'overview';
  return <View style={styles.immersiveFixtureRoot}>
    <NeutralMapSurface
      immersive={state.buyerView === 'venue3d' || state.seatView !== undefined}
      theme={theme}
    />
    {state.seatView ? <>
      <View pointerEvents="none" style={styles.panoramaStandIn}>
        <Text style={styles.panoramaGlyph}>↻</Text>
      </View>
      <Pressable
        accessibilityLabel="Close panorama"
        accessibilityRole="button"
        onPress={onClosePanorama}
        style={styles.panoramaClose}
      >
        <Text style={styles.panoramaCloseText}>×  Close panorama</Text>
      </Pressable>
    </> : !evidence ? null : <View
      accessible
      accessibilityLabel={`Immersive state · ${state.buyerView} · ${target} · ${state.navigationMode} · cart retained guest-t22-1, guest-t22-2, guest-t22-3`}
      pointerEvents="none"
      testID="seatlayer-immersive-evidence"
      style={[styles.immersiveEvidence, {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.divider,
      }]}
    >
      <Text style={[styles.immersiveEvidenceTitle, { color: theme.colors.text }]}>{`${state.buyerView === 'venue3d' ? '3D' : 'MAP'} · ${target} · ${state.navigationMode}`}</Text>
      <Text style={[styles.immersiveEvidenceText, { color: theme.colors.mutedText }]}>Cart retained · 3 seats · €285</Text>
      <Text style={[styles.immersiveEvidenceTrace, { color: theme.colors.mutedText }]}>{state.trace}</Text>
    </View>}
  </View>;
}

function TierCheckoutEvidence({ handoff, scope }: Readonly<{
  handoff: Readonly<SeatLayerPickerCheckoutHandoff>;
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const line = handoff.lineItems[0];
  const tier = line?.tierId === 'child' ? 'Child' : line?.tierId === 'adult' ? 'Adult' : 'Unknown tier';
  const amount = scope.formatMoney(line?.unitPrice ?? handoff.total, line?.currency ?? handoff.currency);
  const label = `Checkout handoff · Gold · ${tier} · ${amount}`;
  return <View
    accessible
    accessibilityLabel={label}
    testID="seatlayer-tier-checkout-handoff"
    style={[styles.tierCheckoutEvidence, { backgroundColor: scope.resolvedTheme.colors.background }]}
  >
    <Text style={[styles.tierCheckoutEyebrow, { color: scope.resolvedTheme.colors.accent, fontFamily: scope.resolvedTheme.fontFamily }]}>CHECKOUT HANDOFF</Text>
    <Text style={[styles.tierCheckoutTitle, { color: scope.resolvedTheme.colors.text, fontFamily: scope.resolvedTheme.fontFamily }]}>Gold · {tier}</Text>
    <Text style={[styles.tierCheckoutAmount, { color: scope.resolvedTheme.colors.text, fontFamily: scope.resolvedTheme.fontFamily }]}>{amount}</Text>
    <Text style={[styles.tierCheckoutMeta, { color: scope.resolvedTheme.colors.mutedText, fontFamily: scope.resolvedTheme.fontFamily }]}>Hold {handoff.holdId}</Text>
  </View>;
}

export function SeatLayerPickerLightVisualFixture(): React.ReactElement {
  return <SeatLayerPickerVisualFixture mode="light" />;
}

export function SeatLayerPickerDarkVisualFixture(): React.ReactElement {
  return <SeatLayerPickerVisualFixture mode="dark" />;
}

const styles = StyleSheet.create({
  deviceFrame: { flex: 1, overflow: 'hidden' },
  frame: { alignSelf: 'center', height: seatLayerVisualFixtureHeight, overflow: 'hidden', width: seatLayerVisualFixtureWidth },
  wideFrame: { alignSelf: 'center', height: seatLayerVisualFixtureWideHeight, overflow: 'hidden', width: seatLayerVisualFixtureWideWidth },
  customControlsOwner: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  customControlsTop: { alignItems: 'flex-end', gap: 6, position: 'absolute', right: 10, top: 10 },
  customControlsBottom: { bottom: 10, gap: 6, position: 'absolute', right: 10 },
  tierCheckoutEvidence: { alignItems: 'center', bottom: 0, justifyContent: 'center', left: 0, paddingHorizontal: 24, position: 'absolute', right: 0, top: 0 },
  filterEvidence: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, left: 54, padding: 12, position: 'absolute', right: 54, top: 190 },
  filterEvidenceTitle: { fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  filterEvidenceText: { fontSize: 13, marginTop: 3 },
  filterEvidenceTrace: { fontSize: 11, marginTop: 7 },
  immersiveFixtureRoot: { flex: 1 },
  immersiveEvidence: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, left: 20, padding: 12, position: 'absolute', right: 20, top: 70 },
  immersiveEvidenceTitle: { fontSize: 14, fontWeight: '900' },
  immersiveEvidenceText: { fontSize: 12, marginTop: 4 },
  immersiveEvidenceTrace: { fontSize: 11, marginTop: 6 },
  panoramaStandIn: { alignItems: 'center', backgroundColor: '#28394CCC', bottom: 0, justifyContent: 'center', left: 0, position: 'absolute', right: 0, top: 0 },
  panoramaGlyph: { color: '#FFFFFF66', fontSize: 88, fontWeight: '200' },
  panoramaClose: { backgroundColor: '#E7C8FF', borderRadius: 22, left: 12, paddingHorizontal: 16, paddingVertical: 10, position: 'absolute', top: 12 },
  panoramaCloseText: { color: '#29143D', fontSize: 13, fontWeight: '800' },
  tierCheckoutEyebrow: { fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  tierCheckoutTitle: { fontSize: 24, fontWeight: '900', marginTop: 12 },
  tierCheckoutAmount: { fontSize: 42, fontWeight: '900', marginTop: 8 },
  tierCheckoutMeta: { fontSize: 14, marginTop: 12 },
});
