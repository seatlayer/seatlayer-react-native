import type { SelectedSeat } from "../types";
import { parseSeatLayerPickerColor } from "./colors";
import { normalizeSeatLayerPickerRowLabel } from "./format";

type Translator = (key: string, options?: { values?: Record<string, string> }) => string;

/** Stands for a name the chart does not have. */
export const seatLayerPickerConfirmMissingValue = "—";

/** One fact of a place: its word and its value, "Row" and "D". */
export interface SeatLayerPickerConfirmIdentityCell {
  readonly key: string;
  readonly value: string;
}

/**
 * The cells a table booked as one names itself with, after the section: its
 * party size and its name, "Guests 4 · Table T2", or undefined for anything
 * else. A party table gives its range ("Guests 2–6").
 *
 * The runtime sends such a table with its name as the row and no seat number,
 * so the row and seat cells would print the name twice. The name is shown with
 * or without a section.
 */
export function seatLayerPickerTableCells(
  seat: SelectedSeat,
  translate: Translator,
): readonly SeatLayerPickerConfirmIdentityCell[] | undefined {
  const mode = clean(seat.bookingMode);
  if (seat.objectType !== "table" || !mode) return undefined;
  const { minOccupancy: min, maxOccupancy: max } = seat;
  const guests = mode === "variable" && count(min) && count(max) ? (min === max ? `${min}` : `${min}\u2013${max}`)
      : count(seat.capacity) ? `${seat.capacity}` : "";
  const name = clean(seat.rowLabel) || clean(seat.displayLabel) || clean(seat.label);
  return [
    ...(guests ? [cell(translate("guestsWord"), guests)] : []),
    cell(translate("tableWord"), name || seatLayerPickerConfirmMissingValue),
  ];
}

/** A seat in one sentence: "Stalls D · Row D · Seat 6". */
export function seatLayerPickerConfirmIdentity(
  seat: SelectedSeat,
  sectionId: string | undefined,
  translate: Translator,
): string {
  const section = clean(seat.sectionLabel);
  const row = normalizeSeatLayerPickerRowLabel(clean(seat.rowLabel), section, sectionId);
  const place = clean(seat.seatNumber) || clean(seat.displayLabel) || clean(seat.label);
  const table = seatLayerPickerTableCells(seat, translate)?.map((entry) => `${entry.key} ${entry.value}`);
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

/** "Table 5" for a table named "5", and for one whose name has the word already. */
export function seatLayerTableName(name: string, translate: Translator): string {
  return seatLayerNameWithWord(seatLayerPickerWordInSentence(translate("tableWord")), name);
}

export function seatLayerNameWithWord(word: string, name: string): string {
  return name.toLowerCase().startsWith(`${word.toLowerCase()} `) ? name : `${word} ${name}`;
}

/** What the row of a seat is called: the chart's own word, "Table" for a chair at a table, or else "Row". */
export function seatLayerRowWord(
  seat: Readonly<Pick<SelectedSeat, "displayType" | "objectType" | "rowType">>, translate: Translator,
): string {
  return seatLayerPickerWordInSentence(
    clean(seat.displayType) || clean(seat.rowType) || translate(seat.objectType === "table" ? "tableWord" : "rowWord"),
  );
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

/** How many guests `seat` is paid for: a table booked as one has its price for each of them. */
export function seatLayerPickerGuestsOf(seat: SelectedSeat): number {
  const mode = clean(seat.bookingMode);
  if (seat.objectType !== "table" || !mode) return 1;
  const known = [seat.quantity, mode === "variable" ? seat.minOccupancy : seat.capacity].find(count);
  return known ?? 1;
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
