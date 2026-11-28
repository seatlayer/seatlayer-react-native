// The blocking proxy for test runs of the example on the iOS simulator. The
// simulator shares the Mac's network, so the block lives here; a test build
// sends its web views and its `fetch` through this proxy (SeatLayerTestNetBlock.m).
//
// Proxy port (PROXY_PORT, default 8899):
// - api.seatlayer.io and app.seatlayer.io, and every name under them: refused
//   with 403 before any connection is opened; logged BLOCKED.
// - *.invalid: refused with 403, logged CHECK. A test build asks for these
//   first, to prove its traffic comes through here.
// - everything else: passed through, logged OPEN.
//
// Control port (CONTROL_PORT, default 8898), for prove-ios.sh and the app:
// GET /go and /run answer 204 once armed (POST /arm/go, /arm/run), else 425;
// POST /result keeps the app's proof lines; POST /reset disarms and clears.
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';

const PROXY_PORT = Number(process.env.PROXY_PORT || 8899);
const CONTROL_PORT = Number(process.env.CONTROL_PORT || 8898);
const RUN_DIR = new URL('./.run/', import.meta.url).pathname;
const LOG = `${RUN_DIR}proxy.log`;
const RESULT = `${RUN_DIR}result.txt`;
const BLOCKED = ['api.seatlayer.io', 'app.seatlayer.io'];

fs.mkdirSync(RUN_DIR, { recursive: true });
const log = (line) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${line}\n`);
const hostOf = (target) => String(target).replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
const kind = (host) =>
  BLOCKED.some((name) => host === name || host.endsWith(`.${name}`)) ? 'BLOCKED'
    : host.endsWith('.invalid') ? 'CHECK'
      : 'OPEN';

const proxy = http.createServer((req, res) => {
  // Plain HTTP through the proxy carries an absolute URL.
  let url;
  try { url = new URL(req.url); } catch { res.writeHead(400).end(); return; }
  const host = hostOf(url.hostname);
  const verdict = kind(host);
  log(`${verdict} ${host} http`);
  if (verdict !== 'OPEN') { res.writeHead(403).end(`${verdict.toLowerCase()} by the test proxy\n`); return; }
  const upstream = http.request(
    { host, port: url.port || 80, path: url.pathname + url.search, method: req.method, headers: req.headers },
    (answer) => { res.writeHead(answer.statusCode || 502, answer.headers); answer.pipe(res); },
  );
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  req.pipe(upstream);
});

proxy.on('connect', (req, client, head) => {
  const host = hostOf(req.url);
  const port = Number(String(req.url).match(/:(\d+)$/)?.[1] || 443);
  const verdict = kind(host);
  log(`${verdict} ${host}:${port}`);
  if (verdict !== 'OPEN') {
    client.end(`HTTP/1.1 403 ${verdict === 'BLOCKED' ? 'Blocked' : 'Check'} by the test proxy\r\nContent-Length: 0\r\n\r\n`);
    return;
  }
  const upstream = net.connect(port, host, () => {
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head?.length) upstream.write(head);
    upstream.pipe(client);
    client.pipe(upstream);
  });
  upstream.on('error', () => client.destroy());
  client.on('error', () => upstream.destroy());
});

const armed = new Set();
const control = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://control').pathname;
  if (req.method === 'GET' && (path === '/go' || path === '/run')) {
    res.writeHead(armed.has(path.slice(1)) ? 204 : 425).end();
  } else if (req.method === 'POST' && (path === '/arm/go' || path === '/arm/run')) {
    armed.add(path.slice(5));
    log(`ARMED ${path.slice(5)}`);
    res.writeHead(204).end();
  } else if (req.method === 'POST' && path === '/reset') {
    armed.clear();
    fs.rmSync(RESULT, { force: true });
    log('RESET');
    res.writeHead(204).end();
  } else if (req.method === 'POST' && path === '/result') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => { fs.writeFileSync(RESULT, body); log('RESULT'); res.writeHead(204).end(); });
  } else {
    res.writeHead(404).end();
  }
});

proxy.listen(PROXY_PORT, '127.0.0.1', () => log(`LISTEN proxy 127.0.0.1:${PROXY_PORT}`));
control.listen(CONTROL_PORT, '127.0.0.1', () => log(`LISTEN control 127.0.0.1:${CONTROL_PORT}`));
