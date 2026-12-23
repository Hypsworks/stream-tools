// Opens each overlay in a real browser and fails if a streamer would see it broken.
// Usage: npm run check [changed files...]   Without files it checks every tool.
// Exit codes: 0 fine, 1 an overlay is broken, 2 the check itself could not run.
// Saves a picture of each overlay in $SCREENSHOTS when that is set.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SIZE = { width: 800, height: 600 }; // what OBS gives a new Browser Source
const WATCH_SECONDS = 4;
const BROWSERS = [
  process.env.CHROME,
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/chrome-headless-shell/chrome-headless-shell',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

// Runs inside the page before the tool's own code: chat without the internet.
function pretendChat() {
  const say = (name, tags, text) => `@display-name=${name};${tags} :${name.toLowerCase()}!u@u PRIVMSG #demo :${text}\r\n`;
  const lines = [
    say('Streamer', 'id=1;color=#ff7f50;badges=broadcaster/1;mod=0;emotes=25:6-10', 'hello Kappa'),
    say('Viewer', 'id=2;color=#1e90ff;badges=;mod=0;emotes=', '1'),
    say('a_viewer_with_a_long_name', 'id=3;color=;badges=;mod=0;emotes=', 'a normal message from chat'),
  ];
  window.WebSocket = class extends EventTarget {
    static OPEN = 1;
    readyState = 1;
    constructor() {
      super();
      setTimeout(() => this.emit('open', new Event('open')), 50);
      lines.forEach((data, i) => setTimeout(() => this.emit('message', new MessageEvent('message', { data })), 300 + i * 200));
    }
    emit(type, event) { this.dispatchEvent(event); this[`on${type}`]?.(event); }
    send() {}
    close() {}
  };
}

// Runs in an empty page of ours: how much of the picture is drawn, and how much hides the game.
async function measure(png) {
  const image = new Image();
  image.src = 'data:image/png;base64,' + png;
  await image.decode();
  const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
  canvas.drawImage(image, 0, 0);
  const { data } = canvas.getImageData(0, 0, image.width, image.height);
  let drawn = 0, solid = 0;
  for (let i = 3; i < data.length; i += 4) { if (data[i] > 25) drawn++; if (data[i] > 250) solid++; }
  return { drawn, solid: solid / (data.length / 4) };
}

async function openBrowser() {
  const program = BROWSERS.find(p => p && fs.existsSync(p));
  if (!program) throw Error('no browser found; set CHROME to its path');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'overlay-check-'));
  const child = spawn(program, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--hide-scrollbars',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((resolve, reject) => {
    let log = '';
    child.stderr.on('data', d => { log += d; const m = /listening on (ws:\S+)/.exec(log); if (m) resolve(m[1]); });
    child.on('error', reject);
    child.on('exit', () => reject(Error(`the browser did not start: ${log.slice(-500)}`)));
    setTimeout(() => reject(Error(`the browser did not start in time: ${log.slice(-500)}`)), 20000).unref();
  });
  const ws = new WebSocket(address);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(Error('could not talk to the browser')); });
  let next = 0;
  const waiting = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.get(m.sessionId)?.(m.method, m.params);
    const { resolve, reject, timer } = waiting.get(m.id) ?? {};
    clearTimeout(timer);
    waiting.delete(m.id);
    if (m.error) reject?.(Error(m.error.message)); else resolve?.(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++next;
    const timer = setTimeout(() => { waiting.delete(id); reject(Error(`no answer to ${method}`)); }, 10000);
    waiting.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const newPage = async listener => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    listeners.set(sessionId, listener);
    return { send: (method, params) => send(method, params, sessionId), close: () => send('Target.closeTarget', { targetId }) };
  };
  const close = async () => {
    const gone = new Promise(resolve => child.on('exit', resolve));
    await send('Browser.close').catch(() => child.kill());
    await Promise.race([gone, new Promise(resolve => setTimeout(resolve, 5000).unref())]);
    child.kill();
    ws.close();
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* a leftover temp folder is harmless */ }
  };
  return { newPage, close };
}

// Returns what is wrong with one address (an empty list when it is fine) and a picture of it.
async function look(browser, url) {
  const problems = new Set();
  let page;
  const listener = (method, p) => {
    if (method === 'Runtime.exceptionThrown') problems.add(`JavaScript error: ${(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).split('\n')[0]}`);
    if (method === 'Log.entryAdded' && p.entry.level === 'error' && p.entry.url?.startsWith('file:')) problems.add(`could not load ${decodeURI(p.entry.url).split('/').slice(-3).join('/')}`);
    if (method === 'Page.javascriptDialogOpening') { problems.add(`opened a ${p.type} box, which OBS can't show`); page.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}); }
    if (method === 'Fetch.requestPaused') {
      const picture = p.resourceType === 'Image';
      const body = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><circle cx="28" cy="28" r="26" fill="orange"/></svg>').toString('base64');
      page.send(...(picture
        ? ['Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/svg+xml' }], body }]
        : ['Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' }])).catch(() => {});
    }
  };
  const scale = await browser.newPage(() => {}); // first, because a page in the background isn't drawn
  page = await browser.newPage(listener);
  let best = { drawn: -1 }, picture;
  try {
    for (const domain of ['Runtime', 'Log', 'Page']) await page.send(`${domain}.enable`);
    await page.send('Page.bringToFront');
    await page.send('Fetch.enable', { patterns: [{ urlPattern: 'http*' }] });
    await page.send('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pretendChat})()` });
    await page.send('Page.navigate', { url });
    for (let second = 0; second < WATCH_SECONDS; second++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const { result } = await scale.send('Runtime.evaluate', { expression: `(${measure})(${JSON.stringify(data)})`, awaitPromise: true, returnByValue: true });
      if (result.value.drawn > best.drawn) { best = result.value; picture = data; }
    }
    const { result: page_ } = await page.send('Runtime.evaluate', { returnByValue: true, expression:
      '({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })' });
    const { width, height } = page_.value;
    if (width > SIZE.width || height > SIZE.height) problems.add(`cut off: it needs ${width}x${height}, but a new OBS source is ${SIZE.width}x${SIZE.height}`);
    if (best.drawn < 50) problems.add('blank: nothing showed up, even with people chatting');
    if (best.solid > 0.95) problems.add('covers the whole screen, so it would hide the game');
  } catch (error) {
    problems.add(`the page stopped responding (${error.message})`);
  }
  await Promise.allSettled([page.close(), scale.close()]);
  return { problems: [...problems], picture };
}

// The README's example addresses, plus no settings at all unless the tool needs a channel.
function addresses(tool) {
  const readme = path.join(tool, 'README.md');
  const examples = fs.existsSync(readme) ? [...new Set(fs.readFileSync(readme, 'utf8').match(/index\.html\?[^\s`"')<>]+/g) ?? [])] : [];
  return examples.some(a => a.includes('channel=')) ? examples : ['index.html', ...examples];
}

function toolsIn(files) {
  const names = files.length ? files.map(f => /^tools\/([^/]+)\//.exec(f.replaceAll('\\', '/'))?.[1]).filter(Boolean) : fs.readdirSync('tools');
  return [...new Set(names)].map(name => path.join('tools', name)).filter(tool => fs.existsSync(tool));
}

async function main(files) {
  const tools = toolsIn(files);
  if (!tools.length) return console.log('no overlay changed') ?? 0;
  const browser = await openBrowser();
  let broken = 0;
  try {
    for (const tool of tools) {
      if (!fs.existsSync(path.join(tool, 'index.html'))) { broken++; console.log(`BROKEN ${tool}: no index.html`); continue; }
      for (const [i, address] of addresses(tool).entries()) {
        const { problems, picture } = await look(browser, pathToFileURL(path.resolve(tool)).href + '/' + address);
        if (process.env.SCREENSHOTS && picture) fs.writeFileSync(path.join(process.env.SCREENSHOTS, `${path.basename(tool)}-${i + 1}.png`), picture, 'base64');
        if (problems.length) broken++;
        console.log(problems.length ? `BROKEN ${tool}/${address}\n  - ${problems.join('\n  - ')}` : `ok ${tool}/${address}`);
      }
    }
  } finally {
    await browser.close();
  }
  return broken ? 1 : 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => process.exit(code), error => { console.error(`could not check: ${error.message}`); process.exit(2); });
}
module.exports = { openBrowser, look, addresses, toolsIn };
