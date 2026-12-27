# Changelog

## 1.0.0

The picker looks and works as in 0.11, and from here on an update of 1.x builds without
a change in your app: [what 1.x promises](README.md#what-1x-promises). Few apps have a
line to change: [moving from 0.x to 1.0](README.md#moving-from-0x-to-10).

**The map: 1.7.19 to 1.8.0**

**Changed**

- **The picker's commands have the names of the other SDKs:** `removeObject`,
  `setGeneralAdmissionQuantity`, `setLimitedViewHidden`, `set3DNavigationMode`,
  `setMapInteractionEnabled`, `rejectCheckoutHandoff` and `supportsSeatFraming`. The old
  names work until 2.0.

**Removed**

- `SeatLayerPickerAttribution` and its three styles, `chrome.showExtendHoldPrompt` and
  `seatLayerBundledWebVersion`, which did nothing, and `chrome.dock`, the old name of
  `chrome.showDockBar`.
- Helpers that measure, animate and word the ready-made parts are not public any more.

**Fixed**

- **The checkout button keeps its colour while the map steps back.** It turned pale for
  the length of one Back press.
- **`onChartLoad` is called.** The page reports the load it drew just before it says it
  is ready, and the report was thrown away.
- **The view from a seat in 3D looks at the part above the card.** What the buyer wants
  to see stood behind it.
- **A press on a section shows no seat's name first.** The name of the seat under the
  finger stood there for a moment.
- **A turned tablet keeps the seat of an open card in sight.**
- **The whole venue stays in the 3D picture** when the buyer presses a stand, a price or a
  ticket.
- **A Season or a run on a phone:** the number of tickets in the cart is never cut, and a
  long date fits on its button.

## 0.11.0

**The map: 1.7.16 to 1.7.19**

**Added**

- **`<SeatLayerPickerPrewarm />` prepares the picker on the screen before it.** It
  starts the web engine and loads the map's files where the picker finds them.
  `SeatLayerRuntimePrewarm` stays, and warms only the connection.
- **Choose from a list.** With a map page that names `seat-list-v1` the Map | 3D
  control has a third part, List: the sections, the rows of the one that is open, and
  a button for every free seat. It is for a buyer who knows the row already, and for
  one who gets on better with a list than with a map. The seat card, the filters and
  the cart are the ones of the map, and Back goes from the rows to the sections and on
  to the map. Your own controls: `setBuyerView('list')`, `supportsSeatList`,
  `snapshot.map.listSectionId` and `snapshot.map.view3DReturnsTo`.
- **`options.initialBuyerView: 'list'` opens the picker in the list,** with a map page
  that names `first-view-list-v1`. An older page opens on the map.
- **`options.enableList: false` takes the list out,** for a picker with only the map and
  3D. In a layout of your own, `enableList={false}` on `SeatLayerMapControls` and
  `SeatLayerPickerViewModeControl`.
- **3D opens at once from the map.** The venue is drawn behind the map while the buyer
  looks at it, and again when they come back to the app.
- **A Season or a run opens with the seat card of any event:** the view from the seat, the
  price for the dates chosen, the ticket types and seats together. The dates open in the
  card, and a press on one leaves it out.
- **A very large hall opens sooner in a Season or a run.**
- **`options.open3DFromSeats: 500` opens a large hall in 3D,** where the chart's author
  left "Opens in" on Automatic, with a map page that names `first-view-by-size-v1`. A
  smaller hall opens in the map, as every such chart did.
- **`options.leaveSlow3D: true` leaves 3D where the device draws it too slowly,** with
  a map page that names `leave-slow-3d-v1`. A picker that opened in 3D goes back to the
  map and a message says why. A buyer who pressed 3D, or chose a seat in it, stays.
- **`unselectableAsUnavailable: true` in the configuration shows the seats left out of
  `selectableObjects` as unavailable,** on the map, in 3D and in the list, with a map page
  that names `unselectable-unavailable-v1`. They looked free, and a press on one did
  nothing.

**Improved**

- **The cart takes much less room.** The seats of one row share a card: "215 · Row 28"
  and "4 × €80" once, and each seat as its number with a × of its own. Seats with
  different prices stand beside theirs, and seats with a note or a view to open are
  listed one under the other. A ticket alone in its row is one line instead of two. The
  line under the total says a shared row once as well: "215 · Row 28 · 5, 6, 10".
- **Standing tickets have the seat card.** It says what the place is and costs, and how
  many tickets are left, and the button carries the number and the total: "Add 2 tickets ·
  €50". An area that is sold to one party asks for its guests.
- **A table that is sold as one has the whole seat card,** with the view from it. "Guests"
  asks how many come, "2 to 6 at this table", the price is the one of them all, and the
  button says "Add table for 4". A table sold whole says that nobody else sits there.
- **The guests of a table can be changed in the cart.** "Table V6 · 4 guests · Change"
  opens the card again, with "Keep 4 guests", "Change to 5 guests" and "Remove table"; a
  second press on the table does the same. In a cart of your own, `changesGuests` of
  `SeatLayerCartList` puts "Change" there where `SeatLayerConfirmCard` stands too.
- **The map goes with the card of a table,** with a map page that names `table-card-v1`.
  As many chairs are marked as guests come, a table at the edge of the screen comes into
  sight as a whole, and on a wide screen the card leaves its chairs free. For a card of
  your own: `setSelectionFocus(table.id, { count: guests })`, and `screenSize` of the table.
- **`SeatLayerConfirmCard` asks about a table of any size.** A layout of your own needs
  no `SeatLayerPickerTablePrompt` beside it, and where that is up, the card leaves the
  table to it. Where your layout asks for the guests in a way of its own, set
  `asksForGuests={false}` on the card. The ready-made picker uses the prompt where you
  replace the seat card or give a `tablePrompt`.
- **Standing tickets that are the same are one line in the cart,** "Dance Floor, 3 tickets",
  and one × takes them off. With a map page that names `cart-lines-remove-v1` that is one
  command. In your own cart: `controller.removeCartLines(labels)`.
- **The map comes sooner,** with a map page that names `page-prepare-v1`. It asks for the
  event while it loads, not after it.
- **A ticket added after the seats were held looks like one.** Its outline is dashed, and
  the button says "Secure 2 more & checkout". Where your app has the hold, only the seats
  on it have the lock, and the new ones can be taken out of the cart again. It needs a map
  page that names `cart-line-held-v1`. In your own cart: `held` on a cart line.

**Fixed**

- **On a tablet a press on a seat could end the app.** The card beside the seat read its
  size after React had taken the event back. In every version since 0.8.0.
- **Under the total a table is "Table 7".** It said "7", which reads like a row or a
  seat. The cart named it right already.
- **On a tablet a small hall can be zoomed out again.** `−` stayed off after `+` until a
  card was opened and closed.
- **A seat nobody has is "available" in English, never "free".** "Free" is the word for
  a price of 0. It stood beside the kinds of seat in the accessibility list, and in the
  words after a hold has ended.
- **The cart's cards stay when the phone turns dark.** On an iPhone the newest one could
  leave an empty place in the cart.
- **The arrow of a closed cart points up again.** After a seat card it could stay turned
  over, as if the cart were open.
- **The header and its × stand from the start,** also while the map loads and where it
  could not be loaded.
- **The outline of a venue that stands while the map loads is one:** three rows round a
  stage, breathing slowly. It was three circles that met at the foot.
- **On a tablet the ticket flies to the cart as well,** and on a phone it lands on the
  number of tickets, not in the middle of the screen.
- **The list ends over the keyboard.** The last rows were under it while a buyer searched.
- A screen reader says how many seats of a kind are left: "Wheelchair, 6 available".
- **The picker says why tickets can not be bought.** An event that has not opened
  yet reads "Sales haven't opened yet", one whose online sales are over "Online
  sales have closed" with the box office where it sells on, and a past one "This
  event has ended" with its date. All three read as an event that had ended. It
  needs a map page that sends `event.salesState`; an older page keeps the words
  it had. New: `salesState` and `venueSelling` on `SeatLayerPickerEventDetails`.
- The ready-made picker says it when sales close while it is open. It said so
  only in the header and the cart.
- "Find seats together" is not drawn while sales are closed.
- The padlock beside those words is drawn in their own colour. It was an emoji.
- Long words about closed sales leave the event's name its half of the header.
- **A cart card says the seat's number in a section of the same name.** Seat 6 in section
  6 stood there with its row only.
- **An answer stands from the press on "Add" on.** Android's Back gave the seat back while
  the page was still answering, and a card for standing tickets could go before its answer.
- **A seat chosen after your app's checkout is added with the ticket type the buyer picked,**
  with a map page that names `cart-line-held-v1`. The choice was lost.
- **While sales are closed the ready-made picker gives every press on the map back,** and a
  message says why. The seat card came up, and the seat went into a cart that cannot be
  paid. So it is with a seat your app selects then. The cart so far and a hold stay.
- **A press on a standing area where no ticket can be had says why:** sold out, or the order
  is full. Nothing happened.
- **A chair at a table that is sold seat by seat says "Table 5",** not "Row 5", in the cart
  and on its card.
- **A ticket that leaves the cart closes its place.** The cards under it jumped up, and a
  swiped card came back for a moment before it was gone. The red under a swiped card has
  a bin.
- **A number that changes in the cart leaves no empty place.** The old words were gone
  before the new ones came. Now one fades into the other.
- **A seat given back through its card is told to your app as removed.** A second press
  on a chosen seat and then "Remove seat" called `onSeatSelected` again. It calls
  `onSeatRemoved` now, as the ✕ in the cart does, once for each seat that goes. On your
  own card, `onAction` names those seats in `removed`.
- **On a tablet the last line of a seat card is as clear as the others.** Where the card
  had just room enough, its foot faded as if more followed.
- **The card of a table that is sold whole says what all of its guests cost.** It gave
  the price of one guest, and the cart then the whole amount. The price of one stands
  over it.
- **The venue keeps its size when the cart opens.** The map ends where the cart starts,
  and was also told that the cart covers it: it stood too high, and with the cart open
  it was drawn at half its size.
- **A message on a phone's map stands over the level button.** It covered the
  button's words.
- **The test badge never runs into the Map | 3D control.** On a very narrow phone with
  large text it goes under the control.
- **No wheelchair on the map of a venue without accessible seats.** The button
  opens only how the map is drawn there, and has two sliders for a mark now.
- **The form for a suite reaches the edges of the screen on Android.** A line of
  the page showed beside it and under it.
- **Dark colours: the page steps back behind the accessibility list and the form
  for a suite.** It got lighter.
- **In 3D the pressed seat stays in view over its card,** with a map page that
  names `seat-over-card-3d-v1`. A seat low in the view was covered by its own card.
  For a card of your own there is `seatOverCard3D()` with `supportsSeatOverCard3D`.
  It is so again when the buyer comes back from the view of a seat.
- **Android's Back leaves 3D before it closes the picker.** It goes back as the button
  in 3D does. It closes the view from a seat first, with a map page that has
  `picker.closeSeatView`; `closeSeatView()` does so for a button of your own.
- **"Back to venue" takes one press while a seat card is up,** and the card stays.
  The first press closed the card and gave the seat back.
- **A lost connection is told in 3D too.** The message stood over the flat map only.
- **The light on the pressed seat has a soft edge without rings,** from React Native
  0.82 on. It is one layer over the map now, where it was twelve.
- **The cart's number never stays half grown.** It could when two seats were added
  right after each other.
- **A picker that opens in 3D shows no flat map first.** The venue is built beside the map,
  and its picture stays until 3D stands.
- **A Season lists only the ticket types it sells.** The others stood there without a use.
- **A hold whose answer never came is asked for again,** and the buyer keeps the seats they
  had when other seats are taken instead.
- **"Look around" and "Add table for 2" stand beside each other wherever both fit.** On a
  tablet they stood under one another, and the higher card covered chairs of its own table.
- **A press right after a card has closed counts.** The map took none for half a second,
  so a buyer who closed one seat and pressed the next had to press again.
- **A curved block carries its name in its middle.**
- **The thin lines over a ticket's notes and between the filters are as light as every
  other line.** They were drawn almost black.

## 0.10.0

**Map 1.7.16** (was 1.7.14)

**Added**

- **A new seat card.** It opens with the view from the seat, edge to edge, and
  then says "Row D, seat 3" with its section and its price. A photograph of the
  venue comes first; without one the page draws the view, in 3D with a page that
  names `seat-still-3d-v1` and on the map too with one that names
  `seat-still-map-v1`. Before, a buyer saw a small picture at best, and had to fly
  to a seat in 3D and back to know what it sees. On a phone the card stands on the
  foot of the screen. It closes by its cross, by a press beside it or by a push
  down. A seat without a view has the same card without the picture.
- **Seats together.** With a page that names `seats-together-v1` the card has a
  count: a buyer who wants three seats presses plus twice, sees the free seats
  beside theirs light up on the map, and adds all three with one press. The card
  says which seats they are and what they cost, and one ticket type counts for all
  of them. The light on the map covers all the seats asked about. Nothing is in the
  cart until the press on "Add".
- **Seats that their holders sell on.** With map 1.7.15 a resale seat has two
  arrows on the map, and the card and the cart say "Resale". Seats that one holder
  sells together are one question on the card, with their names, their price and
  "Add 2 seats", and one press in the cart takes them all out.
  `SelectedSeat.resale` names the seats that go together, and `whole` on
  `snapshot.together` says that there is no other number of them.
- **Where the seat is:** the card says that a seat is on the aisle, which entrance
  leads to it, and how many sides of a booth are open, where the page knows it.
- **`options.seatCard`** says what the card shows (the view, the price, the
  category, seats together, the entrance) and adds one or two lines of your own
  about a seat.
- **For your own card:** `controller.seatStill(seatId, width?)` answers the view from
  a seat as a JPEG in a `data:` URI, with `supportsSeatStill` for 3D and
  `supportsSeatStillOnMap` for the map. `setSelectionFocus(seatId, { count: 3 })`
  asks for seats beside each other, and `snapshot.together`
  (`SeatLayerSeatsTogether`) names them.

**Improved**

- **3D opens sooner.** With a page that names `prepare-3d-v1` the venue is built
  while the buyer looks at the map, and a press on 3D only draws it.
  `options.prepare3D: false` waits for the press.
- **An open seat card stands still.** The light that crossed "Add seat" and the
  breath after it are gone, so a card that waits for an answer costs no drawing.
  "Remove seat" is a quiet button and no longer red.
- **Words on the card's buttons are never cut or made smaller,** in any language
  and at any text size. Two buttons that do not fit beside each other stand over
  each other.

**Fixed**

- **The ticket types on the seat card cost what the cart says.** While an offer ran,
  the card listed each type at its price before the offer, and the cart had the
  price to pay. With map 1.7.16 both say the price to pay, and so does a standing
  area.
- **Colour-blind-safe colours in 3D.** The venue in 3D takes the ticket colours of
  the map when the setting is on.
- **The whole venue is as large as the map lets it be.** The picker kept a band at
  the foot of the map free for the buttons in its corner, 75 points high, so a
  tall hall was drawn smaller. A venue that fits above the buttons now stands
  there, and a taller one has the whole map, as on the web. A layout of your own
  can say what its buttons cover: `controller.setViewportInsets` takes a `corner`.
- **`chrome.zoom: false` takes the "+" off the phone's map too.** It only did on
  the wide layout.
- **The map waits for the ticket.** After "Add seat" a ticket flies to the cart, and
  the map moves back once it is there. It moved on the press, and only the first
  ticket was waited for.
- **A message on a phone's map** stands just over the buttons at its foot, and over
  the card while one is open. It stood as high as a card without one.
- **The light on the pressed seat has a soft edge.** Thin light rings stood in it.
- **"Back to venue" and the test badge** stand apart on a phone in 3D. They touched.

## 0.9.0

**The map: 1.7.9 to 1.7.14**

- **3D says as much as the map.** A zone has its name and what it starts at, a
  row with room its letter, and every free chair its number up close. Areas,
  stages, gates and signs are named, and free accessible places are marked
  from the first view on.
- **3D moves with less work.** While the hall moves, only the chairs in the
  picture are drawn, and of a far chair only the sides that face the eye. On a
  slow phone the light is filtered in a cheaper way.
- **3D stands on the ground its map has.** A light map has a light hall and a
  dark one a dark hall, also when the theme changes while 3D is open. Before, 3D
  did not follow the colours of the app.
- **A taken seat in 3D** is folded and dark grey, and a free one stands open in
  the full colour of its ticket. A seat somebody else takes while the buyer
  looks gets the ring it has on the map.
- **A press in 3D** takes a booth anywhere on it, and a whole suite on its room.
  A press while the camera flies to a seat is not lost.
- **On the map** a tap beside a block opens it, and a phone turned on its side
  and back shows the part it showed before.
- **"Find best seats"** offers only the zones the event sells from, and a
  balcony right over the stalls too. It looks for the needs the buyer chose
  under accessibility, and gives wheelchair spaces and companion seats to others
  last.
- **The page's advice reaches the buyer** as a short message: that the seats
  found include a wheelchair space nobody asked for, that some seats are no
  longer theirs, or that a companion ticket needs the place beside it. Before,
  the picker showed none of them.
- **Sports fields and race tracks** are drawn on the map and in 3D, with the
  names of their stands.
- **Sofas for two** are drawn as such, and the chairs at a rectangular table
  face the table.
- **The price of a buyer's private channel** shows before the hold too, not only
  after it.
- **A hold whose answer breaks off on the way** counts as a lost connection, not
  as a refusal, so a buyer no longer meets their own seats as taken. A seat
  given back without an answer is remembered.

**Added**

- **Ticket offers,** with a page that names `ticket-offer-v1`. While an early
  bird or another offer runs, a banner says its name, its price, how many tickets
  are left and the time left. It stands over the prices beside the map, and at
  the top of the phone's open cart. A price on offer has the offer's mark, and
  the price before it is struck through beside it: in the price chips and in the
  price list. A ticket type on offer says so on the seat card, and a ticket in
  the cart has the mark. All words come from the page, in its language. Before,
  only the new price was shown.
- **For your own layout with an offer:** `SeatLayerPickerOfferBanner`,
  `snapshot.offer` (`SeatLayerTicketOffer`), `seatLayerPriceOfferOf()`,
  `SeatLayerPickerCategory.onOffer` and `CategoryTier.onOffer`
  (`SeatLayerPriceOffer`), and `SeatLayerTicketLine.offer`.
- **The picker opens in 3D where the chart says so,** with a page that names
  `first-view-v1`. A chart whose author chose "Opens in 3D" always opened on the
  map in an app. `options.initialBuyerView` takes `'chart'` (the default),
  `'map'` or `'venue3d'`.
- **Levels and zones inside 3D,** with a page that names `venue-3d-places-v1`.
  The level button stands over the 3D view too, says "Levels & zones" and lists
  both, each zone with what it starts at. A choice flies there. The accessibility
  button and the zoom buttons keep their places from the map, in place of the
  row at the foot of the 3D view, and the accessibility and price filters work in
  3D. Before, a buyer had to go back to the map for any of them.
- **For your own layout in 3D:** `snapshot.map.view3DPlaces`
  (`SeatLayerPickerVenuePlaces`), and `showSceneControls` on
  `SeatLayerVenue3DChrome` to leave out its own zoom buttons where the map's
  stand over the 3D view.
- **Choosing seats with VoiceOver and TalkBack,** with a page that names
  `screen-reader-map-v1`. Every section, standing area and free seat of the map is
  a button inside it, and every row a heading: "Row A, Seat 12, Standard, €45,
  Wheelchair space". A press opens the section or the seat card, and afterwards
  the reader is back on the seat. Before, the map was one node that named the
  venue, and a buyer who does not see it could only take the best seats.
  `controller.supportsScreenReader` says whether the page has them, and
  `controller.setScreenReaderEnabled(enabled)` tells it of a screen reader that you
  follow yourself; `SeatLayerPickerChart` does it for you.
- **A price of 0 reads "Free",** in the prices, on the seat card, in the ticket
  types and in the cart. Where everything is free the prices name the categories
  only, under "Seat categories". An app with its own price formatter still writes
  0 itself. The words are the strings `free` and `seatCategories`.
- **Three more parts of the picker can be your own, and every builder works.** New:
  `builders.accessPanel` (why the map is closed to this buyer, also while sales
  are paused), `builders.bookedOverlay` (the thank-you after a completed sale)
  and `builders.toast` (the short messages on the map, to wrap or remove). One
  builder did nothing: `builders.accessibilityFilters` that returned `null` left
  the accessibility button on the map. It is gone now. The README lists every
  builder, and which layout has its part.
- `controller.dismissBookedOverlay()` puts the thank-you away, for a
  `bookedOverlay` of your own.
- **Asking for a suite without a price,** with a page that names `suite-ask-v1`.
  An organizer can sell a suite on request. A press on one opens a card with its
  guests, where it is, what comes with it and "Price on request", and a form for a
  name, an email address, a phone number and a message. The organizer answers by
  email. Before, such a press did nothing. `options.suiteRequests: false` switches
  it off.
- **For your own layout with such a suite:** `options.suiteRequests: true`, the
  component `SeatLayerSuiteRequestCard`, the hook `useSeatLayerSuiteRequest()`, and
  `controller.getSuiteRequest()` (`SeatLayerPickerSuiteRequest`),
  `subscribeSuiteRequest()`, `sendSuiteRequest()` and `dismissSuiteRequest()`.
  `builders.suiteRequest` replaces the card in the ready-made layout.
- **Prices as the web picker lists them,** with a page that names
  `category-prices-v1`. A category's price now covers the seats that have a price
  of their own, private channels and whole suites, and follows what is still on
  sale. The list beside the map prints both ends, "€30–€40"; a chip keeps "€30+".
  Whole suites have a line of their own where single seats of their category sell
  too, and read "On request" while buyers ask the organizer. For your own layout:
  `SeatLayerPickerCategory.wholeSuites` (`SeatLayerCategorySuites`) and
  `hasPrice`.
- **The venue's own blocks while the map loads,** with a page that names
  `venue-sketch-v1`. The loading picture was the same for every venue. Now it
  gives way to this venue's blocks, in the place the map will take, a second or
  more before a large map is there. A loading picture of your own
  (`builders.loading`) stays as it is. For your own layout:
  `<SeatLayerPickerChart showVenueWhileLoading />`, the hook
  `useSeatLayerVenueShown()`, and `controller.getVenueShown()` and
  `subscribeVenueShown()`.

**Fixed**

- **The picker keeps its prices when the buyer comes back to the app.** The answer
  of the page at that moment could empty the prices, the sections and the cart
  until the map next changed. The same went for `controller.refreshAvailability()`.
- **"Back to map" on the thank-you** did nothing in a picker without `onClose`. It
  shows the map now.
- `options.showHoldPill: false` and `chrome.accessibility: false` did nothing in the
  ready-made picker. They now remove the hold's clock and the accessibility button.
- Two quick presses on a "Try again" of your own loaded the map twice. They load it
  once now.
- VoiceOver could not find the loading picture. It now reads that the map is
  loading.
- A long price in large text goes under its name in the price list beside the map.
  It pushed the name off the row.
- **The level button opens its list every time.** After a level was chosen, or the
  list was closed with a press beside it, the button opened nothing until the
  picker was opened again.
- **`onChartLoad` has its times.** `tapToReadyMs`, `hostMs` and `ready` were
  null on every load, because the page reports a load just before it is ready.
  A successful load is now handed over once the picker is ready. A failed one
  still comes at once.
- `bootMs`, `documentMs` and `handshakeMs` were missing when the page measured a
  fraction, for example 804.9. They are rounded.

## 0.8.0

**The map: 1.2.0 to 1.7.9**

- **The 3D view looks closer to the real place.** Open-air venues have a lower
  sun and shade, tall stands have a roof you see from below, grass is mown in
  bands, and courts, ice and tracks have their own surface. A chart with a brand
  colour, a logo or a name shows them on the boards. The colourblind-safe
  colours reach the stands in 3D too.
- **A venue whose levels lie around one another opens on all of them.** It
  opened on its lowest level. Levels drawn one above the other still open on the
  lowest.
- **An area that is not for sale** reads "SOLD OUT" on the map, and a free
  standing place reads "Free".
- **A busy hold tries again by itself,** for up to 30 seconds. The seats stay in
  the cart.
- **Exact totals.** 19.99 + 12.50 is 32.49, never 32.489999999999995.
- **A Season opens on its packages:** one card for each, with its dates and its
  lowest price. One press opens its seats.
- **A run shows its dates above the map,** each with "Available", "Selling fast"
  or "Sold out". With a date open, one tap on a free seat puts it in the cart
  for that date.
- **Runs and Seasons follow other buyers live.** A seat someone else takes turns
  grey in about half a second, not up to 5 seconds, on up to 8 dates. Their hold
  clocks count on SeatLayer's time, so a phone with a wrong clock shows the
  right time left.
- A Season or a run with one date no longer speaks of every date: the lines that
  say the same seats are held for every date, or count the dates, are hidden.

**A calmer look**

- **One compact seat card:** "Stalls D · Row D · Seat 6" after a dot in the
  category's colour, the price at the end, the category small under it, and one
  row with a cross, `See it in 3D` and `Add seat`. The three labelled cells and
  the band in the category's colour are gone. The cross is still called Cancel
  for a screen reader. A long section name wraps, and the row and the seat stay
  together on a line of their own. Each ticket type says its own price, so the
  first line leaves the price to them. The Remove card shows a bin on its
  button.
- **The way out and the answers stay in reach on a tall seat card.** Only the
  notes and the ticket types scroll. The list fades at its foot while more
  follows, and the first line then says the price of the chosen type.
- **A tablet's seat card stands beside its seat** and never covers it, also where
  large text makes it tall. It stood in the middle of the map. The map keeps its
  colours behind it. The Remove card stands beside its seat too; it stood at the
  foot of the map.
- **The `Map | 3D` switch rests under the dark veil** with the rest of the map
  while a phone's seat card is up. It could not be pressed there before either,
  but it looked as if it could.
- **Cart lines that say the whole place.** The first line is the section's name
  after the category's dot, and it wraps where it is long. Under it stand
  "Row D · Seat 6", the price and the `×`, so the seat number is never cut. A
  table, a whole suite and a standing area take the same two lines. A ticket
  type the buyer chose ends the line. A screen reader hears the same words.
- **The open cart list on a phone held sideways** leaves the map its top line, so
  the `Map | 3D` switch stays in reach, and the list scrolls in the room left.
- **For a cart of your own:** `SeatLayerCartCard` takes `facts`, a list of
  `SeatLayerCartCardFact` with a `word` and a `value`, for its second line.
  `position` works as before.
- **Lighter buttons on the map.** The round buttons and the `Map | 3D` switch
  are white, or raised dark on a dark map, with a soft shadow and no dark
  outline. The buttons are 40 across (they were 36), and a button with nothing
  to do is faded as a whole. Where the device asks for more contrast, the
  outline is there in the text colour. The button for the whole venue shows the
  corners of a frame.
- **One small level button on a phone.** A venue with levels has a button in the
  map's lower corner with the name of the level, for example "All levels", and a
  press opens the list. Android's Back button and a tap beside the list close
  it. The wide strip across the top of the map is gone, so the venue has that
  room. `chrome: { floorStrip: true }` puts the strip back. A tablet keeps the
  strip in its side panel, and your own `floorStrip` builder is drawn as before.
  The button takes the styles `floorStripContainer`, `floorChip` and
  `floorChipText`. `SeatLayerPickerFloorSelector` in a layout of your own is
  this button too.
- **The picker keeps your light or dark look in 3D.** The header, the prices, the
  cart with its button, the tablet's side panel, the `Map | 3D` switch and the
  device's status bar turned dark in the 3D venue. They now stay as they are over
  the map, and the prices stay in view. Only the scene's own controls are dark
  glass.
- **The status bar stands on the header's colour,** also where your theme or
  `headerContainer` sets it.
- **Your brand colour stays in sight.** Where a pale or a very dark brand colour
  is hard to see, the edge of the chosen ticket type and the mark on a map button
  that is on are drawn nearer to the text colour. The word on the Remove card's
  button is white or dark, whichever is easy to read on the theme's error colour.
- **Nothing is cut at a large text size.** The name of a level, the seat in the
  3D view's caption and the best-seats button take another line. The two buttons
  of the question about standing tickets and tables stand one over the other
  where a word does not fit. The words on the 3D view's buttons grow up to 1.3
  times, so every button stays on the screen.
- **A screen reader reads the seat, then its price, then its category,** and says
  a ticket type once.
- **Places without a number are no longer called "free entry"** in 17 languages,
  where the words said that the tickets cost nothing. In Italian they read "Posti
  non numerati".
- **Hungarian speaks to the buyer formally,** in the picker as on the map.
- **In Arabic, Hebrew and Persian** the seat card names the section first, then
  the row and the seat, also where the section's name is in Latin letters. The
  line ran the other way.
- **"All levels"** names the view of all levels at once, in every language of the
  picker. It read "All floors".

**Events with a waiting line**

These need a map that offers the waiting line (`waiting-line-v1`). With an older
map, and on an event without a line, the picker is as before.

- **The checkout button speaks for the line:** it counts down to the opening,
  then says how many buyers are ahead, with a fill behind the words for how far
  the buyer has come. When a turn has ended unused, the button offers to join
  the line again. The buyer can choose seats while waiting.
- **A note above the cart** says when tickets go on sale and that the page opens
  by itself.
- **The header shows the buyer's turn** and how long it lasts, in the place of
  the hold's clock until seats are held.
- **A hold asked for before the buyer's turn no longer says that seats were
  taken.** The picker says the line's own message, and the cart stays.
- **For a layout of your own:** `useSeatLayerWaitingLine()`,
  `SeatLayerPickerLineNote`, `snapshot.line`, and on the controller
  `getLine()`, `subscribeLine()`, `joinLine()`, `supportsJoinLine` and
  `subscribeNotice()`. `SeatLayerCartSheet` and `SeatLayerPickerHeader` show the
  line without a change.

**Whole suites**

These need a map that offers whole suites (`whole-suites-v1`).

- **A section sold as one suite is one thing in the picker:** one seat card with
  the number of guests, the price of the whole suite and `Add suite`; one card
  in the cart with one `×`; one ticket in the ticket limit; and one name on the
  booked screen. The bar counts it in the map's words ("1 suite · 12 guests").
- **For a cart of your own:** `snapshot.suites`, `snapshot.cartCountText`, and
  `suiteId` and `suite` on the cart lines. A seat in the selection has `suite`
  too. The checkout handoff keeps one line per seat, each with its `suite`.

**Clearer words when something is refused**

- **The map's own sentence comes first.** Where the map sends a sentence for the
  buyer with a refusal (a ticket limit, an event for guests or members, a pause
  for maintenance), the picker says it as it is. Your app reads it as
  `error.details?.buyerMessage`.
- **A tap past the ticket limit says the limit** in a toast. Before, nothing
  happened and nothing was said.
- **Messages of the map**, such as the start of the buyer's turn or an event
  that is busy, show as a toast.

**The chosen ticket type reaches your app**

- **`onSeatSelected` gets the seat in the type the buyer chose,** with that
  type's price. After another type was chosen on the seat card it got the first
  type and its price. The same goes for the `seat` in `onAction` of
  `SeatLayerConfirmCard` and `SeatLayerPickerSeatConfirmation`.

**Choosing a seat inside the 3D venue**

- **A seat tapped in the 3D venue opens its seat card there,** on phones and on
  tablets. Before, the seat was taken but nothing asked about it, and the buyer
  had to go back to the map to add it. The card is a little smaller there and
  has `View from here`. The view from the seat takes the card's place, and
  closing that view brings the card back.
- **Whole suites, the Remove card, and the questions for standing tickets and
  tables** come up inside the 3D venue too.
- **The venue's own buttons step aside** while a card asks. In a layout of your
  own, pass `cardAsking` to `SeatLayerVenue3DChrome`.
- **`onSeatConfidence` is called now.** The callback was offered, but no card
  had the button for it. `SeatLayerConfirmCard` takes `onSeatConfidence` as
  well.

**Leaving a seat card**

- **A tap beside the seat card gives the seat back,** on the map and in the 3D
  venue. Beside the Remove card, the tap keeps the seat in the cart.
- **A swipe down closes a phone's seat card** as its Cancel does. The card follows
  the finger and goes back to its place after a short pull.
- **Android's Back button closes the Remove card** and keeps the seat. Before, it
  zoomed the map out behind the card.
- **Tablets have the Remove card.** Before, a second tap on a seat in the cart
  blocked the map without a card to answer.

**The tablet's side panel**

- **The prices are a list:** the heading "Ticket prices", then one row for each
  ticket type with its colour, its name and its price. A press on a row shows
  only those seats, as a chip does on a phone, and a second press shows all of
  them again. The chips stood in the panel before. Your own `legend` builder is
  drawn as before, `chrome: { priceLegend: false }` leaves the list out, and
  `legendContainer`, `legendChipContainer` and `legendChipText` style it.
- **The heading "Your seats"** stands over the best-seats card, and over the
  tickets once there are any.
- **The panel's foot is always there,** as wide as the rest of the panel: the
  number of tickets and their total, or "No seats selected", and the checkout
  button under it. With an empty cart the button is off and says "Find best
  seats" or "Select seats". The tickets scroll above it. Before, the button stood
  edge to edge right under the last ticket, and there was no total.
  `peekSummaryText` styles the number of tickets here too.
- **The list of sections is an option now:** `chrome: { sectionNavigator: true }`
  draws it, and your own `sectionNavigator` builder is drawn as before. Without
  either it is there only while a screen reader is on, where it is the way to
  reach a section.
- **While the page loads** the panel shows its shape in grey bars.
- **The header says the date and the venue** under the event's name.
- **The map's buttons stand at the foot of the map:** the way back, `Map | 3D`,
  the accessibility filter, and the zoom.
- **Above a text size of 1.3** the prices and the tickets scroll as one list
  over the panel's foot.
- **A screen reader reads the map and its buttons first,** then the whole panel.
- **The `Map | 3D` switch keeps its own width** next to a longer button.

**The Season and run pickers' `onError` hears the page**

- **`onError` on `SeatLayerSeasonPicker`, `SeatLayerRunPicker` and their
  modals gets what the page reports:** the same `SeatLayerError` the
  controller's `error` event gets, as `SeatLayerPicker`'s `onError` does. A
  Season opened on a hold this buyer session cannot read now tells `onError`
  `season_operation_not_found` without a controller of your own.

## 0.7.0

**The map: 1.0.9 to 1.2.0**

- A Season opened with an `initialOperationId` that this buyer session may
  not read (another session's hold, for example after your token server made
  a new session, or an unknown id) opens with nothing held, and the
  controller's `error` event gets a `SeatLayerError` with code
  `season_operation_not_found` (pass your own `SeatLayerSeasonController` as
  `controller` and listen with `controller.on('error', …)`), so your app can
  forget the kept id. With 1.0.9 the page failed to load and the Season showed
  its failure card. The other session's hold is not released: it runs out on
  its own clock.
- A second tap on a whole or party table in the cart opens the Remove card,
  as it does for a seat: the card names the table and its guests ("Guests 2 |
  Table T3"). Cancel keeps the table and its guest count; Remove takes the
  whole table out. With 1.0.9 the table left the cart with no question.
- The map reports where the seat a card asks about is after each of its own
  moves (`picker.focusPoint`), so the clear circle behind the card stays on
  the seat. See the next section.

**The clear circle behind the seat card stays on its seat**

- When the map moved on its own while a seat card was up (to keep the seat
  above the card, after a resize, or at the end of a glide), the clear circle
  in the dimmed map could stay where the seat had been, or land rows away from
  it. With a map that reports where the seat is after each move
  (`seat-focus-point-v1`, `picker.focusPoint`), the circle follows the seat.
  With an older map, the circle is placed as before.

**The seat card's answers fit at any text size**

- At a large text size the seat card cut Cancel short in several languages
  ("Abbrec…"): it always took 34% of the row. Cancel now takes its 34%, or the
  width its own word needs where that is more. The primary answer takes the
  rest, and its word may shrink to 70%. Where even that does not fit, the
  answers stack: the primary answer on top at the row's full width, then
  Cancel with the 3D square in front of it. No new words.

**A hold at checkout survives a new language or setting**

- A change to the picker's start inputs while the buyer is at checkout, such
  as a new language or option, brings a new page. That page now takes up the
  hold the old one handed to checkout, as a page the system ended already did.
  The hold was left on the server and forgotten by the picker: the cart came
  back empty, and "Release and change seats" had nothing to release.

**A theme set before the map is ready**

- `controller.setThemeMode` called before the map is ready is kept, and the
  latest one is sent once the map is ready, as on Flutter. It was dropped
  without a word, so the map opened in the other colours.

**A table booked as one says how many guests and which table**

- The seat card and the 3D view's caption name a whole table or a party table
  as Section | Guests 4 | Table T2 (a party table: Guests 2–6), where they read
  Row T2 | Seat T2. The table's name is shown with or without a section. The
  two words, Guests and Table, are the map's own, in every language it has.
- The guests prompt for a table just tapped says "Select table". It said
  "Update table", which is now kept for a table the buyer already holds.

**The modal's header clear of the Android status bar**

- `SeatLayerPickerModal` and the Season and run modals, opened without
  `safeAreaInsets`, drew their header under the status bar on Android when the
  app draws edge to edge. React Native's own `SafeAreaView`, which they used,
  works on iOS only. On Android they now pad the top by the status bar's
  height, only when the modal reaches under it.
- `react-native-safe-area-context` is a new optional peer. An app that has it
  calls `installSeatLayerSafeAreaContext({ SafeAreaProvider, useSafeAreaInsets })`
  once, and the modal measures every edge with its own provider, on both
  platforms. Insets passed as `safeAreaInsets` still win.

**A party table in the cart names its party**

- A party table in the cart, asked about again on the seat card, reads
  Guests 3, the number of guests the buyer chose. It read the table's range,
  Guests 2–6. Everywhere else, before the buyer chooses and in the 3D
  caption, a party table keeps its range.

**A seat card with many notes leaves its seat in view**

- The seat card stops where the map would no longer show its seat: under the
  map's top controls it leaves a strip of 88 points free, where the map puts
  the seat. Past that the notes and the price choices scroll inside the card;
  the seat's name, its price band and the two answers stay put, and at least
  one note always shows. At a large text size a seat with many notes drew a
  card that covered the seat it asked about, and on a small or sideways phone
  ran off the top of the map, cutting off the seat's name.
- `SeatLayerConfirmCard` takes `maxHeight`, the room a custom layout gives
  it; without it the card stops at 72% of the window.

## 0.6.1

**The map: 1.0.8 to 1.0.9**

- On a phone held upright the level buttons show short codes, 2, 1, G and
  All, so they take less room. Screen readers keep the full names, and a phone
  held sideways keeps the long labels.
- A Season hold reopened for the buyer who placed it lists its seats in the
  cart, where it said "No seats selected".

## 0.6.0

**Season tickets** (with a map page that names `season-surface-v1` and
`season-app-shell-v1`)

- `SeatLayerSeasonPicker` and `SeatLayerSeasonPickerModal` open a Season:
  packages, map and cart under the event picker's header, with the Season's
  name, the club's mark and the hold clock. `onContinue` gives your server the
  hold to book; then call `controller.markBooked({ operationId })`. On ✕ or
  system Back the page asks the buyer first, and `onClose` receives the answer
  (`closed`, `released`, `kept` with the hold's operation id, or `booked`).
- With no page up and seats held, `onClose` receives `kept` and the hold's
  operation id.
- When the system ends the page (low memory), a new one opens on the same hold
  once the app is in front. A third time within a minute the failure view
  opens, with Try again. A Season that cannot open gets the event picker's
  failure view too.
- With `safeAreaInsets`, the page's cart runs to the bottom edge when the page
  takes the inset; otherwise a band of the cart's colour keeps it clear.
- `SeatLayerSeasonController`, `SeatLayerSeasonConfiguration` and
  `SeatLayerSeasonView` are there for a layout of your own; the page leaves the
  Season's name and the hold clock to your bar. A Season hold opens again with
  `initialOperationId` only for the buyer who placed it: pass that buyer's
  token too.

**Runs** (with a map page that names `group-surface-v1` and
`group-app-shell-v1`)

- `SeatLayerRunPicker` and `SeatLayerRunPickerModal` open a run, a few
  performances sold to one buyer as one hold, under the same header.
  `onContinue` gives your server a hold without prices, to price and book.
  Close and system Back release seats that were not handed off. It stays light
  or dark as it opened. `SeatLayerRunController`, `SeatLayerRunConfiguration`
  and `SeatLayerRunView` are there for a layout of your own.
- A lost page, a run that cannot open and `safeAreaInsets` work as on the
  Season.

**When the connection goes** (with a map page that names
`connection-state-v1`, map 1.0.7 or later; with an older page nothing new is
drawn)

- **Android apps need `ACCESS_NETWORK_STATE`** (see Install). Without it the
  map's web view is never told the phone is offline, and the picker only says
  "Updating…".
- "You’re offline" on the map's top line three seconds after the page reports
  the line gone, so a blink of the network says nothing. "Updating…" while it
  comes back, and "Back online" for 2.5 seconds once the seats have been read
  again. A line that is only retrying says "Updating…" after 10 seconds.
- With seats held, a second line: "Your seats are still held.", until the
  clock reaches 0:00. While the line is down a clock at 0:00 waits in grey
  until the server has said what happened.
- The status stands after the test badge, short of the Map/3D control. When
  its words do not fit there it takes the map's whole width under that line.
  It takes no touches. "You’re offline" and "Back online" are read once.
- A press without an answer says "Check your connection and try again." in
  the small message, not the red line; the red line stays for refusals. A
  server fault while securing seats says "Couldn’t reach checkout." with "Try
  again", which runs the app's checkout again. From 10 seconds into a hold or
  a best-seats search: "This is taking longer than usual. Please wait…".
- Opening: after 8 seconds, "The seat map is taking longer to load. Please
  wait…". A page that did not load because nothing answered shows "You’re
  offline" with "Try again", and while the app is in front opens itself again
  after 10 and 20 seconds, then every 30. A page whose server failed says
  "The seat map didn’t load" without the line about the connection.
  A page the server refused (a run, Season or event it does not have, or one
  not open to this buyer) says why under "The seat map didn’t load", for
  example "Tickets can’t be booked here right now.", instead of "Check your
  connection and try again.".
- `SeatLayerPickerController` has `getConnection()`, `getConnectionShown()`
  and `subscribeConnection()`.
- Seven new words in the 43 languages: `offline`, `backOnline`, `stillHeld`,
  `updating`, `takingLonger`, `loadingTakingLonger`, `couldNotReachCheckout`.

**The map: 1.0.5 to 1.0.8**

- The page names `connection-state-v1`, so the connection status, the offline
  panel and the button's messages above are on.
- A standing-area hold made while seats or tables were selected no longer
  says "Seat T3 was just taken by another buyer." for the buyer's own seats
  the moment the hold lands. A seat another buyer takes later is still
  reported.
- On a map 640 wide or more, "+" stays on until the seat numbers show.
- Screen readers name the map's ⓘ buttons and display disc in the page's
  language.

- On a phone the level stack no longer narrows the whole map: the venue fits
  the full width above it, or beside it when it is too tall, and the stack
  never covers seats.
- When the accessibility filter takes the map to another level, the level
  stack marks that level.
- `selectObjects` with a seat on a level that is not drawn returns that seat
  and puts it in the cart at once. A closed section and the accessibility
  filter still refuse it.
- A whole or party table's `screenPoint` is the middle of its chairs, so the
  seat card sits on the table.

**The example app**

- It needs `EXPO_PUBLIC_SEATLAYER_API_BASE` and shows setup guidance without it.
  It no longer falls back to the production API, so a test key never goes
  there.
- It runs on Expo 57.0.34 and React Native 0.86.3 (was 57.0.8 and 0.86.0).
  React Native 0.86.3 fixes an Android fault that could close the app while
  the map updates.

## 0.5.0

The map moves from `seatlayer-js@0.84.1` to `seatlayer-js@1.0.5`. Public names
stay; the changes below are the ones an app or a buyer can notice.

**Upgrading from 0.4**

- A phone held sideways now keeps the phone layout: the one-row cart at the
  foot, the levels at the top of the map. The wide layout needs a window whose
  shorter side is at least 600 points. An app that wants the wide layout on a
  phone held sideways passes `options.layout: 'wide'`.
- Take a sale from your own server. After it has booked, call
  `controller.markBooked({ holdId })`; only then do `onBooked` and "You're all
  set" come.
- 3D touch changed: one finger moves, a two-finger twist turns. For the earlier
  gestures and the Rotate / Move control, pass
  `options.touchNavigation3D: 'classic'`.
- "Powered by SeatLayer" is gone. `SeatLayerPickerAttribution` draws nothing,
  and the `sheetHandle…` and `sheetHeadHeight` sizes change nothing.

**The map**

- A standing area's line in the cart reads the area's name, for example
  "Floor".
- A standing area keeps its "N left" count after a theme or language switch.
- A hold the server never answers ends after 40 seconds with "Check your
  connection and try again." What else changed on the map is in the
  [changelog](https://docs.seatlayer.io/changelog/).
- A venue with several levels opens on its lowest level.
- 3D touch: one finger moves the view, a pinch zooms, a two-finger twist turns
  the venue and a two-finger drag tilts it. The Rotate / Move control is drawn
  only with `options.touchNavigation3D: 'classic'`, which also keeps the earlier
  gestures. The same holds for `SeatLayerPicker3DNavigationModeButton`.
- The 3D venue draws a standing crowd. `options.enable3DCrowd: false` turns it
  off.
- In a seat's 3D view, a map 560 points or wider shows a small plan of where the
  seat is.
- `setViewMode('iso')` and `setViewMode('perspective')` show the flat map.
- Seats with a price of their own, and events priced by tier and time, can be
  chosen and held.

**For the app**

- `options.pricing.categories` and `options.pricing.objects` show your own prices
  by category, ticket type and seat. `controller.setPricing` changes them on the
  open map.
- `controller.markBooked({ holdId })`, after your server has booked: the map shows
  the seats booked and the hold clock stops.
- **`onBooked` and "You're all set" (behaviour change)** come only when the page
  says the hold is booked, which it does after your server has booked and you
  call `controller.markBooked`. They also came when the handed-off hold left the
  map for another reason: the page was loaded again, by `retry()` or a changed
  setting such as the language, the checkout was rejected, or the hold was lost
  on the server. The buyer then read that their tickets were confirmed, and
  nothing was booked. Take a sale from your own server, never from `onBooked`.
- `SelectedSeat.floorId` and `SelectedSeat.levelName`, on a chart with two or more
  levels.
- `SeatLayerConfiguration.telemetry: false` stops the map page sending SeatLayer
  its load and error reports.

**The picker**

- A phone held sideways keeps the phone layout. The wide layout needs a window
  whose shorter side is at least 600 points, besides the width it needed before.
  `options.layout: 'wide'` is still honoured.
- "Powered by SeatLayer" is no longer drawn, on the map or under the cart.
  `SeatLayerPickerAttribution` is deprecated and draws nothing; its style slots
  change nothing.
- On a phone the cart is one row: the arrow that opens the list, the count and
  the total with the seats under them, and the checkout button. It is 65 points
  high, or 55 over the bottom strip of a phone that has one, where it was 107 or
  132; the same held sideways. The button's words stand on up to two lines; an
  app's own `holdAndCheckout` words do too. Where they need more, at a large text
  size on a narrow phone, the button goes under the others.
  - The words open the list as the arrow does, the list is at most 240 points
    high, and a new seat closes it.
  - `layout.cartPeekMaxHeight` still caps the list; the `sheetHandle…` and
    `sheetHeadHeight` sizes change nothing now.
  - An app's own `checkoutBar` part keeps the full width, under the words.
    `SeatLayerBookButton` placed anywhere else looks as it did.
- While a seat card asks, the row is faded and takes no press.
- While the row says why an action was refused, the open cart list gives way
  before the map does: the map keeps the line its Map/3D control stands on.
- The notice that seats are already in checkout is never cut. Wherever it fits,
  it stands whole as before. Where the screen has no room left for all of it,
  only its words scroll, and "Release and change seats" stands whole under them,
  on two lines where it needs them.
- The standing and table prompts fit a short screen, as sideways or at a large
  text size: they open with the number and the buttons in sight, and the name
  is a scroll away. They ran off the top of the screen.
- On a phone held sideways the map moves the seat out from under its card, as
  it does upright. The lift waited for a second layout that never came there,
  so the card covered the seat.
- The buttons in the standing and table prompts grow with their words at a large
  text size, and the two at the foot stand the same height. The words ran out
  of a 44-point box. At the default size nothing moves.
- The spotlight on the seat a card asks about stands on the seat. On a map at
  its edge, which could not move that far, it stood up to 120 points above it.
  The card always named the right seat.
- Under the seat card the map is darkened a little more than before. An app
  that installed a blur with `setSeatLayerPickerSpotlightBlur` keeps its blur
  and the lighter veil over it.
- On a phone the map's + stays in its place and dims when there is nothing more to
  zoom in to, where it left a gap between the other two buttons. The accessibility
  button stands over the others, 4 points further in, and is pressed over 44
  points.
- On a map too short for one column of them, as sideways with the list open,
  these buttons stand beside one another, and are never over Map/3D.
- When sales close, a buyer who holds seats can still continue to checkout. With
  no seats held the row says "Sales are closed" and the event's date, and has no
  button. `snapshot.event.startsAtLabel` carries that date.
- On a sold-out event the row stays under the statement with "Select seats",
  where it offered the finder or was not drawn.
- The checkout button says "Securing your seats…" until the seats are held, and
  "Seats secured. Opening checkout…" after. `useSeatLayerCheckoutCta` takes a
  third argument for it.
- A sold-out price can be pressed, so a filter on it can be taken off with the
  chip it was put on with. Its dot is grey, it is drawn at full strength while it
  is chosen, and a screen reader hears "Sold out".
- The word on the "Test mode" badge is not cut at a large text size.
- The Map and 3D words grow with the text size until they are as tall as the
  button, and stay at that size past it, where they spilled out of the button.
- A screen reader reads the "Test mode" badge's name and no sentence after it.
- On a phone the levels of a venue stand at the top of the map as one pill, under
  the Map / 3D control, and the "Test mode" badge one line lower. The list in the
  bottom corner is drawn only with `chrome.floorStrip: false` or where an app
  draws its own `floorStrip` part. `SeatLayerFloorStrip` draws that pill
  everywhere, where each level was a chip of its own.
- On a phone held sideways the pill stands on the line of the "Test mode" badge
  and the Map / 3D control where all three fit. The pill keeps the map's margin on
  both sides, and the chosen level comes into view by itself, without a motion
  where the system asks for less of it.
- `SeatLayerMapControls` takes `topInset`, the room something else needs at the top
  of the map. The column of map buttons stays under it, and makes a second column
  where it would not fit.
- The marks beside the kinds of seat in the accessibility sheet and beside the
  notes on the seat card are drawn without `react-native-svg` too. Without it they
  were missing. An app that installs its own renderer keeps it.
- The accessibility sheet starts with the two map switches, and the kinds of
  seat stand under "SHOW SEATS FOR". The "VIEW" heading is gone, so an override
  of `viewGroupTitle` changes nothing now.
  Held sideways, all of it scrolls under the title: the list had no room left.
  The list runs to the sheet's foot, with the room for the phone's strip after its
  last row. Names wrap and are never cut; at a large text size a count stands
  under its name.
  In a right-to-left language a switch that is on keeps its knob, and on an iPhone
  the headings stand at the reading side.
  On an iPhone held sideways this sheet and the other prompts open sideways, where
  they turned the screen upright.
- In a right-to-left language the drawn marks keep their shape: the tick on "Add
  seat", the cube beside it, the fit button, the wheelchair, the arrows of the 3D
  bar and of the section bar. The back arrow points to the reading side.
  - The price chips, the section bar, the seat card's fields and buttons, the 3D
    bar and the other rows run the way the app reads, where they ran the other way.
  - The light on a chosen seat stands on that seat, where it stood on the other
    half of the map.
  - On an iPhone a text stands at the reading side: the event's name, the seat
    card's notes, the seats in the cart.
  - On a phone held sideways the room beside the camera is kept on the camera's
    side, where it was kept on the other.
  - On an Android phone a name in the accessibility sheet keeps its last word.
  - Arabic letters join in the small headings, where spacing drew them apart.
- `SeatLayerPickerModal` turns with an iPhone, in every way the app itself
  supports: an app that supports only upright stays upright. The hold, the chosen
  seats and an open list stay. In an app that supports only sideways it stopped
  the app. `supportedOrientations`, React Native's own prop, names other ways.
  Upgrading: an app that keeps its own screens upright one by one, and not as a
  whole, passes `supportedOrientations={['portrait']}` to keep the picker upright.
- On a phone held sideways `SeatLayerPickerModal` is full screen, as it is upright.
  It became a dialog when the window was 700 points wide, and the map started
  again when an Android phone was turned. `presentation: 'dialog'` is still
  honoured.
- With no close button, the hold clock and the "Sales are closed" pill stand
  eight points clear of the header's edge.
- In the 3D venue the status bar stands on the dark ground its light text is
  chosen for.
- A standing area sold as one box offers only the party sizes it is sold in, and
  with the wheelchair filter on a standing area offers its wheelchair places.
  `GAArea` carries `bookingMode`, `minOccupancy`, `maxOccupancy`,
  `wheelchairPlaces` and `wheelchairAvailable`.
- Standing places the map could not hold are refused: the buyer reads "One or
  more seats were just taken. Please pick again.", and
  `SeatLayerPickerController.holdGA` rejects with `hold_unavailable`, where it
  resolved as if they were held.
- The view from a seat shows its whole title: at a large text size on a narrow
  phone the badge goes under the words, where the title ended in "…".
- In the 3D view the seat's name takes two lines where it needs them. Where "view
  from your seat" does not fit whole it is left out, then the section's name is
  shortened; a screen reader hears the whole line. At a large text size on a
  narrow phone the worded button stands over the arrows, which went off the sides
  of the screen.
- In the 3D view "Back to venue" takes the line under the Map / 3D control where
  the two do not fit side by side; it was drawn over the control. Its label may
  take two lines.

**Words and languages**

- 43 languages (Hindi, Indonesian, Korean, Malay, Thai and Vietnamese are new)
  with the hosted map's own sentences. Counted sentences use every plural
  form their language has.
- The caption in the 3D view names the row and the seat in the buyer's language,
  where it said "Row" and "Seat" in every language. Overrides of `rowIdentity` and
  `seatNumberIdentity` are still used. In Arabic, Hebrew and Persian the line reads from
  the right when the section's name is in Latin letters.
- A refused action says why: the seats that were taken, a type that is sold out,
  a limit and its number, no connection, a pause for maintenance, a private
  event's access. An error that carries its own `buyerMessage` is still shown as
  it is, and the error itself still reaches `onError` unchanged. An
  `errorMessage` override no longer reaches refused actions; it stands under the
  title when the map did not load.
- The error line shows its whole text, scrolls when it is very long, and closes
  with a × ("Dismiss error"). It goes when the buyer tries again.
- When the map did not load, the buyer reads "The seat map didn’t load" and
  "Check your connection and try again." over a filled Try again button.
- A picker opened with no network shows that view too, with Try again, where it
  showed an access panel over an empty map. `onError` gets the failure and
  `onReady` waits for a map.
- "Securing your seats…" and "Seats secured. Opening checkout…" stand on the
  checkout button without a spinner. An `openingCheckout` override is still used
  unless `seatsSecuredOpeningCheckout` is given.
- A table prompt says "Select table", or "Update table" for one in the cart. The
  3D venue says "Show whole venue", and the seat buttons "View from this seat"
  and "See it in 3D". Overrides of `confirmTable`, `chooseTableGuests`,
  `fitVenue` and `removeSeat` no longer reach these places: use `selectTable` /
  `updateTable`, `chooseGuestsCopy`, `fitWholeVenue` and `removeWord`.

**Money**

- Amounts have the decimals of their currency and a thousands mark, in the
  picker's language: `KWD 12.625`, `KWD 12,454.500`, `₹125,000`, `1.234,50 €`.
  Whole amounts still have no decimals. `pricing.formatter` is still used first.

**Colours**

- The text on the accent colour is white wherever white can be read on it, and
  a near-black (`#1A1200`) on pale accents; it was black on many mid-tone
  accents. The event's own `accentInk` is used where it can be read, with the
  app's accent too. An app's `onAccent` is used as before.

**When the system closes the map's page (low memory)**

- The picker loads the map again by itself, when the app is in front. A hold
  handed to checkout, or given as `initialHoldId`, is taken up again. Two
  reloads within a minute are automatic; after that the buyer gets the error
  view with Try again.
- `SeatLayerView` reports an `sl_transport` error on the controller. Change
  `reloadKey` to load the map again.
- A hold paid for while the map's page was closed is not reported with
  `onBooked`: take the sale from your own checkout. The picker opens with an
  empty cart and shows the seats as taken.

**Time limits**

- The map has 45 seconds to start (`handshakeTimeoutMs`, was 30).
- A command that can place a hold waits at least 45 seconds, longer than the map
  waits for the server, so a hold that worked is not reported as failed. Other
  commands keep `commandTimeoutMs`, 15 seconds by default.

## 0.4.1

- **`onBooked` and "You're all set" (behaviour change)** no longer come. They
  came when the handed-off hold left the map for any reason: the page was loaded
  again, by `retry()` or a changed setting such as the language, the checkout
  was rejected, as for a declined payment, or the hold was lost on the server.
  The buyer then read that their tickets were confirmed, and nothing was booked.
  The map page of this version says nothing of a sale, so the picker cannot
  know. Take a sale from your own server and show the confirmation from there.

## 0.4.0

The hosted runtime moves to `seatlayer-js@0.84.1`, and the phone picker is
rebuilt against the shared picker specification widget by widget. The
specification, its design tokens and its locale strings now live in `design/`
and are locked by content hash, so the generated `tokens.g.ts` and
`strings.g.ts` can no longer drift from the reference the other SDKs draw
from. Every number and every English word below is read from that source
rather than transcribed.

**The map**

- The picker's own header stands on the picker's ground with the venue name,
  the close ring and one clock: the hold countdown is drawn for as long as a
  live hold exists, whoever owns it.
- The price rail is a band of its own between the header and the map, at
  `size.topRailHeight`, leading with an `All prices` chip that clears the
  filter — and clears it to the whole venue, not to the section the buyer is
  standing in. A category the runtime counts prints what is left of it and
  strikes through when it is gone; a category it does not count says nothing
  rather than zero. On a phone the rail carries prices alone.
- The test-event badge is a sentence-case `Test mode` pill with a status dot,
  standing flat on the map's own top line, with its ink chosen against its own
  wash rather than against the page.
- The map's controls are ONE COLUMN in the trailing corner, headed by the
  accessibility disc — it no longer stands alone in the opposite corner — with
  the section stepper riding beside it. Under it the phone draws `+` and one
  whole-venue disc, and no `−`: a pinch already steps the camera out, and a
  disc that only sometimes had a step to take read as a control that sometimes
  worked. The whole-venue disc is ALWAYS live, so a pinched camera can always
  be brought home. `+` RETIRES at the zoom ceiling and among the seats rather
  than dimming — a disc that does nothing is the broken-map reading — but it
  keeps its slot, because the column is anchored at its foot and a disc that
  left the tree moved the accessibility disc under the thumb already reaching
  for it. The whole column goes while a seat card is asking; the `Map | 3D`
  control belongs to the top rail and stays. The limits are read from the
  runtime's `atVenueFit` and `canZoomIn`, which are present-only: an older
  runtime that leaves them off is never read as a ceiling.
- The floor rail draws to its own chips, rail and info tokens.
- There is no section dock bar by default on ANY width. `showDockBar` brings
  it back, and where it is drawn it says how many of the seats left where the
  buyer is standing match their accessibility filter.

**The seat card**

- The card is a fixed bottom sheet asking about one seat: section, row and
  seat as three equal cells, the category band in the category's own colour
  with its ink chosen for contrast, the price kept clear of the card's
  trailing edge, `See it in 3D`, and `Cancel` beside `Add seat`.
- **The card says what the seat is.** Under the category band it lists every
  attribute the seat carries as full-width bands, in one fixed order:
  accommodation types, the wheelchair provision, restricted view, obstructed
  view, premium seat, then the organizer's own sentence. The bands are drawn
  from one shared glyph set — twelve accommodations, three selling marks and
  the note — so the same seat wears the same mark on the card, in the cart and
  down the accessibility sheet. The warning and premium inks come from the
  theme (`warnText`, `premiumText`) and clear 4.5:1 in both modes.
- **No card over a seat nobody can take.** A sold seat, a seat not for sale
  and a seat another buyer is holding raise no card at all.
- The tapped seat is painted as the candidate the card is asking about, and
  the paint clears with the card (`picker.setSelectionFocus`).
- The map pans — never zooms — out from under the card, so the seat rests at a
  constant fraction of the band the card leaves clear, and is put back when the
  card goes unless the buyer moved the map in between (`picker.frameSeat`). On
  a runtime that can pan, the card's band is no longer reported as a viewport
  inset; an older runtime keeps the inset and its re-frame.
- Behind the card the map goes under glass: a veil at `opacity.confirmScrim`
  cleared to a feathered hole around the tapped seat, so the buyer can still
  see the seat they are being asked about. The hole FOLLOWS THE SEAT through
  the lift rather than sitting a band below it. Reduced transparency drops the
  blur and deepens the veil instead.
- **`Add seat` is one sentence with three beats.** A chip flies from the seat
  to the foot of the sheet; the count and the total swell to 1.3× with a blink
  of the accent when it LANDS; and only then does the map come back down from
  its lift. The card's own answer — the sweep, the tick and `Added` — counts
  the seat on the press rather than on the server. The sheet's handle is
  hidden while a card is up.
- A second tap on a seat already in the cart raises the same card in its
  **Remove** state — failure colour, a cross rather than a tick — instead of
  dropping the seat in silence. Cancel, the tap outside, the downward drag and
  the platform's back gesture all keep the seat; only the button takes it. A
  seat already under a hold is asked about too (`seat.retap`).
- Where the runtime names an authored view for the seat, the card draws the
  seat's own photograph with the distance to the stage riding it as a pill, or
  as a muted caption where there is none. The image is fetched by the SDK over
  the buyer's own bearer, validated against the event before any request,
  cached for the session, and every failure collapses the strip into the plain
  rail rather than telling the buyer anything. Inside the 3D venue a seat
  carrying confidence evidence gets a teaser, which is a button only where a
  host takes `onSeatConfidence` and a static information row otherwise.

**The cart**

- **The sheet is one surface with a handle and a foot.** A white disc straddles
  its top edge over the map, half in and half out, with nothing drawn under it;
  the chevron lives inside the disc and turns over as the sheet opens, so the
  state and the control that changes it are one thing. Collapsed, the sheet is
  the foot alone — the total line and the button — and the cards wait behind
  the handle.
- **The foot says what the cart holds.** `No seats selected` on an empty cart,
  `N tickets` and the total once there is one, and under the count a muted line
  naming the seats, which opens the cards when it is tapped. There is no
  `From €25` line any more: it stated a price and offered nothing to do about
  it, on the one line a buyer reads to find out what they are about to pay. An
  empty cart offers a full-width `Find best seats`.
- **One ticket, one card.** The dense list is gone. Each card is a bordered
  ticket carrying the place, the position, the amount, the organizer's notes as
  a footnote under a hairline, a drawn lock and a warmer edge where the server
  has already set the seat aside, an eye to the view from that seat and a ✕,
  and a swipe to remove. The open cart caps the list at three cards and a
  sliver of the fourth and then scrolls inside its own box. A seat a card is
  still asking about is not listed until the buyer adds it.
- **A tap on a card takes the map to that seat and KEEPS THE SHEET OPEN.** The
  seat is framed in the room the open sheet leaves, so checking one seat after
  another no longer costs a re-open every time. The eye and the ✕ still do
  their own jobs.
- A press on a card's ✕ is answered in the same frame: it fades, the ✕ goes
  inert, and the mark is dropped by the first snapshot that no longer carries
  the line. A failed removal restores the card and states itself. Nothing is
  announced — the card has gone, the total has moved and the checkout action
  has recounted.
- The best-seats form is one track under a `Find seats together` title, with a
  ⓘ beside it explaining itself in a sentence: a stepper and a ticket type, a
  zone row only where the venue has zones, and a full-width button.
- The checkout call to action says why it is waiting, through one resolver
  shared by the collapsed foot, the sheet's button and the wide bar.
- The picker carries its own toast layer rather than borrowing the host's, so
  a seat taken, a hold expired or lapsed, and a closed sale dismiss on the
  picker's own dwell on every host, with a fixed 44-point action.

**States**

- Every buyer-facing state the reference draws exists natively and is designed
  rather than improvised: the sold-out overlay, the booked overlay with the
  seat list and a way back, the access panel with its own retry, the closed
  statement in the tray, and the hold and closed pills in the header. The
  picker is veiled only for an unavailable or expired buyer session.
- "You're all set" waits for the sale. It appears when the handed-off hold
  settles to booked, not when the hold was handed over — a buyer who came back
  from checkout without paying is no longer congratulated over a running hold.
- **Seats added after checkout now count.** Back from checkout with the hold
  still running, a seat the buyer adds joins the cart at once, and `Continue`
  replaces the hold with every seat rather than refusing with `Your seats are
  already in checkout`. A second hold on a picker-owned one still says `Your
  seats are already held`, and the cart card keeps its ✕ the whole time the
  host owns the hold. See the caveat below: the picker completes its own cart
  from the selection, because the runtime's snapshot does not yet list those
  seats.
- The runtime page can be warmed ahead of the picker, the warm page is adopted
  only after the picker has been laid out, and the loading surface — the venue
  silhouette, not a spinner — stays up until the map has been framed inside
  the native chrome, with a short backstop for a runtime that never answers.

**Chrome over the map is guarded by the runtime**

Every control drawn over the map, the raised card, and any sheet or dialog
over the page reports its rectangle (`picker.setBlockedRegions`); the runtime
swallows a touch that starts inside one, and a rectangle keeps guarding for
600 ms after its control has gone. Rectangles are measured against the map
surface itself, so a control keeps its guard wherever the surrounding chrome
puts it.

**Accessibility**

- The picker declares one reading order — event, prices, map, then the tray —
  rather than the order the views are painted in, with each rung able to carry
  more than one surface. On iOS that order is honoured only where the app
  turns React Native's accessibility-order feature flag on; the README says
  which flag and where, and the fallback is the paint order rather than a
  broken screen.
- The map is one named region with a hint naming the controls around it, the
  page is hidden under a decision surface, the seat card is a dialog with
  custom actions, and focus is handed back to the map when a card or a toast's
  action is done with it.
- A cart card reads as ONE node — the place, the position, the amount and the
  seat's notes in one sentence — with the eye and the ✕ left outside it as
  their own buttons, so neither is folded away where it cannot be reached. The
  sheet's handle is the cart's one named toggle and carries its expanded state.
- An accessibility row is the switch, whole, and its ⓘ and its count-as-jump
  are offered as ACTIONS ON THE ROW as well as drawn inside it: a target nested
  inside one accessibility element is ink a buyer can see and never reach.
- A change that is news is a live region and nothing else is: what the cart
  holds and what it comes to, where the buyer has arrived and how much room is
  left there, the hold's own countdown; not the card's own sentences, which do
  not change while the card is up.
- Type grows to a ceiling declared per surface (`type.scaleClamp`) and the
  boxes grow with it, so a sheet cannot push its own buttons off screen; the
  card's answer scales down before it truncates. Every stated weight is routed
  through the platform's bold-text setting, one step up and clamped.
- Reduced motion has a routing of its own for every animation the picker
  starts — the handle's chevron, the arrival of the cards, the landing swell
  and the fading of the control column — and the haptics gate is one switch, a
  pure policy and a swallowed failure.
- The accessibility sheet is one aligned list: fixed rows of icon, name, ⓘ,
  count and switch, hairlines between them, counts in their own column held
  clear of the switch, and the two map switches under a `View` heading that
  does not scroll away. It is bounded against the screen and scrolls inside
  the bound, so a chart carrying the whole vocabulary cannot take the map away
  from the buyer filtering it. It applies as it is flipped — there is no Apply
  step — and it takes down an unanswered seat card as it opens, so one
  decision surface holds the screen at a time.
- A provision the venue has sold out of shows `0` and goes dark rather than
  disappearing; a provision the runtime never counted shows no number and
  stays live, because absent is not zero. A switch that is ON stays live at
  zero: the buyer holding the last space is the one who emptied it, and a
  filter they cannot turn off traps them on a map with nothing left to show.
- Where a provision has free spaces its count is a button that turns the
  provision on, applies the filter, closes the sheet and frames the first
  section holding one; a `♿ 2 of 6 ›` stepper then walks the rest beside the
  accessibility control. Both are withheld from a runtime that does not
  advertise `accessibility-focus-v1`.
- Every provision is named in the buyer's own language in all 37 locales, and
  every row wears the drawing that row is about rather than one wheelchair
  standing for twelve different things.

**Immersive chrome**

The 3D venue and the seat view wear one dark glass, mixed in a single place,
so the two scenes cannot drift apart; the credit mark keeps its one size and
its own two colours on it.

**Theme layering**

A resolved mode owns the ground and the organizer only tints it. The ground
roles now resolve host, then the selected brand, then the mode's preset, and
only then the organizer, so a chart saved against a dark canvas can no longer
paint the picker's own chips and plates with its map colours. The brand roles
— the accent, its ink, the radius and the typeface — are unaffected and still
come through, and the warning and premium inks the seat notes read are
host-overridable alongside them.

**Wording**

English is the wording the design data carries rather than a row in the
translation table: the two disagree on seven entries, and the specification
quotes the tokens. Other locales are unchanged apart from the new strings,
which carry the runtime's own translations.

**API**

This release is BREAKING. The dense phone ticket list and the `From €X` peek
line are gone, and with them:

- `SeatLayerPeekLine`, `splitSeatLayerFromPrice`, `seatLayerCartCheapestPrice`
  and `cartSheetMaximumBodyHeight`.
- The `peekLine`, `peekStatesReason`, `fromPriceText`, `totalText` and
  `showPrices` inputs on the checkout call to action.
- The `denseLine*` style slots, replaced by `cartCard*`.
- `cartDense.ts`, which is now `cartLines.ts`, with its types renamed to match.
- `strings.applyFilters` — nothing draws that label now that the sheet applies
  live; `strings.accessNoneLeft` — a sold-out provision shows a figure, and the
  legend closes with one grey `notAvailable` key.
- `onCartUndo` — a removal says nothing; and `SeatLayerBookButtonProps.compact`
  — the collapsed foot draws one button at one size.

Added:

- Options: `showDockBar`, `showHoldPill`, `eventName`, `showBookedOverlay`.
  `chrome.dock` and `chrome.showExtendHoldPrompt` resolve off on a phone and on
  in the wide layout; `showExtendHoldPrompt` is reserved — no prompt is drawn
  on any layout yet, and the option is carried so a host that sets it does not
  have to change when the wide prompt lands.
- Callbacks: `onBooked` and `onSeatConfidence`. `SeatLayerFloorStrip` takes an
  `onFloorInfo`.
- Controller members: `setSelectionFocus`, `setBlockedRegions`, `frameSeat`,
  `focusAccessibilityFilter`, `focusNextAccessibleSection`,
  `subscribeSeatRetap`, `subscribeBooked`, `getCheckoutHandoff`,
  `getBookedHandoff`, `releaseHandoffAndChangeSeats`, and the capability
  getters `supportsSelectionFocus`, `supportsBlockedRegions`,
  `supportsFrameSeat`, `supportsAccessibilityFocus`,
  `supportsAccessibleSectionTour`, `supportsHandoffReject`.
  `setSelectionFocus`, `setBlockedRegions` and `frameSeat` change nothing a
  snapshot reports, so the contract gives them no capability string and their
  presence in the runtime's `hello` command table is the whole gate. Each
  answers with nothing on a runtime that does not list it: a capability the
  runtime does not advertise is a feature this host does not offer, never a
  failure.
- `installSeatLayerPickerSvgIcons` and `setSeatLayerPickerSpotlightBlur`, the
  two hooks for a drawing dependency this package will not take itself.
- New exported surfaces include the cart card, the sheet handle, the sheet foot
  and its total line, the seat-note model and its shared glyph set, the cart
  landing provider, the add choreography, the blocked-region registry and its
  React binding, the spotlight glass, the seat lift, the buyer asset loader,
  the confidence teaser, the toast queue and layer, the checkout
  call-to-action resolver, the accessible stepper, the state overlays and
  access panel, the hold-ownership notice, the loading surface, the runtime
  prewarm, and the bold-text root.

**Two things to know before you upgrade**

- **The seat marks need a vector renderer on iOS.** With no drawing dependency
  the picker hands each glyph to `Image` as an SVG data URI, and iOS has no
  decoder behind `Image` that reads SVG, so on iOS the fallback draws nothing:
  the seat-note bands and the accessibility rows keep their words and lose the
  mark beside them. A host that wants the marks adds the optional
  `react-native-svg` peer and calls `installSeatLayerPickerSvgIcons({ Svg,
  Path, Circle })` once at start-up. Nothing else changes either way.
- **Seats added after checkout are carried by the picker's own cart.** The
  runtime's snapshot lists only the held seats on that path, so the picker
  completes its cart from the selection and hands `Continue` every seat. The
  runtime-side change that lists those seats in its own snapshot is not in a
  published runtime — 0.84.1 does not carry it — so this behaviour is the
  SDK's, and it will not change when that runtime ships.

**Prewarm is transport-only here**

A host may start the runtime page ahead of time, on a short TTL, dropped under
memory pressure. React Native's map view exposes no detachable controller — a
page belongs to the component that rendered it — so this SDK warms the
*transport*: DNS, TLS, the CDN edge and the HTTP cache entry for the runtime
document and, where the host names them, its bundles. The observable shape is
the same (a claim cheaper than a cold start, a short TTL, a drop under
pressure) and strictly smaller than a warm page.

**Runtime pin**

The hosted runtime moves to `seatlayer-js@0.84.1`. Views load
`https://cdn.seatlayer.io/seatlayer-js@0.84.1/mobile.html`.

## 0.3.4

- Adds the protocol-2 native picker with ready-made, customisable and
  custom-layout integrations, generated themes and locale strings, standalone
  scoped chrome, adaptive modal presentation, and capability-gated actions.
- Preserves the protocol-1 raw venue-map surface and its existing public API.
- Moves the immutable hosted runtime pin to `seatlayer-js@0.71.5`, matching the
  reference picker contract and its availability-refresh, access-needs and
  hold-lapse recovery capabilities.
- Documents and wires the example's supported publishable-key bootstrap while
  keeping private inventory on the buyer-token provider path.
- Adds deterministic light/dark fixture coverage, the expanded Expo example,
  and package, generated-file, source-size and public-copy validation gates.
- Keeps API-required `Powered by SeatLayer` attribution at the bottom-right of
  compact and wide picker chrome, while server white-label entitlement remains
  the only switch that hides it.
- Replaces the customer-specific development example with a generic public-key
  integration and adds a repository-wide public hygiene gate.

## 0.2.1

- Documentation only. Refreshes the README and adds frequently asked
  questions. No API or behaviour changes.

## 0.2.0

- Uses the pinned hosted `seatlayer-js@0.66.0/mobile.html` document at
  `https://cdn.seatlayer.io`; buyer access tokens must be minted for that exact
  allowed origin. Private configuration fails closed unless the bridge advertises
  `native-access-provider`.
- Adds programmatic selection/category controls, exact-count validators, typed
  validity/access events, selected-object unavailability, and view-mode parity.
- Reloads the hosted venue-map renderer when configuration identity changes
  without serializing credentials into React keys; callback-only rerenders no
  longer restart the handshake.
- Removes the unused legacy inline-document generation pipeline and reports the
  production dependency as `seatLayerHostedWebVersion`.

## 0.1.3

- Updated the vendored buyer runtime to `seatlayer-js@0.59.0` (sha256
  `89bc29fb…`), pulled from the production CDN and byte-verified against the
  published release. Brings the mobile buyer round — an always-visible price
  rail, a locator that survives a filling cart, a venue overview that no longer
  covers the seats, accessibility filters that cannot be missed — plus the
  engine fixes that reach every surface: section focus frames the section
  rather than its whole zone, the price filter dims section blocks and not only
  seats, and map type is sized for the device.

## 0.1.2

- Updated the vendored buyer runtime to `seatlayer-js@0.48.1` (sha256
  `b459b0b6…`) for the current responsive picker, access-token, checkout, and
  duplicate-title behavior.
- Corrected the runtime SDK version constant to match the package version.

## 0.1.1

- Re-vendored the buyer bundle at `seatlayer-js@0.35.0`
  (sha256 `814657ba…`), up from 0.30.1. 0.1.0 shipped a renderer five
  releases behind the published web SDK.

## 0.1.0

- Initial React Native public preview.
- Typed iOS and Android venue-map component.
- Version-negotiated SeatLayer bridge with correlation, timeout and stale-event
  protection.
- Selection, holds, best available, general admission, floors, zoom,
  accessibility controls and typed events.
- Expo-compatible example and vendored `seatlayer-js@0.30.1` buyer bundle.
