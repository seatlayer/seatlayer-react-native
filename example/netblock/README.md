# Test runs on the iOS simulator, behind a network block

The simulator shares the Mac's network, so a test run cannot block a host
inside the device the way an Android emulator's DNS can. Instead a **test
build** of this example sends its web views and its network calls through a local
proxy that refuses `api.seatlayer.io` and `app.seatlayer.io`, and proves that
before the example opens. Use it to run the example against a test API with
no request reaching production.

Nothing here is part of the published package. A normal `expo prebuild` or
`expo run:ios` of the example leaves it out.

## 1. Build

Put the example's settings in `example/.env.local`
(`EXPO_PUBLIC_SEATLAYER_API_BASE` pointing at your test API, and the event
or Season settings the example asks for), then:

```bash
example/netblock/build-ios.sh
```

It prepares `example/ios` with `SEATLAYER_TEST_NETBLOCK=1`, which adds
`SeatLayerTestNetBlock.m` to the app, and builds a Release app for the
simulator. It prints the `.app` path. A test build refuses to start without
the proxy's port, and needs iOS 17 or later.

## 2. Prove and run

Boot one simulator, then:

```bash
SIM=<UDID> APP=<path from step 1> PASS_URL=<your test API>/health example/netblock/prove-ios.sh
```

1. It starts `proxy.mjs` (port 8899, control port 8898) and checks from the
   Mac that the production names are refused and `PASS_URL` passes.
2. It launches the app. The app's web view, `fetch` and XMLHttpRequest first
   ask for `.invalid` names, which never resolve without the proxy; the script
   waits until the proxy has seen all three.
3. Only then does the app ask for the production names, from page code and
   from `fetch`. Each must be refused at the proxy, and `PASS_URL` reached.
4. The example opens, and its map must load through the proxy.

`NETBLOCK-RN-IOS OK` means every step passed; the example stays open for the
run. Any failed step stops the app. The proxy's log is
`example/netblock/.run/proxy.log`.
