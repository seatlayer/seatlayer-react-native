# React Native picker walkthrough

What the buyer sees, screen by screen, in the ready-made `SeatLayerPicker` on a
phone — and which part of the public API owns each surface. The wide layout is
the same picker with the room to keep more of it on screen at once; the
differences are called out where they matter.

Every number and every English word here is read from the picker's design
source in `design/`, which is locked to the shared picker specification by
content hash. A surface described below is drawn only where the loaded runtime
advertises the capability behind it: a capability the runtime does not
advertise is a feature this host does not offer, never a failure.

## 1. Opening

The picker fills its bounded parent. While the chart is loading it draws the
venue silhouette rather than a spinner, and that surface stays up until the
runtime reports the map framed inside the native chrome — with a short backstop
for a runtime that never answers — so the buyer's first sight of the map is at
its final size instead of a smaller one that re-fits in front of them. Where the
runtime can draw the venue's own blocks before its map is built, the silhouette
gives way to them; `builders.loading` puts a picture of your own there instead.

A host that knows the picker is coming can warm the runtime page from the
screen before with `<SeatLayerPickerPrewarm />`; a picker that finds nothing warm
starts cold with no other difference.

Set `eventName` to name the event in the header before the runtime reports it,
so the title does not swap a second after opening.

## 2. Header

The picker's own header stands on the picker's ground: the event name, the
close ring, and one clock. The hold countdown is drawn there for as long as a
live hold exists, whoever owns it — the collapsed cart carries no second one.
`showHoldPill` turns it off for a host drawing its own; `chrome.header` removes
the header entirely.

The wide layout has a larger mark and, under the name, a second line with the
event's date and its venue.

While the sale is closed, or a hold is running, the header states it in a pill
rather than in a message the buyer has to dismiss.

## 3. Price rail

Below the header, a band of its own at `size.topRailHeight`, on the map
chrome's surface. It leads with a pinned `All prices` chip that clears the
filter — and clears it to the whole venue, not to the section the buyer is
standing in — followed by one chip per category with its colour, its name and
its price. Where the runtime counts a category, the chip says how many are
left and strikes through when there are none; where it does not count, the chip
says nothing rather than zero. The band keeps the picker's light or dark look
and stays over the 3D scene. `chrome.priceLegend` removes it.

The wide layout has no such band. Its side panel lists the prices under the
heading `Ticket prices`, one row for each category with its colour, its name and
its price, and a row filters the map as a chip does. A chip has room for the
lowest price, `€30+`; a row has both ends, `€30–€40`. Whole suites have a chip and
a row of their own where single seats of their category sell too. A price of 0
reads `Free`, and where everything is free the categories stand there by name,
under the heading `Seat categories`. Under the prices come the levels,
the heading `Your seats`, the best-seats card and the tickets, and at the foot
always the total and the checkout button. `chrome.sectionNavigator` adds a list
of the venue's sections, which is there without it while a screen reader is on.

## 4. The map

The chart itself owns pan and pinch. Around it:

- **`Map | 3D`** on the map's top-right corner, on the line below the rail, so
  the last price chip is never clipped under it and no seat number reads
  through the gaps. With a map page that has the seats as a list too it is
  `Map | 3D | List`, and over the list only the accessibility control stays.
- **The test badge** — a sentence-case `Test mode` pill with a status dot,
  standing flat on the map's top line, with its ink chosen against its own wash
  rather than against the page. It steps down only while the 3D scene's own
  return pill is drawn.
- **One corner disc** in the bottom right, carrying both camera directions in a
  single slot: `+` at the whole venue, `−` once a section is framed. It is
  never dimmed, never moved and never withdrawn. The wide layout gets one column
  in that corner instead: the way back, `Map | 3D`, the accessibility control
  and a zoom pair.
- **The accessibility control**, and beside it a `♿ 2 of 6 ›` stepper while an
  accessibility filter is on and the runtime offers the tour.
- **The level button** where the venue has levels, in the map's lower corner. It
  says which level the map shows, and a press opens the list, `All levels` first.
  The wide layout has the levels as a strip in its side panel. On a phone
  `chrome.floorStrip` puts that strip across the top of the map instead.

The 3D view has the same buttons in the same places while no seat is the target.
There the level button says `Levels & zones` and lists both, each zone with what
it starts at. A choice flies there, and the button then says where the buyer is.

There is no section dock by default on any width: the pinch and the one corner
control are the way back out to the venue. A host that wants it sets
`chrome.showDockBar`, and gets a bar that names the section the buyer is in,
steps to its neighbours, and says how many of the seats left there match the
buyer's accessibility filter. The older `chrome.dock` is a deprecated alias for
the same switch.

Every control drawn over the map reports its own rectangle to the runtime, so a
tap on a control is not also a tap on the seat underneath it, and a rectangle
keeps guarding for 600 ms after its control has gone.

## 5. Tapping a seat

The tapped seat becomes the candidate: the runtime paints it the way the web
paints it, and the paint clears with the card.

The map then goes behind glass — a veil, cleared to a feathered hole around
that seat — and pans, never zooms, so the seat rests at a constant fraction of
the band the card leaves clear. Where the card asks about several seats, the
hole is wide enough for all of them. When the card goes the map is put back, unless
the buyer moved it in between. Install a blur module with
`setSeatLayerPickerSpotlightBlur` and the glass gains its blur; without one it
is the plain veil, which is a correct state. Reduced transparency drops the
blur and deepens the veil by itself.

The card asks one question. On a phone it stands on the foot of the screen, from
side to side, over the cart row, which waits until the buyer has answered; a
message stands over it. On a tablet it stands beside its seat, never over it, and
the map keeps its colours. From the top it has:

- the view from the seat, edge to edge: the venue's own photograph, or else the
  picture the page draws. A press on it, or on `Look around`, goes there. The
  distance to the stage and a round cross stand on it. The view has its place
  before its picture is there, and folds away where none comes. A photograph is
  fetched over the buyer's own bearer, validated against the event first, and
  cached for the session; a failure tells the buyer nothing;
- where the seat is and its category, after a dot in the category's colour, and
  under it `Row D, seat 3` with the price at the end;
- what to know about the seat, that it is on the aisle, which entrance leads to
  it, or how many sides of a booth are open;
- the ticket types, where the seat has them, each with its own price;
- your own words, where `options.seatCard.text` has some;
- `Seats together` with a minus, the number and a plus, with a page that names
  `seats-together-v1`. Each press lights the free seats beside this one on the
  map, and the card names all of them and what they cost. One ticket type counts
  for all. None of them is in the cart yet;
- `Add seat`, or `Add 3 seats`. Without a view, `Look around` stands beside it.

On the press the button sweeps, ticks and says `Added`, and the seats count on
the press rather than on the server. Nothing on the card moves before that. The
cross, a tap beside the card, a push down and the platform's back gesture all give
the seat back, and the seats beside it with it. Nothing moves under reduced
motion, and a host that turned haptics off feels none of it.

Where the card is short of room the view gets lower and then goes, so that the
seat stays in sight on the map. After that the words scroll. The buttons are
always whole.

Inside the 3D venue the same card appears, on a phone and on a tablet. At the seat
itself it has a `View from here` button in the place of the view. The venue is not
dimmed and does not move under it; the venue's own buttons step aside while it
asks. The view from the seat takes the card's place, and closing that view brings
the card back. A seat carrying confidence evidence gets a teaser there, which is a
chip where the host takes `onSeatConfidence` and a static information row
otherwise.

A seat of a **whole suite** opens one card for all of it: `Whole suite` with its
number of guests, the suite's name with the price of the whole suite, where its
seats are, what comes with it, and `Add suite`.

A **suite sold on request** has no price: its card says `Price on request`, and its
button, `Ask for this suite`, opens a form with a name, an email address, a phone
number and a message. On a phone the form is a sheet over the keyboard, on a tablet
a dialog in the middle. What is wrong with a field stands under it, and the buyer's
words stay. `Back` brings the card again. Once the request is sent the form says
that the organizer answers by email. Nothing joins the cart. The map stays bright
behind the card, and a tap on another seat closes it and opens that seat's card.

## 6. Tapping a carted seat again

The same card comes up and offers `Remove seat`, a quiet button, for the seat that
is still selected. The cross, the tap outside, the downward drag and the
platform's back gesture all keep the seat; only the button takes it, down the
same path the cart row uses. The seat keeps its
ticket, its line and its money the whole time the card is asking. A seat
already under a hold is asked about too, rather than released in silence.

## 7. The cart

Collapsed, the bar is exactly its head — one number, so nothing can clip the
surface shorter than the row inside it. It carries the ticket count, the
summary, and one button: `Continue` with the total, or `✦ Find seats` on an
empty cart, which opens the sheet on the best-seats form. The whole head is the
tap and the swipe.

Open, it is a real bottom sheet with peek, content and full detents that tracks
the finger, rubber-bands and settles on a spring. Inside it:

- one card for each ticket in two lines: the section's name, and under it the row,
  the seat, the price and the `×`, so the seat number is never cut. A held line
  has the held wash and a drawn lock;
- a swipe, or the row's `×`, to remove. The press is answered by the row in the
  same frame: it fades, its `×` goes inert, and the mark is dropped by the
  first snapshot that no longer carries the line. A failed removal restores the
  row and says so inline. Nothing else is announced — the line has gone, the
  total has moved, and re-picking the seat is the same gesture that chose it;
- the best-seats form as one track: a stepper and a ticket type, a zone row
  only where the venue has zones, and a full-width button;
- a whole suite as one card, with its price and one `×` for all of its seats.
  The bar counts it in the map's words ("1 suite · 12 guests");
- the checkout button, which says why it is waiting rather than only greying
  out — sales closed, a seat still to confirm or cancel, seats being secured,
  checkout opening, or what would fix a rejected selection;
- the `Powered by SeatLayer` credit, centred at the foot where a phone's
  rounded corner cannot clip it. Server branding is authoritative: a
  white-label entitlement hides it with no host-side switch.

On an event with a **waiting line** the button speaks for the line until it is
the buyer's turn: the time to the opening, then how many buyers are ahead, with
a fill behind the words for how far the buyer has come. A note above the cart
says when the sale opens. In the buyer's turn the header shows how long it
lasts, and the button is the usual one. The buyer can choose seats at any time.
If a turn ends unused, the button offers to join the line again.

On an event with a **ticket offer**, such as an early bird, a banner is the first
thing in the open cart: the offer's name, its price, how many tickets are left
and the time left. An "i" says how the offer works. The price before is struck
through on the price chip, the seat card names the offer on its ticket type, and
a ticket at that price has the offer's mark.

## 8. Notices and states

The picker carries its own toast layer rather than borrowing the host app's, so
a seat taken, a hold expired or lapsed, and a closed sale dismiss on the
picker's own dwell on every host, each with a fixed 44-point action. A tap past
the ticket limit says the limit there, and so do the page's own messages, such
as the start of the buyer's turn.

The designed full states are:

| State | What the buyer sees |
| --- | --- |
| Sold out | An overlay saying so, over the map. |
| Sales closed | A statement in the tray, and a pill in the header — not an error and not a toast. A press on the map is given back, and only that says it in a message. |
| Buyer session expired or unavailable, or sales paused | An access panel with its own retry, over a veiled picker. |
| Hold lapsed | A counted sentence with an action, matching what the toast said. |
| Seats already in checkout | `Your seats are already in checkout`, with `Release and change seats` — which gives the hold back so the seats go on sale again and the buyer picks afresh. The cart line keeps its `×` throughout. |
| A second hold on a picker-owned one | `Your seats are already held`, with the way on to checkout. |
| Booked | `You're all set`, with the seat list and a way back — shown after your server has booked and you call `controller.markBooked`, not when the hold was handed over. `showBookedOverlay: false` keeps it down for a host with its own confirmation screen; `onBooked` fires either way. |

Each of them but the sold-out and sales-closed statements can be your own:
`builders.accessPanel`, `builders.holdLapse`, `builders.actionError` and
`builders.bookedOverlay`, and `builders.toast` for the messages on the map. The
README lists every part.

## 9. Accessibility

The accessibility sheet is a list of switch rows with free counts. Each switch
applies as it is flipped — there is no Apply step — and the sheet stays open so
a buyer with more than one need can flip more than one row. Opening it takes
down an unanswered seat card, so one decision surface holds the screen at a
time; its drag handle and its scrim are the way out.

Where a provision has free spaces its count is a button: it turns that
provision on, applies the filter, closes the sheet and frames the first section
holding a matching space. The stepper on the map then walks the rest, where the
map is visible rather than under a sheet that covers it. Both are drawn only
where the runtime advertises `accessibility-focus-v1`.

A screen reader walks the picker in buyer order — event, prices, map, then the
tray. On iOS that order needs one native feature flag from the host app; the
README says which, and the fallback is the paint order rather than a broken
screen. Everything else — the map as one named region, the card as a dialog
with custom actions, focus returning to the map, live regions only where a
change is news, type ceilings per surface, bold text, reduced motion and
reduced transparency — is answered by the picker with no host wiring.

## 10. Checkout handoff

`onCheckout` — or `onContinue` — receives the typed handoff. Send only the
`holdId` and your normal checkout context to your trusted backend, which
inspects the hold and books it after payment. The app never books, and never
carries a secret key.

See [the security boundary](../README.md#security-boundary) and
[seat holds and secure server-side checkout](https://docs.seatlayer.io/buyer-sdk/holds-and-checkout/).
