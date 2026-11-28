import type { SelectedSeat } from "../types";
import { parseSeatLayerPickerColor } from "./colors";
import { normalizeSeatLayerPickerRowLabel } from "./format";
import { seatLayerPickerTokens } from "./tokens.g";

type Translator = (key: string, options?: { values?: Record<string, string> }) => string;

/** The em dash a present cell prints when the chart named nothing (§3.8.3). */
export const seatLayerPickerConfirmMissingValue = "—";

/** How much of the decision row the quiet answer takes; the web's `flex:0 0 34%`. */
export const seatLayerPickerConfirmCancelShare = 0.34;

/** The gap between the two answers, and between the 3D square and Cancel. */
export const seatLayerPickerConfirmAnswerGap = 8;

/** What Cancel adds to its word: 8 either side and its 1-point border. */
export const seatLayerPickerConfirmCancelChrome = 18;

/** What the primary answer adds to its word: 8 either side, the 12-point mark and 6 before the word. */
export const seatLayerPickerConfirmPrimaryChrome = 34;

/** How far the primary answer's word may shrink before the answers stack. */
export const seatLayerPickerConfirmPrimaryMinimumScale = 0.7;

/** How the seat card lays out its two answers: stacked, or side by side with Cancel `cancelWidth` wide. */
export interface SeatLayerPickerConfirmAnswerLayout {
  readonly stacked: boolean;
  readonly cancelWidth: number;
}

/**
 * The answers in a row `available` wide. Cancel takes its 34%, or the width
 * its own word needs where that is more, so it never prints as "Can…". The
 * primary answer takes the rest, and its word may shrink to 70%. Where even
 * that does not fit, the answers stack: the primary answer on top, then Cancel
 * with the 3D square in front of it. Word widths are at the size the card
 * draws them.
 */
export function seatLayerPickerConfirmAnswerLayout(input: Readonly<{
  available: number;
  reservedFor3d: number;
  cancelLabel: number;
  primaryLabel: number;
}>): SeatLayerPickerConfirmAnswerLayout {
  const cancelWidth = Math.max(
    input.available * seatLayerPickerConfirmCancelShare,
    Math.ceil(input.cancelLabel) + seatLayerPickerConfirmCancelChrome,
  );
  const room = input.available - input.reservedFor3d - seatLayerPickerConfirmAnswerGap - cancelWidth;
  const primary = Math.ceil(input.primaryLabel) * seatLayerPickerConfirmPrimaryMinimumScale + seatLayerPickerConfirmPrimaryChrome;
  return { stacked: room < primary, cancelWidth };
}

/** The near-black a solid category band prints on where white cannot (§3.8.3). */
export const seatLayerPickerConfirmBandDarkInk = "#0B0F19";

/** One labelled cell of the identity grid: an eyebrow over one value. */
export interface SeatLayerPickerConfirmIdentityCell {
  readonly key: string;
  readonly value: string;
  /** Only a long section drops to the small wrapping type (§3.8.3). */
  readonly long: boolean;
}

/**
 * The identity grid's cells, in reading order.
 *
 * Section only where the chart named one — the grid is then two equal cells —
 * row only where there is a row, and the place cell always, so the buyer
 * always reads the same three (or two) places. A table booked as one has no
 * row or seat: its guests and its name take those two cells. `inCart` is for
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
      ? [cell(translate("sectionWord"), section, section.length > seatLayerPickerTokens.size.confirmSectionShortMax)]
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
    ...cells.map((entry) => section && entry.value === section ? entry.value : `${entry.key} ${entry.value}`),
    ...extras.map((value) => clean(value)).filter(Boolean),
  ];
  return translate("seatIdentity", { values: { parts: parts.join(" \u00b7 ") } });
}

/**
 * The ink a full-bleed category band prints its two words in.
 *
 * White wherever white clears the 3:1 floor those bold 11-18 pt sizes are read
 * at, and the near-black otherwise, so a pale category keeps its name. The two
 * candidates are fixed: the band never manufactures a colour of its own.
 */
export function seatLayerPickerConfirmBandInk(band: string): string {
  return seatLayerPickerContrastRatio("#FFFFFF", band) >= 3
    ? "#FFFFFF"
    : seatLayerPickerConfirmBandDarkInk;
}

/**
 * The accent blended toward the text ink until it clears 4.5:1 on BOTH the
 * surface and the teaser's own ground — the web's `--sl-accent-text`.
 */
export function seatLayerPickerReadableAccent(
  accent: string,
  surface: string,
  ground: string,
  text: string,
): string {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = step === 0 ? accent : mix(accent, text, step / 20);
    if (candidate === undefined) return accent;
    if (
      seatLayerPickerContrastRatio(candidate, surface) >= 4.5 &&
      seatLayerPickerContrastRatio(candidate, ground) >= 4.5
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

function cell(key: string, value: string, long = false): SeatLayerPickerConfirmIdentityCell {
  return Object.freeze({ key, value, long });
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
