import React, { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerAnnounce } from './a11y';
import { resolveSeatLayerPickerMapChromeTheme } from './mapChromeTheme';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { SeatLayerPickerStatementCard } from './statementCard';
import { seatLayerPickerTokens } from './tokens.g';
import { useSeatLayerWaitingLineNote } from './waitingLineHooks';

export interface SeatLayerPickerLineNoteProps {
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * The waiting line's note above the cart (§3.13.15): when the sale opens, and
 * that the page opens it by itself. Draws nothing on an event without one.
 */
export function SeatLayerPickerLineNote(props: SeatLayerPickerLineNoteProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const note = useSeatLayerWaitingLineNote(scope.controller);
  const appeared = note !== null;
  // Said once, when it appears; its words may change under a screen reader
  // that has already heard them.
  useEffect(() => {
    if (note !== null) seatLayerPickerAnnounce([note.heading, note.sentence].filter(Boolean).join('. '));
  }, [appeared]);
  if (note === null) return null;
  return (
    <SeatLayerPickerStatementCard
      lines={[note.sentence]}
      style={props.style}
      testID="seatlayer-line-note"
      theme={resolveSeatLayerPickerMapChromeTheme(scope.resolvedTheme, scope.snapshot)}
      title={note.heading}
    />
  );
}

/** The note in the wide panel, where it keeps the cart's own sides. */
export function SeatLayerPickerWideLineNote(): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  if (useSeatLayerWaitingLineNote(scope.controller) === null) return null;
  return <View style={wide}><SeatLayerPickerLineNote /></View>;
}

const wide = { marginHorizontal: seatLayerPickerTokens.size.widePanelPadX, marginVertical: 12 } as const;
