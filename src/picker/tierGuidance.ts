import {
  projectSeatLayerPickerDecision, type SeatLayerPickerDecisionCandidate, type SeatLayerPickerDecisionScope,
} from './decisionPrompts';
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

/**
 * Whether a seat's ticket types give its card anything to draw: a choice
 * between several, or the guidance of its one type.
 */
export function seatLayerPickerHasTierContent(
  scope: SeatLayerPickerDecisionScope & Pick<SeatLayerPickerScopeValue, 'strings'>,
  candidate: SeatLayerPickerDecisionCandidate | undefined,
): boolean {
  const decision = projectSeatLayerPickerDecision(scope, candidate);
  if (decision?.kind !== 'tier') return false;
  return decision.tiers.length > 1 || (decision.tiers[0] !== undefined && seatLayerPickerTierGuidance(scope, decision.tiers[0]) !== undefined);
}
