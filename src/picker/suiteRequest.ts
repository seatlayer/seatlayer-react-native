import { asArray, asInteger, asObject, asString } from '../json';

/**
 * The suite the buyer has pressed, which the organizer sells on request
 * (`suite-ask-v1`).
 *
 * It is in no cart and in no selection; the map keeps it lit until
 * `dismissSuiteRequest`. The words arrive in the buyer's language, ready to
 * print.
 */
export interface SeatLayerPickerSuiteRequest {
  /** What the page calls the suite. */
  readonly id: string;
  /** "Suite 4". */
  readonly name: string;
  /** How many guests it is for; 0 where the page did not say. */
  readonly guests: number;
  /** "12 guests". */
  readonly guestsText: string;
  /** What it is, in the place of a ticket type: "Whole suite". */
  readonly kindText: string;
  /** Where its seats are, "Rows A–B, seats 1–6"; null on a plan without rows. */
  readonly placeText: string | null;
  /** What comes with it, "Private bar and parking"; null for nothing. */
  readonly includedText: string | null;
  /** In the place of a price: "Price on request". */
  readonly priceText: string;
  /** The card's button: "Ask for this suite". */
  readonly askText: string;
  /** Its category in the catalog, whose colour the card shows. */
  readonly categoryKey: string | null;
  /** The seat that was pressed: the 3D view and the view from here are its. */
  readonly seatId: string;
  /** The map's ids of all its seats. */
  readonly seatIds: readonly string[];
  /** The words of the form that asks for it. */
  readonly form: SeatLayerSuiteRequestForm;
}

/** The words of the form that asks for a suite, and the longest answers. */
export interface SeatLayerSuiteRequestForm {
  /** "Ask for Suite 4". */
  readonly title: string;
  /** Under the title: the guests, and the level on a plan with more than one. */
  readonly about: string;
  /** The names of the fields. */
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly message: string;
  /** The button that brings the card again. */
  readonly back: string;
  /** The button that sends the form. */
  readonly send: string;
  /** What stands in its place once the organizer has it. */
  readonly sent: string;
  /** The button under `sent`. */
  readonly done: string;
  /** How many characters each field takes. */
  readonly limits: Readonly<Record<SeatLayerSuiteRequestField, number>>;
}

export type SeatLayerSuiteRequestField = 'name' | 'email' | 'phone' | 'message';

/** What the buyer typed. A name and an email address are needed. */
export interface SeatLayerSuiteRequestAnswers {
  readonly name: string;
  readonly email: string;
  readonly phone?: string;
  readonly message?: string;
}

/** What became of a request that was sent. */
export interface SeatLayerSuiteRequestAnswer {
  /** Whether the organizer has it. */
  readonly sent: boolean;
  /** What is wrong with the name; null when nothing is. */
  readonly nameText: string | null;
  /** What is wrong with the email address; null when nothing is. */
  readonly emailText: string | null;
  /** Why the request as a whole was refused; null when it was not. */
  readonly messageText: string | null;
}

const words = (value: unknown): string => asString(value)?.trim() ?? '';
const line = (value: unknown): string | null => words(value) || null;

const longest: SeatLayerSuiteRequestForm['limits'] = Object.freeze({ name: 120, email: 254, phone: 40, message: 1000 });

/** `suite.form`; undefined without its title and its button. */
function decodeForm(value: unknown): SeatLayerSuiteRequestForm | undefined {
  const item = asObject(value);
  const title = words(item?.title);
  const send = words(item?.send);
  if (title === '' || send === '') return undefined;
  const said = asObject(item?.limits);
  const limit = (field: SeatLayerSuiteRequestField): number => {
    const most = asInteger(said?.[field]);
    return most !== undefined && most > 0 ? most : longest[field];
  };
  return Object.freeze({
    title,
    about: words(item?.about),
    name: words(item?.name),
    email: words(item?.email),
    phone: words(item?.phone),
    message: words(item?.message),
    back: words(item?.back),
    send,
    sent: words(item?.sent),
    done: words(item?.done),
    limits: Object.freeze({
      name: limit('name'), email: limit('email'), phone: limit('phone'), message: limit('message'),
    }),
  });
}

/** The payload of `evt suite.ask`; undefined without what a card and its form need. */
export function decodeSeatLayerPickerSuiteRequest(payload: unknown): SeatLayerPickerSuiteRequest | undefined {
  const item = asObject(asObject(payload)?.suite);
  const id = words(item?.id);
  const name = words(item?.name);
  const seatId = words(item?.seatId);
  const form = decodeForm(item?.form);
  if (id === '' || name === '' || seatId === '' || form === undefined) return undefined;
  return Object.freeze({
    id,
    name,
    guests: asInteger(item?.guests) ?? 0,
    guestsText: words(item?.guestsText),
    kindText: words(item?.kindText),
    placeText: line(item?.placeText),
    includedText: line(item?.includedText),
    priceText: words(item?.priceText),
    askText: words(item?.askText),
    categoryKey: line(item?.categoryKey),
    seatId,
    seatIds: Object.freeze(asArray(item?.seatIds).map(asString).filter((seat): seat is string => Boolean(seat))),
    form,
  });
}

/** The answer to `picker.requestSuite`. One this build cannot read is a request that was not sent. */
export function decodeSeatLayerSuiteRequestAnswer(value: unknown): SeatLayerSuiteRequestAnswer {
  const item = asObject(value);
  const fields = asObject(item?.fields);
  return Object.freeze({
    sent: item?.sent === true,
    nameText: line(fields?.name),
    emailText: line(fields?.email),
    messageText: line(item?.messageText),
  });
}
