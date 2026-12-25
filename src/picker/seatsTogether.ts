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
  });
}
