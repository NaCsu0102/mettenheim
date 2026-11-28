// Слухи Меттенхейма — анонимные слухи в Discord.
// Кнопка «Пустить слух» → окно с текстом → бот публикует слух без автора и переносит кнопку под новый слух.
// Discord шлёт сюда нажатия (Interactions Endpoint URL). JWT-проверку у функции выключить.
// Секреты: DISCORD_BOT_TOKEN (уже есть у notify), DISCORD_PUBLIC_KEY (публичный ключ приложения).
// Необязательно: RUMOR_LOG_CHANNEL_ID — закрытый канал мастеров, куда пишется, кто пустил слух.
const TOKEN = Deno.env.get('DISCORD_BOT_TOKEN') ?? '';
const PUB = Deno.env.get('DISCORD_PUBLIC_KEY') ?? '';
const GUILD = Deno.env.get('DISCORD_GUILD_ID') ?? '1467559507721982075';
const LOG = Deno.env.get('RUMOR_LOG_CHANNEL_ID') ?? '';
const API = 'https://discord.com/api/v10';
const COOLDOWN = 5 * 60 * 1000; // один слух в 5 минут с человека
const COLOR = 0xb8862f;

const hex = (s: string) => new Uint8Array((s.match(/../g) || []).map((h) => parseInt(h, 16)));
let keyP: Promise<CryptoKey> | null = null;
async function verify(req: Request, body: string) {
  const sig = req.headers.get('x-signature-ed25519'), ts = req.headers.get('x-signature-timestamp');
  if (!sig || !ts || !PUB) return false;
  keyP ??= crypto.subtle.importKey('raw', hex(PUB), { name: 'Ed25519' }, false, ['verify']);
  try { return await crypto.subtle.verify('Ed25519', await keyP, hex(sig), new TextEncoder().encode(ts + body)); }
  catch { return false; }
}

const dc = (path: string, method = 'GET', body?: unknown) => fetch(API + path, {
  method, headers: { Authorization: 'Bot ' + TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined
});
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const quiet = (content: string) => json({ type: 4, data: { content, flags: 64 } });

const BUTTON = [{ type: 1, components: [{ type: 2, style: 2, custom_id: 'rumor:new', label: 'Пустить слух', emoji: { name: '🗣️' } }] }];
const rumorMsg = (text: string) => ({
  embeds: [{ title: '🗣️ Ходят слухи...', description: text, color: COLOR, footer: { text: 'Слух · автор неизвестен' } }],
  components: BUTTON, allowed_mentions: { parse: [] }
});

const last = new Map<string, number>();

async function register() {
  const app = await (await dc('/oauth2/applications/@me')).json();
  const r = await dc(`/applications/${app.id}/guilds/${GUILD}/commands`, 'POST', {
    name: 'слухи', description: 'Поставить в этот канал кнопку «Пустить слух»',
    default_member_permissions: String(1 << 5), dm_permission: false // только с правом «Управлять сервером»
  });
  return { status: r.status, body: await r.json() };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === 'GET' && url.searchParams.get('register') === '1') return json(await register());
  if (req.method !== 'POST') return json({ ok: true, hint: 'Discord interactions endpoint' });

  const body = await req.text();
  if (!(await verify(req, body))) return new Response('bad signature', { status: 401 });
  const it = JSON.parse(body);
  if (it.type === 1) return json({ type: 1 }); // PING от Discord

  const user = it.member?.user ?? it.user ?? {};

  // /слухи — мастер ставит первую кнопку в канал
  if (it.type === 2 && it.data?.name === 'слухи') {
    const r = await dc(`/channels/${it.channel_id}/messages`, 'POST', {
      embeds: [{ title: '🗣️ Ходят слухи...', description: 'Город шепчется. Что-то услышали в таверне, на рынке или у ворот? Нажмите кнопку — и слух пойдёт по Меттенхейму без вашего имени.', color: COLOR, footer: { text: 'Слухи Меттенхейма' } }],
      components: BUTTON
    });
    return quiet(r.ok ? 'Кнопка слухов поставлена в этот канал.' : 'Не получилось написать в канал: проверьте права бота (отправка сообщений и ссылок).');
  }

  // кнопка → окно для текста
  if (it.type === 3 && it.data?.custom_id === 'rumor:new') {
    const wait = COOLDOWN - (Date.now() - (last.get(user.id) ?? 0));
    if (wait > 0) return quiet(`Город ещё переваривает ваш прошлый слух. Попробуйте через ${Math.ceil(wait / 60000)} мин.`);
    return json({ type: 9, data: {
      custom_id: 'rumor:submit', title: 'Пустить слух',
      components: [{ type: 1, components: [{ type: 4, custom_id: 'text', style: 2, label: 'Что говорят в городе?', min_length: 20, max_length: 1500, required: true, placeholder: 'Говорят, что...' }] }]
    } });
  }

  // окно отправлено → публикуем слух
  if (it.type === 5 && it.data?.custom_id === 'rumor:submit') {
    const text = String(it.data.components?.[0]?.components?.[0]?.value ?? '').trim();
    if (text.length < 20) return quiet('Слух слишком короткий.');
    const r = await dc(`/channels/${it.channel_id}/messages`, 'POST', rumorMsg(text));
    if (!r.ok) return quiet('Не получилось пустить слух — сообщите мастеру.');
    last.set(user.id, Date.now());
    // кнопка остаётся только под последним слухом
    if (it.message?.id) await dc(`/channels/${it.channel_id}/messages/${it.message.id}`, 'PATCH', { components: [] }).catch(() => {});
    if (LOG) {
      const m = await r.json();
      await dc(`/channels/${LOG}/messages`, 'POST', {
        content: `🗣️ Слух от <@${user.id}> (${user.username ?? '?'}) — https://discord.com/channels/${GUILD}/${it.channel_id}/${m.id}`,
        allowed_mentions: { parse: [] }
      }).catch(() => {});
    }
    return quiet('Слух пущен по городу. Никто не узнает, откуда он.');
  }

  return quiet('Неизвестное действие.');
});
