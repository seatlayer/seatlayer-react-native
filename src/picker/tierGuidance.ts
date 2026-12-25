import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';

/** What a buyer has to know about a ticket type before choosing it. */
export function seatLayerPickerTierGuidance(
  scope: Pick<SeatLayerPickerScopeValue, 'strings'>, tier: Readonly<{ buyerMessage?: string; restriction?: string }>,
): string | undefined {
  if (typeof tier.buyerMessage === 'string' && tier.buyerMessage) return tier.buyerMessage;
  if (tier.restriction !== 'companion') return undefined;
  const key = 'tierCompanionGuidance';
  const resolved = scope.strings.translate(key);
  return resolved === key ? undefined : resolved;
}
