import { compareSeatLayerSeats } from './cartRows';
import { seatLayerNameWithWord } from './confirmCardIdentity';
import { normalizeSeatLayerPickerRowLabel } from './format';

export interface SeatLayerCartSeatsLineItem {
  readonly label?: string | null;
  readonly displayLabel?: string | null;
  readonly sectionLabel?: string | null;
  readonly rowLabel?: string | null;
  readonly seatNumber?: string | null;
  /** The buyer's word for the row, where the chart has its own. */
  readonly rowWord?: string | null;
}

const trimmed = (value: string | null | undefined): string => (value ?? '').trim();

/**
 * The seats under the count, as the hosted map writes them: the section once
 * when every ticket shares it, then each seat as row-seat ("Dress Circle · C-6,
 * C-7"). Seats that share their row too say it once as well ("Dress Circle ·
 * Row C · 6, 7"). A table booked as one, a booth, a standing area or a whole
 * suite is its own name, and the same place stands once.
 */
export function seatLayerCartSeatsLine(lines: readonly SeatLayerCartSeatsLineItem[], rowWord = ''): string {
  const sections = new Set(lines.map((line) => trimmed(line.sectionLabel)));
  const one = sections.size === 1 ? trimmed(lines[0]?.sectionLabel) : '';
  const places = lines.map((line) => {
    const section = trimmed(line.sectionLabel);
    const row = trimmed(normalizeSeatLayerPickerRowLabel(line.rowLabel ?? '', line.sectionLabel ?? ''));
    const seat = trimmed(line.seatNumber);
    const place = [row, seat].filter(Boolean).join('-') || trimmed(line.displayLabel) || trimmed(line.label);
    return {
      name: `${one || !section ? '' : `${section} `}${place}`.trim(),
      row: row && seatLayerNameWithWord(trimmed(line.rowWord) || rowWord, row).trim(),
      seat,
    };
  }).filter((place) => place.name);
  const [first, ...more] = places;
  if (first !== undefined && more.length > 0 && sections.size === 1 && first.row &&
    places.every((place) => place.seat && place.row === first.row)) {
    const seats = places.map((place) => place.seat).sort(compareSeatLayerSeats).join(', ');
    return [one, first.row, seats].filter(Boolean).join(' \u00b7 ');
  }
  return `${one && first !== undefined ? `${one} · ` : ''}${[...new Set(places.map((place) => place.name))].join(', ')}`;
}
