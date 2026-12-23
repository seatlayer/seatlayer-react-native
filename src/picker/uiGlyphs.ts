import type { SeatLayerPickerSeatGlyph } from './seatIconGlyphs';

/** Stroke weight of the glyphs below, in the 20-unit box of the seat icons. */
export const seatLayerPickerUiGlyphStrokeWidth = 1.7;

/** The marks on the picker's own buttons, as path data in the seat icons' box. */
export const seatLayerPickerUiGlyphs = Object.freeze({
  check: Object.freeze({ paths: Object.freeze(['M4.2 10.6l3.9 3.9 7.8-8.6']) }),
  close: Object.freeze({ paths: Object.freeze(['M5.2 5.2l9.6 9.6M14.8 5.2l-9.6 9.6']) }),
  bin: Object.freeze({
    paths: Object.freeze([
      'M3.8 5.6h12.4M7.8 5.6V3.6h4.4v2',
      'M5.4 5.6l.7 11h7.8l.7-11M8.5 8.8v4.6M11.5 8.8v4.6',
    ]),
  }),
  eye: Object.freeze({
    circles: Object.freeze([Object.freeze([10, 10, 2.5])]),
    paths: Object.freeze(['M1.9 10C3.6 6.6 6.6 4.7 10 4.7s6.4 1.9 8.1 5.3c-1.7 3.4-4.7 5.3-8.1 5.3S3.6 13.4 1.9 10Z']),
  }),
  cube: Object.freeze({
    paths: Object.freeze(['M10 2.4l6.6 3.8v7.6L10 17.6l-6.6-3.8V6.2ZM3.4 6.2L10 10l6.6-3.8M10 10v7.6']),
  }),
  layers: Object.freeze({
    paths: Object.freeze(['M10 2.9l7.2 4.6-7.2 4.6-7.2-4.6ZM2.8 12l7.2 4.6 7.2-4.6']),
  }),
  // The four corners of a frame: the venue, whole.
  frame: Object.freeze({
    paths: Object.freeze([
      'M7.4 3.3H4.5C3.8 3.3 3.3 3.8 3.3 4.5V7.4M12.6 3.3H15.5C16.2 3.3 16.7 3.8 16.7 4.5V7.4',
      'M7.4 16.7H4.5C3.8 16.7 3.3 16.2 3.3 15.5V12.6M12.6 16.7H15.5C16.2 16.7 16.7 16.2 16.7 15.5V12.6',
    ]),
  }),
  // The seated figure that leans over its wheel, on the accessibility button.
  accessForward: Object.freeze({
    fills: Object.freeze([
      'M14.6 1.9C15.6 1.9 16.4 2.7 16.4 3.7C16.4 4.7 15.6 5.5 14.6 5.5C13.6 5.5 12.8 4.7 12.8 3.7C12.8 2.7 13.6 1.9 14.6 1.9Z',
      'M10.4 5.9H13.1C14 6.2 14.3 7 13.9 7.9L12 11.8H8.3L10.6 7.2Z',
    ]),
    paths: Object.freeze([
      'M5.9 7.6C6.6 6.7 7.5 6.6 8.5 6.6H12.6',
      'M9.2 11.6H14.6C15.2 11.6 15.6 12 15.6 12.6V16.8',
      'M6.7 10.5A3.7 3.7 0 1 0 10.9 15.4',
    ]),
  }),
  unfold: Object.freeze({ paths: Object.freeze(['M6.2 7.2L10 3.4l3.8 3.8M6.2 12.8l3.8 3.8 3.8-3.8']) }),
}) satisfies Readonly<Record<string, SeatLayerPickerSeatGlyph>>;

export type SeatLayerPickerUiGlyphName = keyof typeof seatLayerPickerUiGlyphs;
