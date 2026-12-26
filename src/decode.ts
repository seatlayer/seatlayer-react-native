import {
  asArray,
  asFiniteNumber,
  asInteger,
  asObject,
  asString,
  type JsonValue,
} from './json';
import { decodeProtocolRange, nativeProtocolRange } from './bridge/protocol';
import type {
  BestAvailableResult,
  BuyerAccessExpiredEvent,
  BuyerAccessUnavailableEvent,
  BundleInfo,
  CategoryTier,
  FloorInfo,
  GAArea,
  HoldLineItem,
  HoldResult,
  ReadyInfo,
  SeatCommercialAttributes,
  SeatHoverDetails,
  SelectedObjectUnavailableEvent,
  SeatResale,
  SeatSuite,
  SelectedSeat,
  SelectionValidity,
} from './types';

function strings(value: unknown): string[] {
  return asArray(value)
    .map(asString)
    .filter((item): item is string => item !== undefined);
}

function decodeTier(value: unknown): CategoryTier | undefined {
  const object = asObject(value);
  const id = asString(object?.id);
  const name = asString(object?.name);
  const price = asFiniteNumber(object?.price);
  if (!id || !name || price === undefined) return undefined;
  return {
    id,
    name,
    price,
    ...(asString(object?.currency) === undefined
      ? {}
      : { currency: asString(object?.currency) }),
    ...(asString(object?.restriction) === undefined
      ? {}
      : { restriction: asString(object?.restriction) }),
    ...(asString(object?.buyerMessage) === undefined
      ? {}
      : { buyerMessage: asString(object?.buyerMessage) }),
  };
}

function decodeCommercial(
  value: unknown,
): SeatCommercialAttributes | undefined {
  const object = asObject(value);
  if (!object) return undefined;
  return {
    ...(typeof object.restrictedView === 'boolean'
      ? { restrictedView: object.restrictedView }
      : {}),
    ...(typeof object.obstructedView === 'boolean'
      ? { obstructedView: object.obstructedView }
      : {}),
    ...(typeof object.premium === 'boolean' ? { premium: object.premium } : {}),
    ...(asString(object.note) === undefined ? {} : { note: asString(object.note) }),
  };
}

export function decodeSelectedSeat(value: unknown): SelectedSeat | undefined {
  const object = asObject(value);
  const id = asString(object?.id);
  const label = asString(object?.label);
  if (!id || !label) return undefined;
  const tiers = asArray(object?.tiers)
    .map(decodeTier)
    .filter((item): item is CategoryTier => item !== undefined);
  const accessibility = asArray(object?.accessibility)
    .map(asString)
    .filter((item): item is string => item !== undefined);
  const commercial = decodeCommercial(object?.commercial);
  const suite = decodeSeatSuite(object?.suite);
  const resale = decodeSeatResale(object?.resale);
  return {
    id,
    label,
    ...(asString(object?.displayLabel) === undefined
      ? {}
      : { displayLabel: asString(object?.displayLabel) }),
    ...(asString(object?.categoryKey) === undefined
      ? {}
      : { categoryKey: asString(object?.categoryKey) }),
    ...(asFiniteNumber(object?.price) === undefined
      ? {}
      : { price: asFiniteNumber(object?.price) }),
    ...(object?.tiers === undefined || object?.tiers === null ? {} : { tiers }),
    ...(asString(object?.tierId) === undefined
      ? {}
      : { tierId: asString(object?.tierId) }),
    ...decodeSelectedSeatStrings(object),
    ...decodeSelectedSeatIntegers(object),
    ...(typeof object?.aisle === 'boolean' ? { aisle: object.aisle } : {}),
    ...(object?.accessibility === undefined || object?.accessibility === null
      ? {}
      : { accessibility }),
    ...(commercial === undefined ? {} : { commercial }),
    ...(suite === undefined ? {} : { suite }),
    ...(resale === undefined ? {} : { resale }),
  } as SelectedSeat;
}

function decodeSeatResale(value: unknown): SeatResale | undefined {
  const object = asObject(value);
  return object === undefined ? undefined
    : Object.freeze({ seatIds: Object.freeze(strings(object.seatIds)) });
}

/** The suite a seat or a cart line names; undefined without an id and a name. */
export function decodeSeatSuite(value: unknown): SeatSuite | undefined {
  const object = asObject(value);
  const id = asString(object?.id);
  const name = asString(object?.name)?.trim();
  if (!id || !name) return undefined;
  return Object.freeze({ id, name, seats: Math.max(0, asInteger(object?.seats) ?? 0) });
}

function decodeSelectedSeatStrings(
  object: Record<string, unknown> | undefined,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of [
    'displayType',
    'rowType',
    'objectId',
    'objectType',
    'sectionLabel',
    'rowLabel',
    'seatNumber',
    'floorId',
    'levelName',
    'currency',
    'bookingMode',
    'wheelchairSpaceType',
    'status',
    'boothType',
    'entrance',
  ]) {
    const value = asString(object?.[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

function decodeSelectedSeatIntegers(
  object: Record<string, unknown> | undefined,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of ['quantity', 'capacity', 'minOccupancy', 'maxOccupancy']) {
    const value = asInteger(object?.[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function decodeSelectionValidity(
  value: unknown,
): SelectionValidity | undefined {
  const object = asObject(value);
  const isValid = typeof object?.isValid === 'boolean' ? object.isValid : undefined;
  const count = asInteger(object?.count);
  const required = asInteger(object?.required);
  const remaining = asInteger(object?.remaining);
  if (
    isValid === undefined ||
    count === undefined ||
    required === undefined ||
    remaining === undefined
  ) return undefined;
  return {
    isValid,
    count,
    required,
    remaining,
    seats: asArray(object?.seats)
      .map(decodeSelectedSeat)
      .filter((seat): seat is SelectedSeat => seat !== undefined),
    violations: strings(object?.violations),
  };
}

export function decodeBuyerAccessExpired(
  value: unknown,
): BuyerAccessExpiredEvent | undefined {
  const object = asObject(value);
  const reason = asString(object?.reason);
  const refreshed = typeof object?.refreshed === 'boolean'
    ? object.refreshed
    : undefined;
  if (!reason || refreshed === undefined) return undefined;
  return {
    reason,
    refreshed,
    ...(asString(object?.code) === undefined
      ? {}
      : { code: asString(object?.code) }),
  };
}

export function decodeBuyerAccessUnavailable(
  value: unknown,
): BuyerAccessUnavailableEvent | undefined {
  const object = asObject(value);
  const reason = asString(object?.reason);
  const retryable = typeof object?.retryable === 'boolean'
    ? object.retryable
    : undefined;
  if (!reason || retryable === undefined) return undefined;
  return {
    reason,
    retryable,
    ...(asString(object?.code) === undefined
      ? {}
      : { code: asString(object?.code) }),
    ...(asInteger(object?.status) === undefined
      ? {}
      : { status: asInteger(object?.status) }),
  };
}

export function decodeSelectedObjectsUnavailable(
  value: unknown,
): SelectedObjectUnavailableEvent | undefined {
  const object = asObject(value);
  const reason = asString(object?.reason);
  if (!reason) return undefined;
  return {
    labels: strings(object?.labels),
    reason,
    ...(asString(object?.code) === undefined
      ? {}
      : { code: asString(object?.code) }),
  };
}

function decodeLineItem(value: unknown): HoldLineItem | undefined {
  const object = asObject(value);
  const label = asString(object?.label);
  if (!label) return undefined;
  return {
    label,
    ...(asString(object?.objectId) === undefined
      ? {}
      : { objectId: asString(object?.objectId) }),
    ...(asString(object?.objectType) === undefined
      ? {}
      : { objectType: asString(object?.objectType) }),
    ...(asString(object?.categoryKey) === undefined
      ? {}
      : { categoryKey: asString(object?.categoryKey) }),
    ...(asString(object?.tierId) === undefined
      ? {}
      : { tierId: asString(object?.tierId) }),
    ...(asFiniteNumber(object?.unitPrice) === undefined
      ? {}
      : { unitPrice: asFiniteNumber(object?.unitPrice) }),
    ...(asString(object?.currency) === undefined
      ? {}
      : { currency: asString(object?.currency) }),
    ...(asInteger(object?.quantity) === undefined
      ? {}
      : { quantity: asInteger(object?.quantity) }),
  } as HoldLineItem;
}

export function decodeHold(value: unknown): HoldResult | undefined {
  const object = asObject(value);
  const holdId = asString(object?.holdId);
  const expiresAt = asFiniteNumber(object?.expiresAt);
  if (!holdId || expiresAt === undefined) return undefined;
  const seats = asArray(object?.seats)
    .map(decodeSelectedSeat)
    .filter((item): item is SelectedSeat => item !== undefined);
  const items = asArray(object?.items)
    .map(decodeLineItem)
    .filter((item): item is HoldLineItem => item !== undefined);
  return {
    holdId,
    expiresAt,
    ...(object?.seats === undefined ? {} : { seats }),
    ...(object?.items === undefined ? {} : { items }),
  };
}

export function decodeBestAvailable(
  value: unknown,
): BestAvailableResult | undefined {
  const hold = decodeHold(value);
  if (!hold) return undefined;
  return { ...hold, labels: strings(asObject(value)?.labels) };
}

function integers(
  object: ReturnType<typeof asObject>,
  keys: readonly string[],
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of keys) {
    const value = asInteger(object?.[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function decodeGAArea(value: unknown): GAArea | undefined {
  const object = asObject(value);
  const id = asString(object?.id);
  if (!id) return undefined;
  const tiers = asArray(object?.tiers)
    .map(decodeTier)
    .filter((item): item is CategoryTier => item !== undefined);
  return {
    id,
    ...(asString(object?.label) === undefined
      ? {}
      : { label: asString(object?.label) }),
    ...(asString(object?.displayLabel) === undefined
      ? {}
      : { displayLabel: asString(object?.displayLabel) }),
    ...(asString(object?.displayType) === undefined
      ? {}
      : { displayType: asString(object?.displayType) }),
    ...(asString(object?.entrance) === undefined
      ? {}
      : { entrance: asString(object?.entrance) }),
    ...(asInteger(object?.capacity) === undefined
      ? {}
      : { capacity: asInteger(object?.capacity) }),
    ...(asInteger(object?.available) === undefined
      ? {}
      : { available: asInteger(object?.available) }),
    ...(asString(object?.categoryKey) === undefined
      ? {}
      : { categoryKey: asString(object?.categoryKey) }),
    ...(asFiniteNumber(object?.price) === undefined
      ? {}
      : { price: asFiniteNumber(object?.price) }),
    ...(asString(object?.currency) === undefined
      ? {}
      : { currency: asString(object?.currency) }),
    ...(object?.tiers === undefined || object?.tiers === null ? {} : { tiers }),
    ...(asString(object?.bookingMode) === undefined
      ? {}
      : { bookingMode: asString(object?.bookingMode) }),
    ...integers(object, [
      'minOccupancy', 'maxOccupancy', 'wheelchairPlaces', 'wheelchairAvailable',
    ]),
  } as GAArea;
}

export function decodeFloor(value: unknown): FloorInfo | undefined {
  const object = asObject(value);
  const id = asString(object?.id);
  if (!id) return undefined;
  return {
    id,
    ...(asString(object?.name) === undefined ? {} : { name: asString(object?.name) }),
    ...(asString(object?.label) === undefined
      ? {}
      : { label: asString(object?.label) }),
    ...(asFiniteNumber(object?.level) === undefined
      ? {}
      : { level: asFiniteNumber(object?.level) }),
  } as FloorInfo;
}

export function decodeSeatHover(
  value: unknown,
): SeatHoverDetails | undefined {
  const object = asObject(value);
  if (!object) return undefined;
  return {
    ...(asString(object.seatId) === undefined
      ? {}
      : { seatId: asString(object.seatId) }),
    ...(asString(object.label) === undefined
      ? {}
      : { label: asString(object.label) }),
    ...(asString(object.displayLabel) === undefined
      ? {}
      : { displayLabel: asString(object.displayLabel) }),
    ...(asString(object.categoryKey) === undefined
      ? {}
      : { categoryKey: asString(object.categoryKey) }),
    ...(asFiniteNumber(object.price) === undefined
      ? {}
      : { price: asFiniteNumber(object.price) }),
    ...(asString(object.status) === undefined
      ? {}
      : { status: asString(object.status) }),
  } as SeatHoverDetails;
}

export function decodeBundleInfo(value: JsonValue | undefined): BundleInfo {
  const object = asObject(value);
  return {
    protocol: decodeProtocolRange(object?.protocol) ?? nativeProtocolRange,
    ...(asString(object?.bundle) === undefined
      ? {}
      : { version: asString(object?.bundle) }),
    commands: strings(object?.commands),
    events: strings(object?.events),
    capabilities: strings(object?.capabilities),
    raw: value,
  };
}

export function decodeReadyInfo(value: JsonValue | undefined): ReadyInfo {
  const object = asObject(value);
  const chart = asObject(object?.chart);
  return {
    protocolRevision: asInteger(object?.protocol) ?? nativeProtocolRange.max,
    ...(asString(object?.mode) === undefined
      ? {}
      : { mode: asString(object?.mode) }),
    ...(asString(object?.transport) === undefined
      ? {}
      : { platform: asString(object?.transport) }),
    ...(asString(chart?.event) === undefined
      ? {}
      : { eventKey: asString(chart?.event) }),
    raw: value,
  };
}
