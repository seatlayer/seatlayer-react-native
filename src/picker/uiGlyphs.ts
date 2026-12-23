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
  unfold: Object.freeze({ paths: Object.freeze(['M6.2 7.2L10 3.4l3.8 3.8M6.2 12.8l3.8 3.8 3.8-3.8']) }),
}) satisfies Readonly<Record<string, SeatLayerPickerSeatGlyph>>;

export type SeatLayerPickerUiGlyphName = keyof typeof seatLayerPickerUiGlyphs;
