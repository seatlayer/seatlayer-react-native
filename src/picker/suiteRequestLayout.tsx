import React, { useCallback, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';

import { renderSeatLayerPickerAdaptivePart } from './adaptiveParts';
import type { SeatLayerPickerBuilders } from './builders';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { SeatLayerSuiteRequestCard, type SeatLayerSuiteRequestCardProps } from './SeatLayerSuiteRequestCard';
import { useSeatLayerPickerHeldPrompt } from './seatRemovalPrompt';
import type { SeatLayerPickerSuiteRequest } from './suiteRequest';
import { dismissSeatLayerSuite, seatLayerSuitePromptKind, useSeatLayerSuiteRequest } from './suiteRequestHooks';
import { seatLayerPickerTokens } from './tokens.g';

/** A finger that travelled further than this was moving the map, not pressing it. */
const pressSlop = 10;

type Touches = Readonly<Partial<Record<
  'onTouchStart' | 'onTouchMove' | 'onTouchEnd' | 'onTouchCancel', (event: GestureResponderEvent) => void
>>>;

/** The suite's card in the ready-made layout, and what it needs of the map under it. */
export interface SeatLayerSuiteRequestLayout {
  readonly part: React.ReactNode | null;
  readonly promptKey: string;
  /**
   * For the view around the map. The page takes the same touch, so a press on
   * another seat opens that seat's card at once.
   */
  readonly touches: Touches;
}

/** The prompt that is open over the map, unless it is the suite's own: that one leaves the map its touches. */
export function seatLayerSuiteStandsAside(scope: Pick<SeatLayerPickerScopeValue, 'presentation'>): boolean {
  const { prompt } = scope.presentation;
  return prompt === null || prompt.kind === seatLayerSuitePromptKind;
}

/** `suite` is the one whose card stands over the map now, or null. */
export function useSeatLayerSuiteRequestLayout(
  scope: SeatLayerPickerScopeValue,
  builders: SeatLayerPickerBuilders | undefined,
  suite: SeatLayerPickerSuiteRequest | null,
  card: SeatLayerSuiteRequestCardProps,
): SeatLayerSuiteRequestLayout | undefined {
  const live = useRef(scope);
  live.current = scope;
  const dismiss = useCallback(() => dismissSeatLayerSuite(live.current), []);
  // The card holds the prompt itself; one of the app's own cannot.
  useSeatLayerPickerHeldPrompt(
    scope, 'seatlayer-suite-request-layout', seatLayerSuitePromptKind,
    suite === null || builders?.suiteRequest === undefined ? undefined : suite.id, dismiss,
  );
  const touches = usePressBeside(suite?.id, () => {
    live.current.emitHaptic('cardCancelled');
    live.current.controller.leaveSuiteRequestByPress();
  });
  if (suite === null) return undefined;
  const part = renderSeatLayerPickerAdaptivePart(builders, scope, 'suiteRequest', <SeatLayerSuiteRequestCard {...card} />);
  return {
    // The picker's own card keeps what it said while it leaves; one of the app's
    // own would show the suite that follows it.
    part: part === null || builders?.suiteRequest === undefined ? part : <WhileAsked id={suite.id}>{part}</WhileAsked>,
    promptKey: `suite:${suite.id}`,
    touches,
  };
}

function WhileAsked({ children, id }: Readonly<{ children: React.ReactNode; id: string }>): React.ReactElement | null {
  return useSeatLayerSuiteRequest()?.id === id ? <>{children}</> : null;
}

/** Calls `onPress` for a press on the map while the card of `suite` is up. A finger that moves the map is none. */
function usePressBeside(suite: string | undefined, onPress: () => void): Touches {
  const start = useRef<Readonly<{ x: number; y: number }> | undefined>(undefined);
  // The second tap of a double tap lands while the card is still coming in. It
  // was meant for the map, so it does not answer a card nobody has read.
  const arrived = useRef({ at: 0, suite });
  if (arrived.current.suite !== suite) { arrived.current = { at: Date.now(), suite }; start.current = undefined; }
  if (suite === undefined) return none;
  const far = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) =>
    start.current === undefined || Math.hypot(pageX - start.current.x, pageY - start.current.y) > pressSlop;
  return {
    onTouchStart: ({ nativeEvent: { pageX, pageY, touches } }) => {
      const early = Date.now() - arrived.current.at < seatLayerPickerTokens.motion.duration.cardEnter;
      start.current = early || (touches?.length ?? 1) > 1 ? undefined : { x: pageX, y: pageY };
    },
    onTouchMove: (event) => { if (far(event)) start.current = undefined; },
    onTouchEnd: (event) => {
      const pressed = !far(event);
      start.current = undefined;
      if (pressed) onPress();
    },
    onTouchCancel: () => { start.current = undefined; },
  };
}

const none: Touches = Object.freeze({});
