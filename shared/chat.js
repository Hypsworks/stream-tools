// Reads Twitch chat without a login. It can't send messages.
function parseMessage(line) {
  const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/.exec(line);
  if (!m) return null;
  const tags = Object.fromEntries((m[1] || '').split(';').map(t => [t.split('=')[0], t.slice(t.indexOf('=') + 1)]));
  return {
    id: tags.id || '',
    login: m[2],
    name: tags['display-name'] || m[2],
    text: m[3],
    color: /^#[0-9a-f]{6}$/i.test(tags.color) ? tags.color : '',
    mod: tags.mod === '1' || /(^|,)(broadcaster|moderator)\//.test(tags.badges || ''),
    emotes: tags.emotes || '', // Twitch format: id:start-end,start-end/id:start-end
  };
}

// Calls onMessage for every chat message, and reconnects if the connection drops.
function connectChat(channel, onMessage, Socket = WebSocket) {
  channel = String(channel || '').trim().toLowerCase().replace(/^#/, '');
  if (!/^\w{1,25}$/.test(channel)) throw Error('Add ?channel=your_twitch_name to the address');
  const ws = new Socket('wss://irc-ws.chat.twitch.tv:443');
  ws.onopen = () => {
    // One command per send: Twitch reads anything after CAP REQ as part of it.
    ws.send('CAP REQ :twitch.tv/tags\r\n');
    ws.send(`NICK justinfan${Math.floor(Math.random() * 90000) + 10000}\r\n`);
    ws.send(`JOIN #${channel}\r\n`);
  };
  ws.onmessage = event => {
    for (const line of String(event.data).split('\r\n')) {
      if (line.startsWith('PING')) ws.send(line.replace('PING', 'PONG') + '\r\n');
      const message = parseMessage(line);
      if (message) onMessage(message);
    }
  };
  ws.onclose = () => setTimeout(() => connectChat(channel, onMessage, Socket), 5000);
}

if (typeof module !== 'undefined') module.exports = { parseMessage, connectChat };
