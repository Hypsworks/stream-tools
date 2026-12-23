# Streamer tools

Small OBS overlays. Each tool is a folder in `tools/`; copy the layout of `tools/countdown/`:

- `index.html`: the overlay. Transparent background, readable over a game, settings from the address (`?minutes=5`) with working defaults.
- `logic.js`: everything that can be tested without a browser.
- `logic.test.js`: tests for it, using `node:test`.
- `README.md`: what it does, its settings and an example address.

Rules:

- No dependencies, build step, or JavaScript modules. OBS opens these as local files, and it blocks modules there. Use plain `<script src>` and the `module.exports` line from `countdown/logic.js`.
- For Twitch chat, use `../../shared/chat.js`. It reads chat without a login and can't send.
- Names and messages come from strangers: put them on the page with `textContent`, never `innerHTML`.
- Never add passwords, tokens or keys. If a request needs one, make no changes and say why.
- It must fit OBS's default 800x600 source, and show something within a few seconds (chat tools: once people chat).
- If a tool needs a channel, the README's example address must include `channel=`.
- Run `npm test` and `npm run check` before committing. The check opens the overlay in a real browser.
