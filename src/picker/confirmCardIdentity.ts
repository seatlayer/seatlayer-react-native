import type { SelectedSeat } from "../types";
import { parseSeatLayerPickerColor } from "./colors";
import { normalizeSeatLayerPickerRowLabel } from "./format";

type Translator = (key: string, options?: { values?: Record<string, string> }) => string;

/** The em dash a present fact prints when the chart named nothing (§3.8.3). */
export const seatLayerPickerConfirmMissingValue = "—";

/** The gap between two buttons in the card's answer row. */
export const seatLayerPickerConfirmAnswerGap = 8;

/** What the primary answer adds to its word: 12 either side, the 16-point mark and 7 before the word. */
export const seatLayerPickerConfirmPrimaryChrome = 47;

/** How far the primary answer's word may shrink before the answers stack. */
export const seatLayerPickerConfirmPrimaryMinimumScale = 0.7;

/** How the seat card lays out its answers: stacked or in one row, and whether the middle one keeps its words. */
export interface SeatLayerPickerConfirmAnswerLayout {
  readonly stacked: boolean;
  readonly words: boolean;
}

/**
 * The answers in a row `available` wide. `squares` square buttons `side` wide
 * come first; the primary answer takes what the others leave. The middle
 * answer ("See it in 3D", `action` wide with its words) keeps them while the
 * primary answer still draws at full size beside it; then it is its mark
 * alone, and the primary answer's word may shrink to 70%. Where even that does
 * not fit, the answers stack: the primary answer on top, the others under it.
 * Widths are at the size the card draws them.
 */
export function seatLayerPickerConfirmAnswerLayout(input: Readonly<{
  available: number;
  side: number;
  squares: number;
  action: number | undefined;
  primaryLabel: number;
}>): SeatLayerPickerConfirmAnswerLayout {
  const gap = seatLayerPickerConfirmAnswerGap;
  const word = Math.ceil(input.primaryLabel);
  const room = input.available - input.squares * (input.side + gap);
  const least = word * seatLayerPickerConfirmPrimaryMinimumScale + seatLayerPickerConfirmPrimaryChrome;
  if (input.action === undefined) return { stacked: room < least, words: false };
  if (room - input.action - gap >= word + seatLayerPickerConfirmPrimaryChrome) return { stacked: false, words: true };
  if (room - input.side - gap >= least) return { stacked: false, words: false };
  return { stacked: true, words: room >= input.action };
}

/** One fact of a place: its word and its value, "Row" and "D". */
export interface SeatLayerPickerConfirmIdentityCell {
  readonly key: string;
  readonly value: string;
}

/**
 * The facts that name a place, in reading order.
 *
 * Section only where the chart named one, row only where there is a row, and
 * the place itself always. A table booked as one has no
 * row or seat: its guests and its name take their place. `inCart` is for
 * a line already in the cart (the remove card), whose party is the buyer's.
 */
export function seatLayerPickerConfirmIdentityCells(
  seat: SelectedSeat,
  sectionId: string | undefined,
  translate: Translator,
  inCart = false,
): readonly SeatLayerPickerConfirmIdentityCell[] {
  const section = clean(seat.sectionLabel);
  const row = normalizeSeatLayerPickerRowLabel(clean(seat.rowLabel), section, sectionId);
  const place = clean(seat.seatNumber) || clean(seat.displayLabel) || clean(seat.label);
  return Object.freeze([
    ...(section
      ? [cell(translate("sectionWord"), section)]
      : []),
    ...(tableCells(seat, translate, inCart) ?? [
      ...(row ? [cell(rowWord(seat, translate), row)] : []),
      cell(placeWord(seat, translate), place || seatLayerPickerConfirmMissingValue),
    ]),
  ]);
}

/**
 * The cells a table booked as one names itself with, after the section: its
 * party size and its name, "Guests 4 · Table T2", or undefined for anything
 * else. A party table gives its range ("Guests 2–6"); in the cart, the party
 * it carries ("Guests 3"). Before the buyer chooses, the runtime sends the
 * least as the count, so only a line in the cart names one.
 *
 * The runtime sends such a table with its name as the row and no seat number,
 * so the row and seat cells would print the name twice. The name is shown with
 * or without a section.
 */
function tableCells(
  seat: SelectedSeat,
  translate: Translator,
  inCart = false,
): readonly SeatLayerPickerConfirmIdentityCell[] | undefined {
  const mode = clean(seat.bookingMode);
  if (seat.objectType !== "table" || !mode) return undefined;
  const { minOccupancy: min, maxOccupancy: max, quantity: party } = seat;
  const chosen = inCart && count(party) && (!count(min) || party >= min) && (!count(max) || party <= max);
  const guests = mode === "variable" && chosen ? `${party}`
    : mode === "variable" && count(min) && count(max) ? (min === max ? `${min}` : `${min}\u2013${max}`)
      : count(seat.capacity) ? `${seat.capacity}` : "";
  const name = clean(seat.rowLabel) || clean(seat.displayLabel) || clean(seat.label);
  return [
    ...(guests ? [cell(translate("guestsWord"), guests)] : []),
    cell(translate("tableWord"), name || seatLayerPickerConfirmMissingValue),
  ];
}

/**
 * The card's identity as ONE sentence, which is also the dialog's own name
 * (§3.8.6) — never six unlabelled cells read out in turn.
 */
export function seatLayerPickerConfirmIdentity(
  seat: SelectedSeat,
  sectionId: string | undefined,
  translate: Translator,
): string {
  const section = clean(seat.sectionLabel);
  const row = normalizeSeatLayerPickerRowLabel(clean(seat.rowLabel), section, sectionId);
  const place = clean(seat.seatNumber) || clean(seat.displayLabel) || clean(seat.label);
  const table = tableCells(seat, translate)?.map((entry) => `${entry.key} ${entry.value}`);
  const parts = [
    section,
    ...(table ?? [
      row ? translate("rowIdentity", { values: { row } }) : "",
      place ? translate("seatNumberIdentity", { values: { seat: place } }) : "",
    ]),
  ].filter(Boolean).join(" \u00b7 ");
  return translate("seatIdentity", { values: { parts } });
}

/** Joins the facts of one place: "Stalls D \u00b7 Row D \u00b7 Seat 6". */
export const seatLayerPickerFactSeparator = " \u00b7 ";

/** A place in the two halves it is read in: the section, and where in it. */
export interface SeatLayerPickerConfirmPlace {
  readonly section: string;
  readonly place: string;
}

/** Where a seat is, in words: "Stalls D" and "Row D \u00b7 Seat 6". */
export function seatLayerPickerConfirmPlace(
  seat: SelectedSeat,
  sectionId: string | undefined,
  translate: Translator,
  inCart = false,
): SeatLayerPickerConfirmPlace {
  const section = clean(seat.sectionLabel);
  const cells = seatLayerPickerConfirmIdentityCells(seat, sectionId, translate, inCart);
  return Object.freeze({
    section,
    place: (section ? cells.slice(1) : cells)
      .map((entry) => `${seatLayerPickerWordInSentence(entry.key)} ${entry.value}`)
      .join(seatLayerPickerFactSeparator),
  });
}

/** The id of the section a seat names, for a row label that repeats it. */
export function seatLayerPickerSeatSectionId(
  scope: { snapshot?: { sections: readonly { id: string; label: string; displayLabel?: string }[] } },
  seat: { sectionLabel?: string },
): string | undefined {
  const label = seat.sectionLabel?.trim();
  if (!label) return undefined;
  const normalized = label.toLocaleLowerCase();
  return scope.snapshot?.sections.find((section) =>
    section.label.toLocaleLowerCase() === normalized ||
    section.displayLabel?.toLocaleLowerCase() === normalized)?.id;
}

/**
 * Some languages write the word for a place in capitals, for a heading. In a
 * sentence it takes its normal case.
 */
export function seatLayerPickerWordInSentence(word: string): string {
  return word === "PLACE" ? "Place" : word;
}

/**
 * The card's identity as ONE sentence, which is also the dialog's own name
 * (§3.8.6) — never six unlabelled cells read out in turn. The section reads
 * as itself; the row and the place are named by the chart's own words, and
 * the category and the price close the sentence.
 */
export function seatLayerPickerConfirmCardSentence(
  seat: SelectedSeat,
  sectionId: string | undefined,
  translate: Translator,
  extras: readonly (string | undefined)[] = [],
  inCart = false,
): string {
  const section = clean(seat.sectionLabel);
  const cells = seatLayerPickerConfirmIdentityCells(seat, sectionId, translate, inCart);
  const parts = [
    ...cells.map((entry) => section && entry.value === section ? entry.value : `${seatLayerPickerWordInSentence(entry.key)} ${entry.value}`),
    ...extras.map((value) => clean(value)).filter(Boolean),
  ];
  return translate("seatIdentity", { values: { parts: parts.join(" \u00b7 ") } });
}

/** The contrast a mark needs that is seen and not read: an edge, a rail, a glyph. */
export const seatLayerPickerMarkContrast = 3;

/**
 * The accent blended toward the text ink until it clears `floor` on BOTH the
 * surface and the ground it is drawn on: 4.5:1 for words.
 */
export function seatLayerPickerReadableAccent(
  accent: string,
  surface: string,
  ground: string,
  text: string,
  floor = 4.5,
): string {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = step === 0 ? accent : mix(accent, text, step / 20);
    if (candidate === undefined) return accent;
    if (
      seatLayerPickerContrastRatio(candidate, surface) >= floor &&
      seatLayerPickerContrastRatio(candidate, ground) >= floor
    ) return candidate;
  }
  return text;
}

/** The WCAG contrast ratio between two opaque colours, 1 to 21. */
export function seatLayerPickerContrastRatio(a: string, b: string): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  if (first === undefined || second === undefined) return 1;
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

function cell(key: string, value: string): SeatLayerPickerConfirmIdentityCell {
  return Object.freeze({ key, value });
}

/** What the chart calls a row, where it called it anything. */
function rowWord(seat: SelectedSeat, translate: Translator): string {
  return clean(seat.displayType) || clean(seat.rowType) || translate("rowWord");
}

function placeWord(seat: SelectedSeat, translate: Translator): string {
  return seat.objectType === "booth" ? translate("placeWord") : translate("seatWord");
}

function mix(from: string, to: string, amount: number): string | undefined {
  const a = parseSeatLayerPickerColor(from);
  const b = parseSeatLayerPickerColor(to);
  if (!a || !b) return undefined;
  const channel = (left: number, right: number) => Math.round(left * (1 - amount) + right * amount);
  return `rgb(${channel(a.red, b.red)}, ${channel(a.green, b.green)}, ${channel(a.blue, b.blue)})`;
}

function relativeLuminance(color: string): number | undefined {
  const parsed = parseSeatLayerPickerColor(color);
  if (!parsed) return undefined;
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(parsed.red) + 0.7152 * channel(parsed.green) + 0.0722 * channel(parsed.blue);
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
