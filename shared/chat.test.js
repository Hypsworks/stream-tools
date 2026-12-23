const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseMessage, connectChat } = require('./chat.js');

const line = '@badges=moderator/1;color=#FF0000;display-name=Ana;id=x1;mod=1 :ana!ana@ana.tmi.twitch.tv PRIVMSG #host :hi: there';

test('reads name, text and moderator status', () => {
  const m = parseMessage(line);
  assert.deepEqual([m.id, m.name, m.text, m.color, m.mod], ['x1', 'Ana', 'hi: there', '#FF0000', true]);
});

test('ordinary viewers are not moderators, whatever they type', () => {
  assert.equal(parseMessage('@badges=;mod=0 :bob!b@b PRIVMSG #host :mod=1 moderator/1').mod, false);
  assert.equal(parseMessage('PING :tmi.twitch.tv'), null);
});

test('joins the channel, answers pings and passes messages on', () => {
  let ws; const seen = [];
  class Socket { constructor() { ws = this; this.sent = []; } send(s) { this.sent.push(s); } }
  connectChat('#Host', m => seen.push(m.text), Socket);
  ws.onopen();
  ws.onmessage({ data: `PING :tmi.twitch.tv\r\n${line}\r\n` });
  assert.equal(ws.sent[0], 'CAP REQ :twitch.tv/tags\r\n');
  assert.equal(ws.sent[2], 'JOIN #host\r\n');
  assert.equal(ws.sent[3], 'PONG :tmi.twitch.tv\r\n');
  assert.deepEqual(seen, ['hi: there']);
  assert.throws(() => connectChat('bad name\r\nJOIN #x', () => {}, Socket));
});
