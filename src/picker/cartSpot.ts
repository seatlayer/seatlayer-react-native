import { createContext, useContext, type RefObject } from 'react';
import type { View } from 'react-native';

/**
 * Where the cart counts its tickets: the ticket a buyer has just added lands
 * there. The ready-made picker gives the place, and the words of the cart that
 * are drawn put themselves in it.
 */
const CartSpotContext = createContext<RefObject<View | null> | undefined>(undefined);

export const SeatLayerCartSpotProvider = CartSpotContext.Provider;

export function useSeatLayerCartSpot(): RefObject<View | null> | undefined {
  return useContext(CartSpotContext);
}
