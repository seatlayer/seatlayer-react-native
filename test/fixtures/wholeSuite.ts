import { seatLayerPickerSnapshotSchema } from '../../src/picker/models';

/** A page's snapshot of an event that sells one section, eight seats, as a suite. */
export const suiteRef = { id: 'stalls-3', name: 'Stalls D', seats: 8 };

export const suiteEntry = {
  id: 'stalls-3', name: 'Stalls D', guests: 8, guestsText: '8 guests', kindText: 'Whole suite',
  placeText: 'Rows D–E, seats 1–4', includedText: 'Private bar and parking',
  addText: 'Add suite', removeText: 'Remove suite', price: 600, currency: 'EUR',
  labels: ['D-1', 'D-2', 'D-3', 'D-4', 'E-1', 'E-2', 'E-3', 'E-4'],
  seatIds: ['r3:0', 'r3:1', 'r3:2', 'r3:3', 'r4:0', 'r4:1', 'r4:2', 'r4:3'],
};

/** The unit price is not an eighth of the suite's, so a sum of lines is never its price. */
const seat = (label: string, id: string, suite: unknown = suiteRef) => ({
  id, label, objectId: id.split(':')[0], objectType: 'seat', sectionLabel: suite ? 'Stalls D' : 'Arena A',
  rowLabel: label.split('-')[0], seatNumber: label.split('-')[1], categoryKey: 'stalls', price: 70, currency: 'EUR',
  ...(suite ? { suite } : { tiers: [{ id: 'adult', label: 'Adult', price: 70 }, { id: 'child', label: 'Child', price: 40 }] }),
});

const line = (item: ReturnType<typeof seat>) => ({
  label: item.label, seatId: item.id, sectionLabel: item.sectionLabel, rowLabel: item.rowLabel, seatNumber: item.seatNumber,
  objectId: item.objectId, objectType: 'seat', categoryKey: 'stalls', tierId: null, unitPrice: 70, currency: 'EUR', quantity: 1,
  ...('suite' in item ? { suite: item.suite, suiteId: 'stalls-3' } : {}),
});

export const suiteSeats = suiteEntry.labels.map((label, index) => seat(label, suiteEntry.seatIds[index]!));
export const loneSeat = seat('A-7', 'a1:6', null);

export function suiteSnapshot(input: Readonly<{
  revision?: number;
  seats?: readonly ReturnType<typeof seat>[];
  countText?: string | null;
  suites?: readonly unknown[];
  hold?: Record<string, unknown>;
  more?: Record<string, unknown>;
}> = {}): Record<string, unknown> {
  const seats = input.seats ?? suiteSeats;
  return {
    schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: input.revision ?? 1,
    event: { key: 'ev', name: 'Night at the Grand', currency: 'EUR' },
    branding: {}, catalog: { categories: [{ key: 'stalls', label: 'Stalls', color: '#2f9e44', price: 70, available: 90 }] }, map: {},
    selection: { seats, maxSelection: 4 },
    cart: {
      currency: 'EUR', quantity: seats.length, total: 600, items: seats.map(line),
      ...(input.countText === undefined ? { countText: '1 suite · 8 guests' } : { countText: input.countText }),
    },
    suites: input.suites ?? [suiteEntry], hold: input.hold ?? {}, access: {}, ...input.more,
  };
}
