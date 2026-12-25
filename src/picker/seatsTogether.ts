import { asArray, asInteger, asObject, asString } from '../json';

/**
 * The seats that one card asks about together (`seats-together-v1`): the one
 * the buyer pressed, and the free ones beside it that they asked for too. All
 * of them are selected, and none is in the cart until the buyer adds them.
 */
export interface SeatLayerSeatsTogether {
  /** The seat the buyer pressed. */
  readonly seatId: string;
  /** All of them, the pressed seat too, in the order of their row. */
  readonly seatIds: readonly string[];
  /**
   * How many there can be: what is free beside the seat at its price, and what
   * the buyer's limit leaves.
   */
  readonly most: number;
  /**
   * True where these seats are sold together and in no other number, as the
   * seats that one holder sells on are.
   */
  readonly whole?: boolean;
}

/** The page's report, or undefined where it reports none that has the pressed seat in it. */
export function decodeSeatLayerSeatsTogether(value: unknown): SeatLayerSeatsTogether | undefined {
  const item = asObject(value);
  const seatId = asString(item?.seatId);
  const seatIds = asArray(item?.seatIds)
    .map(asString)
    .filter((id): id is string => id !== undefined);
  if (!seatId || !seatIds.includes(seatId)) return undefined;
  return Object.freeze({
    seatId,
    seatIds: Object.freeze(seatIds),
    most: asInteger(item?.most) ?? seatIds.length,
    ...(item?.whole === true ? { whole: true } : {}),
  });
}

/** `seat` as `selection` has it, and after it the others there that are sold only with it. */
export function seatLayerSoldTogether<T extends SeatSoldLike>(
  selection: readonly T[], seat: T,
): readonly [T, ...T[]] {
  const now = selection.find((one) => one.id === seat.id) ?? seat;
  const ids = now.resale?.seatIds ?? [];
  return [now, ...selection.filter((one) => one.id !== seat.id && ids.includes(one.id ?? ''))];
}

interface SeatSoldLike {
  readonly id?: string | null;
  readonly resale?: Readonly<{ seatIds: readonly string[] }> | null;
}
