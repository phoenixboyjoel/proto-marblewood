import { createHmac, randomUUID } from 'node:crypto';

/**
 * Stands in for Twitch: sends the room what Twitch's EventSub would, signed as Twitch signs it,
 * so the room's way in for a real chat (edge/src/room.ts, `/twitch/ROOM`) can be tried before
 * there is a Twitch application. The messages have the shape of Twitch's own, from its
 * documentation; nothing here talks to Twitch.
 *
 *   npm run twitch:mock -- --room CODE --secret SECRET join
 *   npm run twitch:mock -- --room CODE --secret SECRET say "!play" --as some_viewer
 *   npm run twitch:mock -- --room CODE --secret SECRET crowd 40
 *   npm run twitch:mock -- --room CODE --secret SECRET leave
 *
 * `join` is Twitch checking that the address is ours, which joins the room to the channel;
 * `say` is one chat message; `crowd` is that many viewers asking to play; `leave` is Twitch
 * saying it will send no more. `--host` is where the room is (default localhost:8787, run with
 * `npm run room -- --var TWITCH_EVENTSUB_SECRET:SECRET`), `--channel` the made-up channel's id.
 * The secret is whatever the room was started with: for the room on Cloudflare it is the real
 * one, which is Joel's and is not kept in this repository.
 */
const args = process.argv.slice(2);
const option = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`);
  if (i < 0 || args[i + 1] === undefined) return fallback;
  return args.splice(i, 2)[1];
};
const host = option('host', 'localhost:8787');
const room = option('room', '');
const secret = option('secret', process.env.TWITCH_EVENTSUB_SECRET ?? '');
const channel = option('channel', '12826');
const as = option('as', 'mock_viewer');
const [command, value] = args;
if (!room || !secret || !command) {
  console.error('Usage: npm run twitch:mock -- --room CODE --secret SECRET join | say "TEXT" [--as LOGIN] | crowd N | leave');
  process.exit(1);
}
const address = `${host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https'}://${host}/twitch/${room}`;

const subscription = (status: string): object => ({
  id: 'f1c2a387-161a-49f9-a165-0f21d7a4e1c4',
  status,
  type: 'channel.chat.message',
  version: '1',
  cost: 0,
  condition: { broadcaster_user_id: channel, user_id: '141981764' },
  transport: { method: 'webhook', callback: address },
  created_at: new Date().toISOString(),
});

/** Send one message as Twitch would: the three headers, and the signature over id, timestamp and body. */
async function send(kind: 'webhook_callback_verification' | 'notification' | 'revocation', payload: object): Promise<Response> {
  const id = randomUUID();
  const timestamp = new Date().toISOString();
  const body = JSON.stringify(payload);
  const signature = `sha256=${createHmac('sha256', secret).update(id + timestamp + body).digest('hex')}`;
  return fetch(address, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Twitch-Eventsub-Message-Id': id,
      'Twitch-Eventsub-Message-Timestamp': timestamp,
      'Twitch-Eventsub-Message-Signature': signature,
      'Twitch-Eventsub-Message-Type': kind,
      'Twitch-Eventsub-Subscription-Type': 'channel.chat.message',
      'Twitch-Eventsub-Subscription-Version': '1',
    },
    body,
  });
}

const chat = (login: string, text: string): object => ({
  subscription: subscription('enabled'),
  event: {
    broadcaster_user_id: channel,
    broadcaster_user_login: 'mock_channel',
    broadcaster_user_name: 'Mock_Channel',
    chatter_user_id: String(100000 + [...login].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 900000, 7)),
    chatter_user_login: login.toLowerCase(),
    chatter_user_name: login,
    message_id: randomUUID(),
    message: { text, fragments: [{ type: 'text', text, cheermote: null, emote: null, mention: null }] },
    color: '#00FF7F',
    badges: [],
    message_type: 'text',
    cheer: null,
    reply: null,
    channel_points_custom_reward_id: null,
    source_broadcaster_user_id: null,
    source_broadcaster_user_login: null,
    source_broadcaster_user_name: null,
    source_message_id: null,
    source_badges: null,
  },
});

if (command === 'join') {
  const challenge = `mock-challenge-${randomUUID()}`;
  const res = await send('webhook_callback_verification', { challenge, subscription: subscription('webhook_callback_verification_pending') });
  const answer = await res.text();
  console.log(res.status === 200 && answer === challenge ? `The room answered the challenge: it takes chat from channel ${channel}.` : `Not joined: ${res.status} ${answer}`);
} else if (command === 'say') {
  const res = await send('notification', chat(as, value ?? '!play'));
  console.log(`${as}: ${value ?? '!play'}  ->  ${res.status}`);
} else if (command === 'crowd') {
  const count = Math.max(1, Math.min(1000, Number(value) || 20));
  let taken = 0;
  for (let i = 0; i < count; i++) {
    const login = `Mock_Viewer_${i + 1}`;
    // One in four sets their marble first, as some do.
    if (i % 4 === 0) await send('notification', chat(login, `!marble ${['red', 'blue', 'green', 'gold'][i % 16 >> 2]} ${['swirl', 'banded', 'speckled', 'steelie'][(i >> 4) % 4]}`));
    if ((await send('notification', chat(login, '!play'))).status === 204) taken++;
  }
  console.log(`${taken} of ${count} asked to play and were taken.`);
} else if (command === 'leave') {
  const res = await send('revocation', { subscription: subscription('authorization_revoked') });
  console.log(`Twitch will send no more: ${res.status}`);
} else {
  console.error(`No such command: ${command}`);
  process.exit(1);
}
