# React Native bridge contract

SeatLayer uses one versioned envelope across React Native, Flutter, iOS and
future native Android integrations:

```json
{
  "sl": 1,
  "k": "hello | init | cmd | res | err | evt",
  "id": "rn1",
  "n": 12,
  "t": "hold",
  "p": {}
}
```

- `sl` is the envelope marker and envelope revision.
- `k` is the frame kind.
- `id` correlates `cmd` with exactly one `res` or `err`.
- `n` is a monotonic sequence on `evt` frames.
- `t` is the command or event name.
- `p` is a JSON payload whose fields are forward-compatible.

## Handshake

1. The hosted venue-map renderer sends `hello` with its protocol range, bundle
   version, commands and events.
2. React Native intersects that range with the SDK range.
3. React Native sends `init` containing its supported range, public
   configuration, host diagnostics and requested web chrome.
4. The bundle renders and sends `sys.ready`, or sends a typed incompatibility or
   rendering error.

No chart is constructed when the protocol ranges do not overlap.

## Capabilities and the command table

`hello` carries both the capability strings the renderer advertises and the
list of commands it accepts. A picker surface is drawn only where the
capability behind it is advertised, and a command is sent only where the table
lists it.

Three of the native-chrome commands — `picker.setSelectionFocus`,
`picker.setBlockedRegions` and `picker.frameSeat` — change nothing a snapshot
reports, so the contract gives them no capability string and their presence in
the command table is the whole gate. Each resolves with nothing on a renderer
that does not list it: a capability the renderer does not advertise is a
feature the host does not offer, never a failure.

### The waiting line: `waiting-line-v1`

An event with a waiting line lets buyers hold seats only in their turn. The
page runs the line; the app draws what it says. All words arrive ready to
print, in the page's language.

- `snapshot.line` is `null` on every other event. On one with a line it holds
  `button` (`{ words, fill, joins }`), `note` (`{ heading, sentence }`) and
  `turn` (`{ words, endsAt }`), each of them possibly `null`.
- `evt picker.line` carries `{ line }`, the same object, whenever it changes:
  once a second during a countdown. No snapshot is sent for it. The last of the
  two received is the truth.
- `evt picker.notice` carries `{ message, tone }`, a message to show for a
  moment. `tone` is `neutral`, `success` or `warning`.
- `cmd picker.joinLine` joins the line where `button.joins` is true, and answers
  `{ joined }`.
- A hold asked for outside the turn is refused with `line_waiting`. The seats
  are still free and the cart stays.

### Whole suites: `whole-suites-v1`

An event can sell a section as one: all of its seats go to one buyer.

- `snapshot.suites` describes each suite that is chosen or held: its name, its
  guests, the words to print, `price`, `currency`, and the `labels` and
  `seatIds` of its seats.
- A seat in the selection, the seat of `seat.retap`, and a handoff's line each
  carry `suite` (`{ id, name, seats }`). A cart line carries `suiteId`.
- `cart.countText` ("1 suite · 12 guests") takes the place of the ticket count.
- `picker.removeCartLine` with one label of a suite gives back all of it, and
  its hold when it has one. `picker.deselectObjects` gives back only a suite
  that is not held yet.

### Several lines off the cart at once: `cart-lines-remove-v1`

`picker.removeCartLine` takes `{ labels: ['…', '…'] }` as well as `{ label: '…' }`, and
gives the tickets back as one change: a hold is made again once for what is left. The
picker sends it for the standing tickets that share a line. To a page without the
capability it sends the command once for each ticket.

### A suite without a price: `suite-ask-v1`

An organizer can let buyers ask for a suite instead of selling it online. The page
says so only to an app that starts it with `init.config.askForSuites: true`;
without that a press on such a suite does nothing.

- `evt suite.ask` carries `{ suite }` for a press on one, and the page lights all
  of its seats. It has the words of the card and, in `form`, those of the form
  that asks for it, ready to print. `seatId` is the seat that was pressed.
- `cmd picker.requestSuite` with `{ suiteId, name, email, phone, message }` asks the
  organizer. It answers `{ sent: true }`, or `{ sent: false, fields, messageText }`
  with what is wrong with `name` or `email` in `fields`.
- `picker.deselectObjects` with one of its seats takes the light off it. Another
  suite without a price does that by itself.
- It is in no selection and in no cart, and no limit counts it.

### The first view: `first-view-v1`

`init.config.initialBuyerView` is `"map"`, `"venue3d"`, or `"chart"` for the view
the chart's author chose. It is left out where the app switched 3D off, and
without it the map opens. The page draws the map first and then opens 3D, so
`snapshot.map.buyerView` says `"map"` until it does. Where 3D cannot be shown the
map stays, with no error.

### The seats as a list: `seat-list-v1`

`picker.setBuyerView` takes `{ view: "list" }`: the sections, the rows of the one that
is open, and a button for every free seat. The page draws it over the map.

- `snapshot.map.buyerView` is `"list"` while it is up. The map under it rests at the
  whole venue, so no section is focused and there is no step out.
- `snapshot.map.listSectionId` is the section whose rows are open, where the list has
  two steps. `picker.overview` goes back to the sections; `picker.setBuyerView` with
  `"map"` leaves the list.
- `snapshot.map.view3dReturnsTo` is `"list"` in 3D that was opened from a seat of the
  list. Go back there instead of to the map.
- `picker.setViewportInsets` keeps the list clear of what the app draws over the page.

### A ticket offer: `ticket-offer-v1`

An offer sets prices for a time or for a number of tickets. The page reads it,
counts it down and says it in the buyer's language; the app prints the words.

- `snapshot.offer` is the offer that runs, or the next one (`running` is false),
  and `null` without one. It holds `earlyBird`, `name`, `kicker` over the name,
  `line` with its facts, and `detail` with `detailLabel` for a press on the "i".
  `kicker` and `detail` are `null` for an offer on some ticket types only.
- While it counts down, a snapshot comes with each new minute. When it ends, one
  comes without it.
- `onOffer` (`{ name, earlyBird, previousPrice }`) stands on a category and on a
  ticket type only while an offer sets that price. `previousPrice` is `null`
  where the price was not higher, and on a category whose ticket types alone are
  on offer.

### What a category costs: `category-prices-v1`

A seat can have a price of its own, a private channel its own prices, and a suite
one price for all of its seats. `price` of a category knows none of them, so the
picker prints these from `catalog.categories[]`:

- `priceMin` and `priceMax`: the lowest and the highest price of the places a
  buyer can take now, every ticket type of them. Both are absent where nothing has
  a price to show. An older page sends neither: the category's own price then
  counts, or those of its ticket types, and 0 may mean no price.
- `wholeSuites` (`{ label, beside, priceMin, priceMax, priceText }`) only where
  those two are not the whole answer. With `beside`, single seats of the category
  sell too, and the suites have a line of their own under it, named `label`.
  Without it, this stands in the place of the category's price. Both prices are
  `null` while buyers ask for all of the suites, and `priceText` ("On request")
  is printed.

Both lines filter the map by the same category, and an offer belongs to the
category's own line. There is no command, and nothing to turn on.

### Levels and zones in 3D: `venue-3d-places-v1`

`snapshot.map.view3dPlaces` says where a buyer can go in the 3D view. It is
`null` on the map, and in 3D until the page has read the places.

- `floors` (`{ id, name }`, lowest first) and `areas` (`{ id, kind, label,
  floorId?, note? }`): the chart's zones, or the sections of a chart without
  zones. `note` is what an area starts at, in the page's words. A list that
  offers no choice is empty.
- `floorId` is the level shown alone and `areaId` the area last gone to. Each is
  absent while there is none.
- `picker.setFloor` with a level's id shows that level alone, and with `all`
  every level. `picker.focusSection` with an area's id flies there, and
  `picker.overview` shows the whole venue again.
- The filters for prices, accessible seats and seats with a limited view work in
  3D as on the map, with the same commands. The level goes along when the buyer
  changes between the map and 3D.

### The view from a seat on its card: `seat-still-3d-v1` and `seat-still-map-v1`

A seat's card opens with what that seat sees. Where the seat has no photograph of
the venue's own (`seatViewThumb`), the page draws the picture.

- `picker.seatStill` takes `{ seatId, width? }` and answers `{ image }`: a 16:9
  JPEG as a `data:` URL, up to `width` pixels wide (160 to 960, 720 without it).
  `image` is `null` where the event shows no views from its seats and where
  nothing can be drawn.
- A page that names `seat-still-3d-v1` draws it over the 3D view. On the flat map
  it draws one only where it names `seat-still-map-v1` as well and the snapshot has
  `features.seatStillOnMap: true`; elsewhere `image` is `null`.
- The answer can take up to three seconds, while the camera flies back from
  another seat. The SDK sends the command beside its queue of other commands, so
  no press waits for a picture. An error counts as no picture.
- The command changes nothing: no snapshot follows, and it works in a read-only
  picker too.

### Seats beside each other on one card: `seats-together-v1`

- `picker.setSelectionFocus` takes a `count` beside the `seatId` of the seat whose
  card is open: 1 when the card opens, then the number the buyer chose. The page
  takes the free seats beside it, in its own row and at its price, into the
  selection, or gives back the ones that are too many.
- `selection.together` in the snapshot is `{ seatId, seatIds, most }`: the seat that
  was pressed, all of the seats in the order of their row, and how many there can
  be. It is absent where the seat is sold on its own.
- These seats are in the selection, and in no cart yet: an app leaves them out of
  its cart, its count and its total until the buyer has answered.
- `seatId: null` answers for all of them: they stay. `picker.deselectObjects` with
  the pressed seat gives them all back.

### The map behind the card of a table: `table-card-v1`

- For a table that is sold to a party, the `count` of `picker.setSelectionFocus` is
  its guests: the page marks as many of its chairs. The number the table is sold for
  changes with `picker.setTableQuantity` only.
- `picker.frameSeat` moves the map aside as well, until all of the table is in sight.
- `screenSize: { w, h }` in `selection.seats[]` is what the table takes of the map
  round its `screenPoint`, its chairs included.

### Seats that their holders sell on: `resale-together-v1`

- A seat that its holder sells on has `resale: { seatIds }` in
  `selection.seats[]`: the seats that go together, itself among them. One id is a
  seat that is sold on its own.
- The page keeps them together. One chosen chooses the others, and one given back
  (by a tap, `picker.deselectObjects` or `picker.removeCartLine`) gives back the
  others, in one snapshot. Where the buyer's limit leaves no room for all, none is
  chosen.
- For such seats `selection.together` has all of the ids and `whole: true`: there
  is no other number of them.
- A seat that comes up for sale while the page is open is named alone at first,
  and with the others in the next snapshot.

### The venue while its map is built: `venue-sketch-v1`

The chart reaches the page a second or more before a phone can show its map. Where
the app asks for it, the page draws the venue's own blocks in that time.

- `init.config.venueSketch` asks for them: `ground`, the colour they stand on, and
  `ink`, the text colour, both `#rrggbb`. `insets3D` (`{ top, right, bottom,
  left }`) is what a Map/3D control covers of the map, for a chart that opens in
  3D. The page reads it once, at its start. The SDK leaves it out where the app
  draws the loading picture itself and where the ground is see-through.
- `evt picker.venueShown` says that the blocks are up. It has no payload and comes
  once for each page, before `sys.ready`. A chart without blocks sends none.
- After `sys.ready` the page moves the blocks to the map and fades them with the
  first `picker.setViewportInsets`, or half a second later where none comes. So
  the ready-made layout sends one with four zeros where nothing covers the map.

An older page ignores the request and never sends the event.

## Transport

Web to React Native uses:

```js
window.ReactNativeWebView.postMessage(JSON.stringify(envelope));
```

React Native to Web uses `injectJavaScript`, but the envelope is first serialized
as JSON and then encoded again as a JavaScript string literal. Payload values are
therefore data, never executable source.

## Ordering and failures

- A command is registered before it is sent.
- A command times out after the configured deadline.
- A response for a timed-out or unknown id is dropped.
- Event ordering is tracked independently for each `t`.
- A sequence lower than the latest applied sequence for that event is dropped.
- Unknown kinds/events remain observable without crashing the chart.
- A command that holds seats is sent once. A timeout or a refusal never sends it
  again.
- An `err` can carry `details.buyerMessage`: one sentence for the buyer, in the
  page's language. The picker says it before any words of its own for the `code`.
