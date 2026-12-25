import { seatLayerPickerInkOnQuiet, seatLayerPickerQuietGround } from './confirmCardTheme';
import { seatLayerPickerEnglishAccessNeeds, seatLayerPickerLocaleWords } from './locale';
import { seatLayerPickerTokens } from './tokens.g';
import type { SeatCommercialAttributes, SelectedSeat } from '../types';

/**
 * §3.8.9 — the ONE list of what a seat's own attributes say.
 *
 * Five surfaces used to answer "what is special about this seat?" with their
 * own subset and their own emoji, and they disagreed: the tap card showed one
 * limited-view line in which restricted BEAT obstructed, so a seat behind both
 * a rail and a pillar reported only the rail; the cart showed markers; premium
 * reached two surfaces out of five.
 *
 * So the answer is a MODEL and the surfaces only draw it.
 * {@link seatLayerPickerSeatNotes} decides which rows a seat earns and in what
 * order; the confirm card draws what the buyer has to know in quiet boxes and
 * where the seat is in plain lines, and the cart card says the same rows in
 * words on one line (§3.10). It mirrors `core/seatNotes.ts`
 * in the runtime, and `seatLayerSeatNoteRows` in the reference port, row for
 * row — including the two rules worth naming:
 *
 *  - **Restricted and obstructed are separate rows**, never collapsed.
 *  - **A wheelchair accommodation with a provision yields the PROVISION row
 *    only:** "empty wheelchair space" already says everything "wheelchair
 *    space" would, and more precisely.
 */

/**
 * How a note row reads: its meaning is here, its colour is the surface's.
 * `place` says where the seat is: at an aisle, in which kind of booth, by which
 * way in.
 */
export type SeatLayerPickerSeatNoteTone = 'access' | 'warn' | 'premium' | 'note' | 'place';

/** One row of a seat's notes. */
export interface SeatLayerPickerSeatNote {
  /** Stable identity for the row, for keying and for tests. */
  readonly key: string;
  /** Which drawing in `seatLayerPickerSeatGlyphs` this row wears. */
  readonly iconKey: string;
  /** The row's title, already in the buyer's language. */
  readonly title: string;
  /** The tone the surface paints it in. */
  readonly tone: SeatLayerPickerSeatNoteTone;
  /** The organizer's free text, attached to the row it belongs to. */
  readonly note?: string;
}

/** The little of the string resolver a row model needs. */
export interface SeatLayerPickerSeatNoteStrings {
  translate(key: string, options?: never): string;
}

/** The same, for a sentence that counts seats. */
interface SeatLayerPickerCountedStrings {
  translate(key: string, options?: Readonly<{ count: number }>): string;
}

export interface SeatLayerPickerSeatNoteInput {
  readonly strings: SeatLayerPickerSeatNoteStrings;
  readonly accessibility?: readonly string[];
  readonly wheelchairSpaceType?: string;
  readonly commercial?: SeatCommercialAttributes;
  /** Whether the seat is at an aisle. */
  readonly aisle?: boolean;
  /** The kind of booth: `inline`, `corner`, `peninsula` or `island`. */
  readonly boothType?: string;
  /** The name of the way in. */
  readonly entrance?: string;
}

/** What each kind of booth is called. A kind that is not here is not named. */
const boothKeys: Readonly<Record<string, string>> = Object.freeze({
  inline: 'boothTypes.inline',
  corner: 'boothTypes.corner',
  peninsula: 'boothTypes.peninsula',
  island: 'boothTypes.island',
});

const wheelchairKey = 'wheelchair';
const accessNeedsPrefix = 'accessNeeds.';

/** The twelve keys this build has a name and a drawing for. */
const knownAccessNeeds: ReadonlySet<string> = new Set(
  Object.keys(seatLayerPickerEnglishAccessNeeds),
);

/**
 * The name for one accessibility key, or `undefined` where this build's
 * taxonomy has none.
 *
 * A key with no name is DROPPED rather than printed raw: `sensory-friendly`
 * spelled out in a band is a defect a buyer can read. Host overrides and the
 * thirty-seven generated locales both reach it through `translate`; the
 * English dictionary is the fallback because the token strings carry the
 * accessibility SHEET's shorter wording rather than these names.
 */
export function seatLayerPickerSeatNoteAccessLabel(
  key: string,
  strings: SeatLayerPickerSeatNoteStrings,
): string | undefined {
  return knownAccessNeeds.has(key) ? dictionaryWord(`${accessNeedsPrefix}${key}`, strings) : undefined;
}

/** The words the language dictionaries have under `dictionaryKey`, else the English ones. */
function dictionaryWord(dictionaryKey: string, strings: SeatLayerPickerSeatNoteStrings): string | undefined {
  const translated = strings.translate(dictionaryKey);
  if (typeof translated === 'string' && translated !== dictionaryKey && translated.length > 0) {
    return translated;
  }
  const english = seatLayerPickerLocaleWords('en')[dictionaryKey];
  return typeof english === 'string' && english.length > 0 ? english : undefined;
}

/**
 * Every row a seat's attributes earn, in reading order.
 *
 * The order is fixed and is not discovery order: what kind of booth it is, then
 * what the seat PROVIDES (accommodations, then the physical wheelchair fact) and
 * that it is at an aisle, then what a buyer should know before paying
 * (restricted, obstructed, premium), then the organizer's own words, and the way
 * in last. Two seats with the same attributes always produce the same list.
 */
export function seatLayerPickerSeatNoteRows(
  input: SeatLayerPickerSeatNoteInput,
): readonly SeatLayerPickerSeatNote[] {
  const rows: SeatLayerPickerSeatNote[] = [];
  const provision = input.wheelchairSpaceType;
  const strings = input.strings;
  const boothType = input.boothType;
  const booth = boothType !== undefined && Object.prototype.hasOwnProperty.call(boothKeys, boothType)
    ? dictionaryWord(boothKeys[boothType]!, strings) : undefined;
  if (booth !== undefined) rows.push({ key: `booth:${boothType}`, iconKey: 'booth', title: booth, tone: 'place' });
  for (const type of input.accessibility ?? []) {
    if (type === wheelchairKey && provision !== undefined) continue;
    const label = seatLayerPickerSeatNoteAccessLabel(type, strings);
    if (label === undefined) continue;
    rows.push({ key: `access:${type}`, iconKey: type, title: label, tone: 'access' });
  }
  if (provision === 'no-seat') {
    rows.push({
      key: 'wheelchair:no-seat', iconKey: wheelchairKey,
      title: strings.translate('emptyWheelchairSpace'), tone: 'access',
    });
  } else if (provision === 'seat-present') {
    rows.push({
      key: 'wheelchair:seat-present', iconKey: wheelchairKey,
      title: strings.translate('accessiblePhysicalSeat'), tone: 'access',
    });
  }
  if (input.aisle === true) {
    rows.push({ key: 'place:aisle', iconKey: 'aisle', title: strings.translate('aisleSeat'), tone: 'place' });
  }
  if (input.commercial?.restrictedView === true) {
    rows.push({
      key: 'mark:restrictedView', iconKey: 'restrictedView',
      title: strings.translate('restrictedView'), tone: 'warn',
    });
  }
  if (input.commercial?.obstructedView === true) {
    rows.push({
      key: 'mark:obstructedView', iconKey: 'obstructedView',
      title: strings.translate('obstructedView'), tone: 'warn',
    });
  }
  if (input.commercial?.premium === true) {
    rows.push({
      key: 'mark:premium', iconKey: 'premium',
      title: strings.translate('premiumSeat'), tone: 'premium',
    });
  }
  addOrganizerNote(rows, input.commercial?.note?.trim() ?? '', strings);
  const door = input.entrance?.trim() ?? '';
  if (door.length > 0) {
    rows.push({ key: 'place:entrance', iconKey: 'entrance', title: strings.translate('entrance'), tone: 'place', note: door });
  }
  return Object.freeze(rows.map(freezeRow));
}

function addOrganizerNote(rows: SeatLayerPickerSeatNote[], note: string, strings: SeatLayerPickerSeatNoteStrings): void {
  if (note.length === 0) return;
  // The sentence belongs to the FIRST selling mark on the seat: an organizer
  // writing "pillar at the aisle end" is explaining the restriction, not
  // adding a second unrelated fact. With no mark to explain, it is its own row.
  const owner = rows.findIndex((row) => row.tone === 'warn' || row.tone === 'premium');
  if (owner >= 0) {
    rows[owner] = { ...(rows[owner] as SeatLayerPickerSeatNote), note };
    return;
  }
  rows.push({
    key: 'note', iconKey: 'note',
    title: strings.translate('organizerNote'), tone: 'note', note,
  });
}

/**
 * The rows a selected seat earns, read from the runtime's own fields.
 *
 * This is the function the confirm card and the cart card both call; a surface
 * that decides for itself which attributes matter is how the five drifted.
 */
export function seatLayerPickerSeatNotes(
  seat: Readonly<Pick<SelectedSeat,
    'accessibility' | 'wheelchairSpaceType' | 'commercial' | 'aisle' | 'boothType' | 'entrance'>>,
  strings: SeatLayerPickerSeatNoteStrings,
  options: Readonly<{ showEntrance?: boolean }> = {},
): readonly SeatLayerPickerSeatNote[] {
  return seatLayerPickerSeatNoteRows({
    strings,
    accessibility: seat.accessibility,
    wheelchairSpaceType: seat.wheelchairSpaceType,
    commercial: seat.commercial,
    aisle: seat.aisle,
    boothType: seat.boothType,
    entrance: options.showEntrance === false ? undefined : seat.entrance,
  });
}

/**
 * What the card of a seat that its holder sells on says first, with `count`
 * seats on that card. None for any other seat.
 */
export function seatLayerPickerResaleNotes(
  seat: Readonly<Pick<SelectedSeat, 'resale'>>, count: number, strings: SeatLayerPickerCountedStrings,
): readonly SeatLayerPickerSeatNote[] {
  if (seat.resale === undefined) return [];
  return [freezeRow({
    key: 'resale', iconKey: 'resale', title: strings.translate('resale'), tone: 'access',
    note: count > 1 ? strings.translate('soldTogether', { count }) : strings.translate('resaleHolder'),
  })];
}

/** The same in the cart, where a seat that is sold on its own says no more than what it is. */
export function seatLayerPickerCartNotes(
  seat: Readonly<SelectedSeat>, strings: SeatLayerPickerCountedStrings,
): readonly SeatLayerPickerSeatNote[] {
  const together = seat.resale?.seatIds.length ?? 0;
  const resale = seatLayerPickerResaleNotes(seat, together, strings)
    .map(({ note, ...row }) => freezeRow(together > 1 ? { ...row, note } : row));
  return [...resale, ...seatLayerPickerSeatNotes(seat, strings)];
}

/** What one tone paints on the seat card. */
export interface SeatLayerPickerSeatNoteToneColors {
  /** The ground of the note's box. A `place` note has none and stands on the card itself. */
  readonly ground: string;
  /** The title's ink. */
  readonly ink: string;
  /** The ink of the words under it, measured against `ground` rather than the surface. */
  readonly bodyInk: string;
  /** The drawing's ink: only a warning and a premium seat have one of their own. */
  readonly iconInk: string;
}

/** The colours a note row needs, whichever surface draws it. */
export interface SeatLayerPickerSeatNotePalette {
  readonly surface: string;
  readonly text: string;
  readonly mutedText: string;
  readonly divider: string;
  readonly warning: string;
  readonly warnText: string;
  readonly premium: string;
  readonly premiumText: string;
}

/**
 * The colours of a theme that the notes are painted in, with the mode's own
 * tokens for the note roles a host theme leaves out.
 */
export function seatLayerPickerSeatNotePalette(
  colors: Readonly<{
    surface: string; text: string; mutedText?: string; divider: string;
    warning?: string; warnText?: string; premium?: string; premiumText?: string;
  }>,
  themeMode: 'light' | 'dark' | (string & {}) | undefined,
): SeatLayerPickerSeatNotePalette {
  // A host theme that never resolved a mode still has to paint: light is what
  // `resolveSeatLayerPickerTheme` falls back to, so the palette does too.
  const tone = themeMode === 'dark'
    ? seatLayerPickerTokens.color.dark
    : seatLayerPickerTokens.color.light;
  // All four note roles are THEME roles, so a host that brands the picker
  // brands its seat notes with it. Reading them off the tokens regardless left
  // a branded picker with two amber schemes in one card.
  return Object.freeze({
    surface: colors.surface,
    text: colors.text,
    mutedText: colors.mutedText ?? colors.text,
    divider: colors.divider,
    warning: colors.warning ?? tone.warning,
    warnText: colors.warnText ?? tone.warnText,
    premium: colors.premium ?? tone.premium,
    premiumText: colors.premiumText ?? tone.premiumText,
  });
}

/**
 * The colours `tone` paints on `palette`.
 *
 * Pure and exported so a test can measure the contrast of every pair against
 * the ground it ACTUALLY paints on, in both themes, rather than against the
 * surface the ground is mixed from.
 */
export function seatLayerPickerSeatNoteToneColors(
  palette: SeatLayerPickerSeatNotePalette,
  tone: SeatLayerPickerSeatNoteTone,
): SeatLayerPickerSeatNoteToneColors {
  const bodyInk = seatLayerPickerInkOnQuiet(palette, palette.mutedText);
  return Object.freeze({
    ground: seatLayerPickerQuietGround(palette),
    ink: palette.text,
    bodyInk,
    iconInk: tone === 'warn' ? palette.warnText
      : tone === 'premium' ? palette.premiumText : tone === 'place' ? palette.mutedText : bodyInk,
  });
}

/** Retained for source compatibility; nothing reads it: no line stands between two notes. */
export function seatLayerPickerSeatNoteHairline(divider: string): string {
  return divider;
}

function freezeRow(row: SeatLayerPickerSeatNote): SeatLayerPickerSeatNote {
  return Object.freeze(row);
}

/**
 * The whole row as it is read out.
 *
 * The cart card says a seat's notes in words rather than in bands, and a
 * screen reader must hear the organizer's sentence attached to the mark it
 * explains rather than as an orphan after it.
 */
export function seatLayerPickerSeatNoteSpoken(note: SeatLayerPickerSeatNote): string {
  return note.note === undefined ? note.title : `${note.title}: ${note.note}`;
}
