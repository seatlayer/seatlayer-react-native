interface Box { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

/**
 * Converts window coordinates into the ready-made picker's overlay space.
 *
 * `spot` is where the cart's words are. Without it the way ends over the foot
 * of the screen, `bottomInset` from its edge.
 */
export function planSeatLayerSelectionFlight(
  root: Box, origin: Readonly<{ x: number; y: number }>, bottomInset: number, spot?: Box,
): Readonly<{ from: { x: number; y: number }; to: { x: number; y: number } }> | undefined {
  const values = [root.x, root.y, root.width, root.height, origin.x, origin.y, bottomInset];
  if (!values.every(Number.isFinite) || root.width <= 0 || root.height <= 0) return undefined;
  return Object.freeze({
    from: Object.freeze({ x: origin.x - root.x, y: origin.y - root.y }),
    to: Object.freeze(spot !== undefined && seatLayerSelectionFlightSpot(spot) ? {
      x: spot.x + spot.width / 2 - root.x,
      y: spot.y + spot.height / 2 - root.y,
    } : {
      x: root.width / 2,
      y: Math.max(0, root.height - Math.max(0, bottomInset) - 24),
    }),
  });
}

/** Whether words were drawn at a place that was measured. */
export function seatLayerSelectionFlightSpot(spot: Box): boolean {
  return [spot.x, spot.y, spot.width, spot.height].every(Number.isFinite) && spot.width > 0 && spot.height > 0;
}
