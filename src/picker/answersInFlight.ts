/**
 * The answers a buyer has given to a card and that are still on their way, by
 * controller. Until the last one is back nothing gives its seat back, and a
 * seat pressed meanwhile is asked about after it.
 */
const inFlight = new WeakMap<object, number>();

/** Call the result when the answer is back, or when its card has gone. */
export function seatLayerPickerAnswerBegins(controller: object): () => void {
  inFlight.set(controller, (inFlight.get(controller) ?? 0) + 1);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    inFlight.set(controller, (inFlight.get(controller) ?? 1) - 1);
  };
}

export function seatLayerPickerAnswerIsInFlight(controller: object): boolean {
  return (inFlight.get(controller) ?? 0) > 0;
}
