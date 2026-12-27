import React from 'react';

import { ConfirmCardBox } from './confirmCardParts';
import { seatLayerPickerInkOnQuiet, seatLayerPickerQuietGround } from './confirmCardTheme';
import type { SeatLayerPickerSeatConfidence } from './models';

/**
 * §3.8.7 — the passport of the seat in 3D: what the model on screen is based
 * on, in two lines. It is a button only where the host can open the whole of
 * it; otherwise the two lines are the information.
 */

export interface SeatLayerPickerConfidenceTeaserTheme {
  readonly accent: string;
  readonly surface: string;
  readonly divider: string;
  readonly text: string;
  readonly mutedText: string;
  readonly fontFamily?: string;
}

export interface ConfidenceTeaserProps {
  readonly confidence: SeatLayerPickerSeatConfidence;
  readonly theme: SeatLayerPickerConfidenceTeaserTheme;
  readonly passportLabel: string;
  /** Only where the host can actually open the passport (§4.9). */
  readonly onOpen?: () => void;
}

/** The one line under the headline: what was modelled, else what is real. */
export function seatLayerPickerConfidenceDetail(
  confidence: SeatLayerPickerSeatConfidence,
): string {
  const modelled = confidence.modeledTarget?.trim();
  return modelled !== undefined && modelled.length > 0 ? modelled : confidence.reality;
}

/** @deprecated Internal; goes away in 2.0. */
export function ConfidenceTeaser({
  confidence, disabled, onOpen, passportLabel, theme,
}: ConfidenceTeaserProps & Readonly<{ disabled?: boolean }>): React.ReactElement | null {
  const headline = confidence.headline?.trim() ?? '';
  if (headline.length === 0) return null;
  return <ConfirmCardBox
    detail={seatLayerPickerConfidenceDetail(confidence).trim()}
    disabled={disabled}
    nodeID="seatLayerConfidenceTeaser"
    onPress={onOpen}
    theme={{
      accentOnQuiet: seatLayerPickerInkOnQuiet(theme, theme.accent),
      fontFamily: theme.fontFamily,
      mutedOnQuiet: seatLayerPickerInkOnQuiet(theme, theme.mutedText),
      quiet: seatLayerPickerQuietGround(theme),
      text: theme.text,
    }}
    title={headline}
    trailing={onOpen === undefined ? undefined : passportLabel}
  />;
}
