// Proves the overlay check catches broken overlays and passes good ones.
// Needs a browser, so it isn't part of `npm test`. Run it with `npm run prove`.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { openBrowser, look, addresses, toolsIn } = require('./overlay.js');

const chat = pathToFileURL(path.resolve('shared/chat.js')).href;
const text = '<body style="margin:0;color:#fff;font:40px sans-serif">';
const cases = {
  'plain text': [text + 'Hello', null],
  'fades in after two seconds': [text + '<p id=a></p><script>setTimeout(() => a.textContent = "Hello", 2000)</script>', null],
  'chat box': [text + `<p id=a></p><script src="${chat}"></script><script>connectChat("demo", m => a.append(m.name + ": " + m.text))</script>`, null],
  'emote pictures': ['<script>new WebSocket("wss://x").onmessage = () => document.body.innerHTML = "<img src=https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0>"</script><body>', null],
  'nothing on screen': ['<body>', /blank/],
  'white text that never appears': [text + '<p style="opacity:0">Hello', /blank/],
  'JavaScript error': [text + 'Hello<script>missing()</script>', /JavaScript error: ReferenceError: missing/],
  'error once chat arrives': [text + `Hello<script src="${chat}"></script><script>connectChat("demo", m => m.nope.nope)</script>`, /JavaScript error: TypeError/],
  'missing file': [text + 'Hello<script src="logic.js"></script>', /could not load .*logic\.js/],
  'module that OBS blocks': [text + 'Hello<script type="module" src="./m.js"></script>', /could not load|JavaScript error/],
  'too wide': [text + '<div style="width:1200px">Hello</div>', /cut off: it needs 1200x/],
  'too tall': [text + '<div style="height:900px">Hello</div>', /cut off/],
  'solid background': ['<body style="background:#222;color:#fff">Hello', /hide the game/],
  'alert box': [text + 'Hello<script>alert("hi")</script>', /opened a alert box/],
  'stuck in a loop': [text + 'Hello<script>setTimeout(() => { for (;;); }, 500)</script>', /stopped responding/],
};

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'overlay-prove-'));
fs.writeFileSync(path.join(dir, 'm.js'), 'export {}');
let browser;
before(async () => { browser = await openBrowser(); });
after(async () => { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); });

for (const [name, [html, expected]] of Object.entries(cases)) {
  test(`${expected ? 'catches' : 'passes'}: ${name}`, async () => {
    const file = path.join(dir, 'page.html');
    fs.writeFileSync(file, '<!doctype html><meta charset="utf-8">' + html);
    const { problems } = await look(browser, pathToFileURL(file).href);
    if (expected) assert.match(problems.join('\n'), expected);
    else assert.deepEqual(problems, []);
  });
}

test('picks the right tools and addresses', () => {
  assert.deepEqual(toolsIn(['tools/countdown/logic.js', 'tools/countdown/README.md', 'tools/deleted/x.js', 'README.md']), [path.join('tools', 'countdown')]);
  assert.deepEqual(addresses('tools/countdown'), ['index.html', 'index.html?minutes=10&text=Back%20soon']);
  fs.writeFileSync(path.join(dir, 'README.md'), 'Example: `index.html?channel=demo`');
  assert.deepEqual(addresses(dir), ['index.html?channel=demo']);
});
