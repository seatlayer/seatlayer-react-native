import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Settings, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

interface ProbeHandle {
  injectJavaScript(script: string): void;
}

// The same cast as the SDK's renderer: react-native-webview's class types do
// not fit React 19's JSX.
const ProbeWebView = WebView as unknown as React.ForwardRefExoticComponent<
  WebViewProps & React.RefAttributes<ProbeHandle>
>;

/**
 * Test builds only. `prove-ios.sh` launches a test build with
 * `-SeatLayerTestNetBlock 1`; the example then proves its network goes
 * through the blocking proxy before it opens. Any other launch, and Android,
 * renders the example at once.
 *
 * 1. A web view, `fetch` and XMLHttpRequest ask for `.invalid` names, which
 *    never resolve without the proxy, so nothing can leave the Mac. The script
 *    checks that the proxy saw all three and only then answers `go`.
 * 2. Both ask for the production names, which the proxy refuses, and for the
 *    pass address the script gives, which it lets through. The lines go back
 *    to the script.
 * 3. The script checks them against the proxy's log and answers `run`; only
 *    then does the example open.
 */
const setting = (key: string): string => {
  if (Platform.OS !== 'ios') return '';
  const value: unknown = Settings.get(key);
  return value === undefined || value === null ? '' : String(value);
};

const testRun = setting('SeatLayerTestNetBlock') === '1';
const control = setting('SeatLayerTestControl');
const passUrl = setting('SeatLayerTestPassUrl');

const targets: ReadonlyArray<readonly [string, string]> = [
  ['pass', passUrl],
  ['api.seatlayer.io', 'https://api.seatlayer.io/health'],
  ['app.seatlayer.io', 'https://app.seatlayer.io/'],
];

// Runs inside the proof's blank page: each target from page code, as the map
// would ask for it.
const pageProof = `(async () => {
  const lines = [];
  for (const [label, url] of ${JSON.stringify(targets)}) {
    try {
      const response = await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      lines.push('web ' + label + ' reached ' + response.type);
    } catch (error) {
      lines.push('web ' + label + ' blocked: ' + error.message);
    }
  }
  window.ReactNativeWebView.postMessage(JSON.stringify(lines));
})(); true;`;

async function nativeProof(): Promise<string[]> {
  const lines: string[] = [];
  for (const [label, url] of targets) {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      lines.push(`native ${label} reached ${response.status}`);
    } catch (error) {
      lines.push(`native ${label} blocked: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return lines;
}

async function waitFor(step: 'go' | 'run'): Promise<boolean> {
  for (let tries = 0; tries < 600; tries += 1) {
    try {
      if ((await fetch(`${control}/${step}`, { cache: 'no-store' })).status === 204) return true;
    } catch {
      // The control port is the script's; keep asking until it answers.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

type Phase = 'check' | 'prove' | 'wait' | 'run' | 'stopped';

function Proof(props: { readonly children: ReactNode }): React.ReactElement {
  const [phase, setPhase] = useState<Phase>('check');
  const native = useRef<Promise<string[]>>(undefined);
  const asked = useRef(false);
  const web = useRef<ProbeHandle>(null);

  useEffect(() => {
    let live = true;
    fetch('https://native-check.invalid/', { cache: 'no-store' }).catch(() => undefined);
    // React Native's own path (XMLHttpRequest, images) as well as `fetch`.
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'https://xhr-check.invalid/');
    xhr.send();
    void waitFor('go').then((go) => {
      if (!live) return;
      if (!go || !passUrl) { setPhase('stopped'); return; }
      native.current = nativeProof();
      setPhase('prove');
    });
    return () => { live = false; };
  }, []);

  const onMessage = (event: WebViewMessageEvent): void => {
    void (async () => {
      const lines = [...JSON.parse(event.nativeEvent.data) as string[], ...(await native.current ?? [])];
      setPhase('wait');
      await fetch(`${control}/result`, { method: 'POST', body: `${lines.join('\n')}\nDONE\n` });
      setPhase(await waitFor('run') ? 'run' : 'stopped');
    })();
  };

  if (phase === 'run') return <>{props.children}</>;
  return (
    <View style={styles.page}>
      <Text style={styles.text}>
        {phase === 'stopped' ? 'Network check stopped: the example stays closed.' : `Network check: ${phase}`}
      </Text>
      {phase === 'check' || phase === 'prove' ? (
        <ProbeWebView
          ref={web}
          style={styles.probe}
          source={phase === 'check' ? { uri: 'https://web-check.invalid/' } : { html: '<html><body></body></html>' }}
          onLoadEnd={(event) => {
            // Once, and only in the blank page: a late end of the check load must not ask.
            if (phase !== 'prove' || asked.current || event.nativeEvent.url.startsWith('https://')) return;
            asked.current = true;
            web.current?.injectJavaScript(pageProof);
          }}
          onMessage={onMessage}
        />
      ) : null}
    </View>
  );
}

export function TestNetBlockGate(props: { readonly children: ReactNode }): React.ReactElement {
  return testRun ? <Proof>{props.children}</Proof> : <>{props.children}</>;
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  text: { fontSize: 16, textAlign: 'center' },
  probe: { width: 1, height: 1, opacity: 0 },
});
