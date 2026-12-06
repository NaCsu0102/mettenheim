(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('mh2:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mh2:' + k, JSON.stringify(v)); } catch {} }
};
window.MH = { $, $$, esc, store };

/* ================= ЗВУК ================= */
// звук не качается, пока его не включили: музыка весит 7 МБ
const A = (src, vol, loop = false) => { const a = new Audio(); a.preload = 'none'; a.dataset.src = src; a.volume = vol; a.loop = loop; return a; };
const arm = a => { if (!a.src && a.dataset.src) { a.src = a.dataset.src; a.load(); } return a; };
const snd = {
  music: A('assets/audio/music-box.mp3', .16, true),
  gears: A('assets/audio/gears.mp3', 0, true),
  click: A('assets/audio/click.mp3', .45),
  card: A('assets/audio/card.mp3', .5),
  dice: A('assets/audio/dice.mp3', .6)
};
let soundOn = store.get('sound', null);
const soundBtn = $('#soundBtn');
const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function play(name) {
  if (!soundOn) return;
  const a = snd[name]; try { a.currentTime = 0; a.play().catch(() => {}); } catch {}
}
function setSound(on, save = true) {
  soundOn = !!on; if (save) store.set('sound', soundOn);
  soundBtn.innerHTML = soundOn ? ICON_ON : ICON_OFF;
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  if (soundOn) { Object.values(snd).forEach(arm); const t = store.get('musicT', 0); if (t && !snd.music.currentTime) { try { snd.music.currentTime = t; } catch {} } snd.music.play().catch(() => {}); }
  else { snd.music.pause(); snd.gears.pause(); }
}
MH.play = play;
setInterval(() => { if (!snd.music.paused) store.set('musicT', snd.music.currentTime); }, 1500);
soundBtn.addEventListener('click', () => setSound(!soundOn));
if (soundOn === null) {
  const w = $('#welcome'); w.hidden = false;
  $('#wOn').onclick = () => { w.hidden = true; setSound(true); play('click'); };
  $('#wOff').onclick = () => { w.hidden = true; setSound(false); };
} else {
  setSound(false, false); soundOn = store.get('sound'); if (soundOn) Object.values(snd).forEach(arm);
  soundBtn.innerHTML = soundOn ? ICON_ON : ICON_OFF; soundBtn.setAttribute('aria-pressed', String(soundOn));
  // браузер запустит музыку только после первого касания
  const kick = () => { if (soundOn) snd.music.play().catch(() => {}); };
  addEventListener('pointerdown', kick, { once: true }); addEventListener('keydown', kick, { once: true });
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-nosnd]')) return;
  if (e.target.closest('a,button,summary,select')) play('click');
});

/* ======= шестерни по краям: крутятся вместе со страницей и звучат ======= */
const gearsImgs = $$('.machinery .l1 img, .machinery .r1 img'); // крутим только видимые шестерни
let lastY = scrollY, lastT = performance.now(), stopT, fadeI, raf = false;
function rotate() { gearsImgs.forEach((g, i) => g.style.setProperty('--rot', (scrollY * parseFloat(g.dataset.speed) + i * 17) + 'deg')); raf = false; }
function gearFade(target, ms) {
  clearInterval(fadeI); const a = snd.gears, from = a.volume, t0 = performance.now();
  fadeI = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = from + (target - from) * k; if (k >= 1) { clearInterval(fadeI); if (!target) a.pause(); } }, 16);
}
addEventListener('scroll', () => {
  if (!raf) { raf = true; requestAnimationFrame(rotate); }
  if (!soundOn) return;
  const now = performance.now(), sp = Math.min(1, Math.abs(scrollY - lastY) / Math.max(16, now - lastT) * 1.6);
  lastY = scrollY; lastT = now;
  if (sp < .02) return;
  snd.gears.playbackRate = .82 + sp * .3;
  if (snd.gears.paused) snd.gears.play().catch(() => {});
  gearFade(.12 + sp * .2, 70);
  clearTimeout(stopT); stopT = setTimeout(() => gearFade(0, 220), 140);
}, { passive: true });
rotate();

/* ================= ДОМ / ТЕМА ================= */
let house = store.get('house', 'talbot');
let houseHooks = [];
MH.onHouse = f => houseHooks.push(f);
function applyHouse(h, animate) {
  house = h === 'dorn' ? 'dorn' : 'talbot'; store.set('house', house);
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const s = $('#shift'); s.classList.remove('run'); void s.offsetWidth; s.classList.add('run');
    if (soundOn) { const g = snd.gears; g.currentTime = 0; g.volume = .35; g.playbackRate = 1; g.play().catch(() => {}); clearTimeout(stopT); stopT = setTimeout(() => gearFade(0, 300), 650); }
    setTimeout(() => setVars(), 260);
  } else setVars();
}
function setVars() {
  document.documentElement.dataset.house = house;
  $$('.house-gear').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.h === house)));
  $$('.side[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === house));
  $$('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === house)));
  const st = $('#heroStatus'); if (st) st.textContent = 'Твоя сторона: ' + M.houses[house].name;
  houseHooks.forEach(f => { try { f(house); } catch (e) { console.warn(e); } });
}
MH.house = () => house;
$$('.house-gear').forEach(b => b.addEventListener('click', () => applyHouse(b.dataset.h, true)));
setVars();

/* ================= НАВИГАЦИЯ ================= */
/* Книга: части и главы. Порядок здесь задаёт оглавление и кнопки «Назад / Дальше». */
// Раздел → пункты меню. У пункта могут быть вкладки: [id, название, [[id, вкладка], …]] — первая вкладка открывается по пункту меню.
const BOOK = [
  ['Важное', [['rules', 'Правила сервера'], ['discord', 'Правила Discord'], ['start', 'Как начать играть'],
    ['launcher', 'Лаунчер и моды'],
    ['faq', 'Частые вопросы', [['faq', 'Частые вопросы'], ['glossary', 'Словарь терминов']]]]],
  ['Меттенхейм', [['city', 'История города и Люмерит', [['city', 'Город'], ['history', 'История города'], ['lumerite', 'Люмерит']]],
    ['houses', 'Дома и фракции', [['houses', 'Дома Меттенхейма'], ['rivalry', 'Красные и Жёлтые'], ['factions', 'Фракции, счёт и ступени']]],
    ['laws', 'Городская власть и законы']]],
  ['Мировой кодекс', [['limn', 'Мифология Лимна', [['limn', 'Лимн и его боги'], ['world', 'История мира'], ['chronicle', 'Хроники'], ['faith', 'Вера'], ['map', 'Карта мира']]],
    ['noctorn', 'Нокторн', [['noctorn', 'Нокторн'], ['cursed', 'Проклятые'], ['deck', 'Безделицы']]],
    ['magic', 'Магия и иные миры', [['magic', 'Магия и заклинания'], ['inferno', 'Инферно и Короли']]],
    ['races', 'Расы', [['races', 'Расы и отношения'], ...M.peoples.map(p => ['people-' + p.id, p.name])]]]],
  ['Мануал системы', [['system', 'Ролевая система'], ['eloquence', 'Система Красноречия'], ['classes', 'Классы'], ['inventions', 'Система конструктов'], ['curses', 'Система Проклятых'], ['special', 'Особые механики']]],
  ['Древо навыков', [['tree', 'Древо навыков']]],
  ['Мануал ремесла', [['recycle', 'Переработчик'], ['craft', 'Крафт-станция'], ['cooking', 'Кулинария'], ['alchemy', 'Алхимия'], ['healing', 'Лекари и травмы'],
    ['forge', 'Ремесленник', [['forge', 'Кузнечное дело'], ['armor', 'Бронник'], ['blueprints', 'Чертежи']]],
    ['body', 'Протезирование и конструкты'], ['gathering', 'Карта ресурсов']]],
  ['Сообщество', [['news', 'Новости и события'], ['residents', 'Жители города', [['residents', 'Жители города'], ['gallery', 'Витрина артов']]], ['guilds', 'Гильдии']]]
];
const PART_NOTE = { 'Важное': 'Правила и первые шаги', 'Меттенхейм': 'Город, Дома и власть', 'Мировой кодекс': 'Мифы, Нокторн, магия, расы', 'Мануал системы': 'Кубы, классы и развитие', 'Древо навыков': 'Развитие персонажа', 'Мануал ремесла': 'Крафт, лечение и ресурсы', 'Сообщество': 'Жизнь сервера' };
const CHAPTERS = BOOK.flatMap(([part, items]) => items.flatMap(([gid, gt, subs]) => (subs || [[gid, gt]]).map(([id, t]) => ({ id, t, part, group: gid, gt }))));
const groupOf = id => { const c = CHAPTERS.find(x => x.id === id); return c ? c.group : null; };
const groupSubs = gid => { for (const [, items] of BOOK) for (const [id, , subs] of items) if (id === gid) return subs || null; return null; };
const partOf = id => { const c = CHAPTERS.find(x => x.id === id); return c ? c.part : null; };
const nav = $('#nav');
nav.innerHTML = BOOK.map(([part, ch], i) => `<div class="nav-item${i >= BOOK.length - 3 ? ' r' : ''}"><a class="nav-btn" href="#${ch[0][0]}" data-part="${part}"${ch.length > 1 ? ' aria-haspopup="true"' : ''}>${part}${ch.length > 1 ? '<i class="nav-caret" aria-hidden="true"></i>' : ''}</a>${ch.length > 1 ? `<div class="mega${ch.length > 7 ? ' two' : ''}"><div class="mega-k">${PART_NOTE[part] || part}</div><div class="mega-l">${ch.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</div></div>` : ''}</div>`).join('') + `<div class="nav-item"><a class="nav-btn nav-cta" href="#anketa" data-part="anketa">Анкета</a></div>`;
// после выбора пункта меню закрывается, пока мышь не уйдёт с раздела
$$('.nav-item', nav).forEach(it => {
  it.addEventListener('click', e => { if (e.target.closest('a')) { it.classList.add('shut'); document.activeElement?.blur?.(); } });
  it.addEventListener('mouseleave', () => it.classList.remove('shut'));
});
const tocPart = (part, ch, cur) => `<div class="rail-part${partOf(cur) === part ? ' on' : ''}"><h5>${part}</h5>${ch.map(([id, t, subs]) => {
  const inG = subs ? subs.some(x => x[0] === cur) : id === cur;
  return `<a href="#${id}"${inG ? ' aria-current="page"' : ''}>${t}</a>` + (subs && inG ? `<div class="rail-sub">${subs.map(([sid, st]) => `<a href="#${sid}"${sid === cur ? ' class="on"' : ''}>${st}</a>`).join('')}</div>` : '');
}).join('')}</div>`;
function bookTOC(cur) {
  return BOOK.map(([part, ch]) => tocPart(part, ch, cur)).join('')
    + `<div class="rail-part"><h5>Игроку</h5><a href="#anketa">Анкета персонажа</a><a href="#cabinet">Личный кабинет</a><a href="#home">Главная</a></div>`;
}
/* боковое оглавление показывает только текущий раздел — остальное в верхнем меню */
function partTOC(cur) {
  const p = BOOK.find(([part]) => part === partOf(cur)); if (!p) return bookTOC(cur);
  return tocPart(p[0], p[1], cur);
}
// мобильное оглавление
const drawer = document.createElement('div'); drawer.className = 'drawer'; drawer.hidden = true; drawer.id = 'drawer'; document.body.append(drawer);
$('#burger').setAttribute('aria-controls', 'drawer');
$('#burger').addEventListener('click', () => { const o = drawer.hidden; drawer.hidden = !o; if (o) drawer.innerHTML = `<div class="eyebrow">Оглавление</div>${bookTOC(currentRoute)}`; $('#burger').setAttribute('aria-expanded', String(o)); });
drawer.addEventListener('click', e => { if (e.target.closest('a')) { drawer.hidden = true; $('#burger').setAttribute('aria-expanded', 'false'); } });
let currentRoute = 'home';
function markNav(route) {
  const part = route === 'anketa' ? 'anketa' : (route === 'cabinet' || route === 'admin') ? 'cabinet' : partOf(route.startsWith('class-') ? 'classes' : route.startsWith('tree-') ? 'tree' : route.startsWith('rules-') ? 'rules' : route.startsWith('gallery-') ? 'gallery' : route.startsWith('chat-') ? 'chat' : route);
  $$('.nav-btn', nav).forEach(b => b.classList.toggle('current', b.dataset.part === part));
  const g = groupOf(route.startsWith('class-') ? 'classes' : route.startsWith('tree-') ? 'tree' : route) || route;
  $$('.mega a', nav).forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + g));
}

/* ---------- поиск по книге (Ctrl K) ---------- */
const searchBtn = document.createElement('button');
searchBtn.className = 'icon-btn search-btn'; searchBtn.setAttribute('aria-label', 'Поиск по сайту'); searchBtn.title = 'Поиск (Ctrl K)';
searchBtn.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8.5" cy="8.5" r="6"/><path d="m13 13 5 5"/></svg>';
$('#soundBtn').before(searchBtn);
let IDX = null;
function buildIdx() {
  const strip = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  IDX = CHAPTERS.filter(c => c.id !== 'tree').map(c => {
    let html = '';
    try { html = renderChapter(c.id); } catch {}
    if (c.id.startsWith('people-')) { const p = M.peoples.find(x => 'people-' + x.id === c.id); html += p.origins.map(o => ' ' + o.name + ' ' + o.tagline + ' ' + o.culture + ' ' + o.look.join(' ') + ' ' + o.talents.map(t => t.join(' ')).join(' ')).join(' ') + (p.footnote ? ' ' + p.footnote.title + ' ' + p.footnote.text.join(' ') : ''); }
    if (c.id === 'classes') html += M.classes.map(k => k.name + ' ' + k.text + ' ' + k.abilities.map(x => x.join(' ')).join(' ')).join(' ');
    const x = strip(html); return { c, x, xl: x.toLowerCase() };
  });
}
function openSearch() {
  if (!IDX) buildIdx();
  const w = document.createElement('div'); w.className = 'pal';
  w.innerHTML = `<div class="pal-box" role="dialog" aria-label="Поиск"><div class="pal-in"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8.5" cy="8.5" r="6"/><path d="m13 13 5 5"/></svg><input id="palQ" placeholder="Люмерит, кража, гоблины, Солл…" autocomplete="off"><kbd>Esc</kbd></div><div class="pal-res" id="palRes"></div></div>`;
  document.body.append(w);
  const q = $('#palQ', w), res = $('#palRes', w); let sel = 0, cur = [];
  const close = () => w.remove();
  w.addEventListener('click', e => { if (e.target === w) close(); });
  function run() {
    const v = q.value.trim().toLowerCase();
    if (!v) { cur = CHAPTERS.slice(0, 8).map(c => ({ c, snip: c.part })); }
    else cur = IDX.map(r => { const i = r.xl.indexOf(v), t = r.c.t.toLowerCase().includes(v); return i < 0 && !t ? null : { c: r.c, score: (t ? 100 : 0) + (i < 0 ? 0 : 50 - Math.min(49, i / 200)), snip: i < 0 ? r.c.part : '…' + esc(r.x.slice(Math.max(0, i - 50), i)) + '<mark>' + esc(r.x.slice(i, i + v.length)) + '</mark>' + esc(r.x.slice(i + v.length, i + v.length + 80)) + '…' }; }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 10);
    sel = 0;
    res.innerHTML = cur.length ? cur.map((r, i) => `<a href="#${r.c.id}" class="${i === sel ? 'on' : ''}"><small>${r.c.part}</small><b>${r.c.t}</b><span>${r.snip}</span></a>`).join('') : '<p class="muted" style="padding:16px">Ничего не найдено. Попробуй другое слово.</p>';
  }
  q.addEventListener('input', run);
  q.addEventListener('keydown', e => {
    const links = $$('a', res);
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length; links.forEach((a, i) => a.classList.toggle('on', i === sel)); links[sel]?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && links[sel]) { location.hash = links[sel].getAttribute('href'); close(); }
  });
  res.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  run(); q.focus();
}
searchBtn.addEventListener('click', openSearch);
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'л')) { e.preventDefault(); if (!$('.pal')) openSearch(); } });

/* ================= ОБЩИЕ КУСКИ ================= */
const CH_BG = { 'people-orcs': 'bg-orcs', start: 'bg-start', faq: 'bg-faq', modlist: 'bg-modlist', rules: 'bg-rules', discord: 'bg-discord', city: 'bg-city', history: 'bg-history', houses: 'bg-houses', rivalry: 'bg-houses', lumerite: 'bg-lumerite', faith: 'bg-faith', magic: 'bg-magic', world: 'bg-world', limn: 'bg-world', map: 'bg-world', cursed: 'bg-deck', deck: 'bg-deck', races: 'bg-peoples', 'people-humans': 'bg-humans', 'people-elves': 'bg-elves', 'people-dwarves': 'bg-dwarves', 'people-goblins': 'bg-goblins', 'people-infernals': 'bg-peoples', classes: 'bg-classes', system: 'bg-rules', eloquence: 'bg-houses', forge: 'bg-forge', armor: 'bg-armor', craft: 'bg-forge', recycle: 'bg-armor', alchemy: 'bg-magic', cooking: 'bg-forge', healing: 'bg-faith', body: 'bg-forge', curses: 'bg-deck', factions: 'bg-houses', inventions: 'bg-forge', gathering: 'bg-armor', blueprints: 'bg-forge', inferno: 'bg-peoples' };
const head = ({ eyebrow, title, lead, bg, crumbs }) => (bg = CH_BG[currentRoute] ? 'assets/art/' + CH_BG[currentRoute] + '.webp' : bg, crumbs = (p => p ? `<a href="#${navOf(p)[0][0]}">${p}</a>` : crumbs)(partOf(currentRoute)), `
<section class="page-head"><div class="bg" style="background-image:url('${bg || 'assets/city-bg.webp'}')"></div>
<div class="wrap reveal">${crumbs ? `<div class="crumbs"><a href="#home">Главная</a> / ${crumbs}</div>` : ''}<div class="eyebrow">${eyebrow || 'Хроники Меттенхейма'}</div><h1>${title}</h1>${lead ? `<p>${lead}</p>` : ''}</div><div class="ph-pipe" aria-hidden="true"></div></section>`);
const subnav = (items, cur) => `<nav class="subnav" aria-label="Подразделы"><div class="wrap">${items.map(([r, t]) => `<a href="#${r}" ${r === cur ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div></nav>`;
const navOf = part => (BOOK.find(([p]) => p === part) || [part, []])[1];
const CITY_NAV = navOf('Меттенхейм');
const LIMN_NAV = navOf('Лимн');
const LORE = LIMN_NAV;
const PEOPLE_NAV = navOf('Народы');
const CLS_NAV = [...navOf('Классы'), ...navOf('Механики')];
const WORK_NAV = navOf('Мастерская');
const START_NAV = navOf('Начало');
const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const charImg = (folder, g, c) => `assets/characters/${folder}/${g}-${c}.webp?v=2`;

/* ================= ГЛАВНАЯ ================= */
function pageHome() {
  const html = pageHomeRaw(), cut = html.indexOf('</section>') + 10;
  // всё ниже заставки грузится по мере прокрутки
  return html.slice(0, cut) + html.slice(cut).replace(/<img (?![^>]*loading=)/g, '<img loading="lazy" decoding="async" ');
}
function pageHomeRaw() {
  const H = M.houses;
  const portals = [
    ['city', 'Меттенхейм', 'Город двух заводов и Люмерита', 'assets/codex/city-v2.webp'],
    ['races', 'Народы', 'Люди, полуэльфы, дворфы, гоблины, орки, инферналы', 'assets/codex/peoples.webp'],
    ['classes', 'Классы', 'Пять путей и новое древо развития', 'assets/codex/arcane-v2.webp'],
    ['forge', 'Мастерская', 'Оружие и броня с обвесами', 'assets/codex/workshop-v2.webp'],
    ['rules', 'Правила', 'Сцены, бой и взаимодействие', 'assets/codex/rules.webp'],
    ['faith', 'Вера', 'Троединство, Прогресс и запретные боги', 'assets/codex/faith.webp']
  ];
  return `
<section class="hero" aria-label="Выбор стороны">
  <div class="side talbot" data-side="talbot"><div class="art"></div></div>
  <div class="hero-core"><div class="ring"><img class="gear" src="assets/gear-md.webp" alt=""><img class="logo" src="assets/logo-md.webp" alt="Хроники Меттенхейма"></div>
    <h1 class="sr-only">Хроники Меттенхейма — ролевой сервер Conan Exiles, RP 18+</h1>
    <div class="core-plate"><div class="motto">ГОРОД ПАРА, СТАЛИ И АМБИЦИЙ</div><div class="status" id="heroStatus"></div></div>
    <button type="button" class="hero-scroll" id="heroScroll" aria-label="Листай вниз — к разделам сайта"><span>Листай вниз</span><i aria-hidden="true"></i></button></div>
  <div class="side dorn" data-side="dorn"><div class="art"></div></div>
  <div class="hero-fx" id="fxMount">${window.Cabinet && window.Cabinet.fxHTML ? window.Cabinet.fxHTML(0, 0) : ''}</div>
</section>

<div class="pipe-run hero-run" aria-hidden="false"><span class="pr-pipe"></span><i class="pr-joint a"></i><i class="pr-joint b"><img class="pr-valve" src="assets/pipes/valve.webp" alt=""></i><i class="pr-steam"></i>
  <div class="engine-plate"><span class="eng-dot"></span><b>Conan Exiles</b><span class="eng-ue">Unreal Engine 5</span></div></div>

<section class="section tight hub-sec"><div class="wrap"><div class="hub panel">
  <div class="hub-main"><div class="eyebrow">Добро пожаловать</div><h2>Меттенхейм ждёт</h2>
  <p>Ролевой сервер Conan Exiles в авторском мире фэнтези-стимпанка — о городе пара, стали и Люмерита. Два Дома спорят о будущем: Талбот хочет убрать людей от котлов и открыть знания всему Лимну, Дорн — удержать технологии в руках города и защитить его. Правды нет ни у одного, а своя цена есть у обоих. А за стенами расползается Гниль. Придумай персонажа, выбери сторону и напиши квенту — мастера прочитают её и впустят тебя в город.</p>
  ${launcherBtn()}
  <div class="welcome-btns"><a class="btn" href="#anketa">Создать персонажа</a><a class="btn ghost" href="#start">Как начать играть</a><a class="btn ghost" href="#city">О городе</a></div>
  <p class="city-line" id="statsMount"></p></div>
  <div class="hub-side"><div id="commMount"></div><div class="community hub-links">
        <a href="https://wargm.ru/server/61449" target="_blank" rel="noopener"><img src="assets/community/wargm-3d.webp" alt=""><span><strong>WARGM</strong><small>Поддержать голосом</small></span></a>
        <a href="https://boosty.to/riverside" target="_blank" rel="noopener"><img src="assets/community/boosty-3d.webp" alt=""><span><strong>BOOSTY</strong><small>Поддержать проект</small></span></a>
        <a href="https://wargm.ru/server/61449/connect" target="_blank" rel="noopener"><img src="assets/community/connect-3d.webp" alt=""><span><strong>ПОДКЛЮЧИТЬСЯ</strong><small>145.239.130.3:7790</small></span></a>
      </div></div>
</div></div></section>




<section class="section tight ev-sec"><div class="wrap" id="evMount"></div></section>

<section class="section tight"><div class="wrap">
  <div class="sec-head"><div class="eyebrow">Путеводитель</div><h2>Куда дальше</h2></div>
  <div class="grid3">${portals.map(([r, t, d, img]) => `<a class="link-card" href="#${r}"><div class="bg" style="background-image:url('${img}')"></div><div class="eyebrow">Раздел</div><h3>${t}</h3><p>${d}</p></a>`).join('')}</div>
</div></section>

<section class="section tight sides-sec"><div class="wrap">
  <div class="sec-head"><div class="eyebrow">Выбери свою сторону</div><h2>Два завода, два будущих</h2><p>Принадлежность к Дому отражает взгляды и интересы персонажа. Жёлтые и Красные — не светлая и тёмная сторона, а два ответа на вопрос, кому должен служить прогресс. Талботы честны по договору, но правила у них сильнее милосердия. Дорны гибки и держат людей на работе, но давят и переигрывают слово. <a href="#rivalry">Свет и тень обоих Домов →</a></p></div>
  <div class="houses">${['talbot', 'dorn'].map(k => `<article class="panel house-card ${k === house ? 'lit' : ''}" data-hcard="${k}"><img src="${H[k].img}" alt="">${H[k].crest ? `<img class="hc-crest" src="${H[k].crest}" alt="Герб: ${H[k].name}" loading="lazy">` : ''}<div><div class="eyebrow ${k[0]}">${H[k].side}</div><h3>${H[k].name}</h3><p>${H[k].head}</p>${ul(H[k].points)}<p style="margin-top:14px"><button class="btn small" data-pick="${k}" aria-pressed="false">Выбрать ${k === 'talbot' ? 'Жёлтых' : 'Красных'}</button></p></div></article>`).join('')}</div>
</div></section>

<section class="section tight live-sec"><div class="wrap" id="liveMount"></div></section>



<section class="section tight"><div class="wrap">
  <div class="sec-head"><div class="eyebrow">Механизм случая</div><h2>Кубики игрока</h2></div>
  ${diceHTML()}
</div></section>`;
}
// выбор печати инфернала: огненные горят, ледяные в инее, по нажатию — карточка Дома
function sealsHTML(list, K, chaos) {
  const fx = `<i class="seal-fx" aria-hidden="true">${'<s></s>'.repeat(9)}</i>`;
  return `<label>Выбор печати</label><p class="muted seal-hint">Нажми на печать, чтобы выбрать Дом и узнать, чем питается его инфернал.</p>
  <div class="seals s-${chaos}" role="group" aria-label="Выбор печати">${list.map(k => `<button type="button" class="iseal" data-ik="${k.id}" aria-pressed="${k.id === K.id}"><span class="seal-pic">${fx}<img src="assets/seals/${k.id}.webp?v=2" alt="" width="92" height="92"></span><b>Дом ${k.gen}</b><small>${k.sin}</small></button>`).join('')}</div>
  <article class="seal-card s-${chaos}" aria-live="polite"><img src="assets/seals/${K.id}.webp?v=2" alt="" width="104" height="104">
    <div><h3>Дом ${K.gen}</h3><p class="seal-king">${K.name}, ${K.title.charAt(0).toLowerCase() + K.title.slice(1)}. Грех: ${K.sin.toLowerCase()}</p><p>${K.text}</p></div>
    <dl><div class="feed"><dt>Чем питается инфернал</dt><dd>${K.feed}</dd></div><div><dt>Дар Дома: ${K.gift[0]}</dt><dd>${K.gift[1]}</dd></div><div><dt>Клеймо</dt><dd>${K.brand}</dd></div></dl>
    <a href="#inferno-${K.id}">Подробнее о Доме и голоде</a></article>`;
}
function pageAnketa() {
  return head({ eyebrow: 'Анкета игрока', title: 'Создать персонажа', lead: 'Выбери сторону, народ, класс и предысторию, напиши квенту. Черновик сохраняется в этом браузере, а когда всё готово — отправь его мастерам через личный кабинет.', bg: 'assets/codex/history.webp', crumbs: 'Анкета' }) + `
<section class="content anketa-page" id="builder"><div class="wrap">
  <div class="app-banner" id="aBanner"><img id="aBannerImg" alt=""><div class="shade"></div><div class="cap"><span id="aBannerSide"></span><strong id="aBannerName"></strong></div></div>
  ${launcherBar('Он скачает моды и подключит к серверу. Моды весят около 50 ГБ, поэтому поставь его заранее, пока мастера читают квенту.')}
  <div class="sec-head" style="margin-top:34px"><div class="eyebrow">Досье</div><h2>Собери персонажа</h2><p>Выбранный Дом переносится в анкету, черновик сохраняется в этом браузере. Когда всё готово — войди в личный кабинет через Discord и отправь квенту мастерам: решение придёт в кабинет и в личку.</p></div>
  <form id="aForm" class="app-form" autocomplete="off">
    <div class="ornament"><span></span><b>ДОСЬЕ ПЕРСОНАЖА</b><span></span></div>
    <div class="app-layout">
      <div class="app-fields">
        <div class="ftitle"><span>◈</span><div><small>ФОТОГРАФИЯ</small><strong>Портрет персонажа</strong></div></div>
        <div class="portrait"><div class="pframe" id="pFrame"><img id="pImg" alt="Загруженный портрет" hidden><div class="pempty" id="pEmpty"><span>CM</span><b>ИЗОБРАЖЕНИЕ<br>ОТСУТСТВУЕТ</b></div></div>
          <div class="pbtns"><input id="pFile" type="file" accept="image/png,image/jpeg,image/webp" hidden><button type="button" class="btn small" id="pPick">Загрузить портрет</button><button type="button" class="btn small ghost" id="pDel" hidden>Удалить</button><p class="phint">Вертикальный кадр 3:4, лицо ближе к верху. PNG, JPG или WEBP.</p></div></div>
        <label class="check"><input type="checkbox" id="fConsent" name="consent"> <span>Согласие на обработку личных данных · <a href="#privacy" target="_blank">политика</a></span></label>
        <label class="check"><input type="checkbox" id="fRules" name="rules"> Я прочитал(а) лор и правила</label>

        <div class="ftitle"><span>01</span><div><small>ИГРОК</small><strong>Кто стоит за персонажем</strong></div></div>
        <div class="fgrid">
          <div class="field"><label for="fPlayer">Ваше имя</label><input type="text" id="fPlayer" name="player"></div>
          <div class="field"><label for="fPlayerAge">Ваш возраст</label><input type="number" id="fPlayerAge" name="playerAge" min="18"></div>
          <div class="field"><label for="fDiscord">ID Discord</label><input type="text" id="fDiscord" name="discord"></div>
          <div class="field"><label for="fHouse">Сторона</label><select id="fHouse" name="house"><option value="talbot">Талбот · Жёлтые</option><option value="dorn">Дорн · Красные</option></select></div>
        </div>
        <p class="note" style="margin:12px 0 0"><strong>Какую сторону выбрать?</strong> Обе правы и обе платят свою цену: у Дорна договорятся, но могут переиграть слово, у Талбота не обманут, но и навстречу не пойдут. Подробнее — <a href="#rivalry" target="_blank">Красные и Жёлтые</a> и <a href="#houses" target="_blank">Дома Меттенхейма</a>.</p>

        <div class="ftitle"><span>02</span><div><small>ПЕРСОНАЖ</small><strong>Основные данные</strong></div></div>
        <div class="fgrid">
          <div class="field"><label for="fName">Имя персонажа</label><input type="text" id="fName" name="name"></div>
          <div class="field"><label for="fAge">Возраст персонажа</label><input type="number" id="fAge" name="age" min="1"></div>
          <div class="field full"><label>Пол</label><div class="chips" id="bGender"></div></div>
          <div class="field full"><label>Раса</label><div class="chips" id="bPeople"></div></div>
          <div class="field full"><label>Происхождение</label><div class="chips" id="bOrigin"></div><div class="onote" id="bOriginNote"></div></div>
          <div class="field full" id="bSeal" hidden></div>
          <div class="field full"><label>Класс</label><div class="chips" id="bClass"></div></div>
          <div class="field full"><label for="fProf">Профессия</label><select id="fProf" name="prof"><option>Нет</option><option>Алхимия</option><option>Повар</option><option>Лекарь</option><option>Кузнец</option><option>Бронник</option></select></div>
        </div>

        <div class="ftitle"><span>03</span><div><small>ПРЕДЫСТОРИЯ</small><strong>Откуда он пришёл</strong></div></div>
        <span class="mono bg-count" id="bgCount"></span>
        <div class="bg-grid" id="bBg"></div>
        <div class="bg-pick"><img id="bBgImg" alt=""><div><strong id="bBgTitle"></strong><p id="bBgText"></p></div></div>

        <div class="ftitle"><span>04</span><div><small>АРХЕТИП</small><strong>Уникальность</strong></div></div>
        <div class="chips" id="bUnique"></div>
        <div class="onote" id="bUniqueNote" hidden><strong>КОНСТРУКТ</strong><p>Конструкты — существа, перенёсшие собственный разум в искусственно созданное тело. Внутри оболочки сохраняются личность, память и сознание прежнего существа.</p></div>
        <div id="bCurse" hidden><div class="slot-box" data-slot="curse"></div><div class="onote curse"><strong>ПРОКЛЯТИЕ — НЕ ДАР</strong><p>${M.curseNote}</p></div><div class="chips" id="bCurseKind" style="margin-top:10px"></div><div class="bg-pick curse-pick"><img id="bCurseImg" alt=""><div><strong id="bCurseTitle"></strong><p id="bCurseText"></p></div></div></div>

        <div class="ftitle"><span>05</span><div><small>ХАРАКТЕР</small><strong>То, что делает его живым</strong></div></div>
        <div class="fgrid">
          <div class="field full"><span class="ctrl-label">Образованность</span><input type="hidden" id="fEdu" name="edu"><div class="chips" id="bEdu" role="group" aria-label="Образованность"></div><p class="muted edu-note" id="bEduNote"></p></div>
          <div class="field full"><label for="fFaith">Вера</label><select id="fFaith" name="faith"><option>Троединство · Тарн</option><option>Троединство · Солл</option><option>Троединство · Морн</option><option>Вера в Прогресс</option><option>Старая вера (тайно)</option><option>Культист</option><option>Вера в Камень (дворфы)</option><option>Вера в Инфернальных Королей (инферналы)</option><option>Нет веры</option><option>Другое</option></select></div>
          <div class="field full"><label for="fTraits">Особенности</label><textarea id="fTraits" name="traits" style="min-height:90px"></textarea></div>
          <div class="field full"><label for="fFears">Слабости и страхи</label><textarea id="fFears" name="fears" style="min-height:90px"></textarea></div>
          <div class="field full"><label for="fGoal">Цель и мотивации</label><textarea id="fGoal" name="goal" style="min-height:90px"></textarea></div>
          <div class="field full"><label for="fBio">Биография персонажа</label><textarea id="fBio" name="bio" style="min-height:220px" placeholder="Квента — от 1500 знаков: откуда персонаж, что с ним случилось и зачем он в Меттенхейме"></textarea></div>
        </div>
      </div>

      <aside class="app-preview"><div class="sticky">
        <div class="ftitle"><span>◈</span><div><small>ЛИЧНОЕ ДЕЛО</small><strong>Карточка персонажа</strong></div></div>
        <div class="stage"><img class="flag" id="bFlag" alt=""><img class="ring-gear" src="assets/gear-md.webp" alt=""><div class="floor"></div><img class="fig" id="bFig" alt=""></div>
        <div class="panel dossier" id="bDossier"></div>
      </div></aside>
    </div>
    <div class="seal"><span>CM</span><p>Тема анкеты связана с выбранным Домом.<br><small>Сменить сторону можно в любой момент.</small></p></div>
    <div class="form-actions"><button type="submit" class="btn">Сохранить анкету →</button><button type="button" class="btn ghost" id="bCopy">Скопировать для Discord</button><button type="button" class="btn ghost" id="bCab">Отправить в кабинет</button><span class="toast" id="bToast" role="status"></span></div>
    <textarea id="bExport" hidden readonly style="margin-top:12px;min-height:200px"></textarea>
    <div id="bStatus" style="margin-top:18px"></div>
  </form>
</div></section>`;
}
function mountAnketa() {
  setVars();
  MH.onHouse(hcards);
  mountBuilder();
}
function diceHTML() {
  const img = n => n === 20 || n === 100 ? n : 5;
  return `<div class="dice" data-dice>${[4, 6, 20, 100].map(n => `<button class="die" data-die="${n}" data-nosnd><img src="assets/d${img(n)}-gear.webp" alt=""><span>БРОСИТЬ D${n}</span></button>`).join('')}<div class="roll-out panel"><div><small>РЕЗУЛЬТАТ</small><b data-roll>—</b><small data-rollinfo>&nbsp;</small></div></div></div>
  <div class="roulette panel"><div><div class="eyebrow">Рулетка удачи · 1d100</div><p class="muted" style="margin:4px 0 0;font-size:14px">Сначала выбери, потом бросай. Угадал — исход в твою пользу.</p></div><div class="ru-btns"><button class="btn ghost" data-ru="hi">Больше 50</button><button class="btn ghost" data-ru="lo">Меньше 50</button></div><b class="ru-out" data-ruout>—</b></div>`;
}
function mountDice(root) {
  $$('[data-ru]', root).forEach(b => b.addEventListener('click', () => {
    const r = 1 + Math.floor(Math.random() * 100), hi = b.dataset.ru === 'hi', win = r === 50 ? false : hi ? r > 50 : r < 50;
    play('dice'); $('[data-ruout]', root).innerHTML = `${r} · <span class="${win ? 'up' : 'down'}">${win ? 'угадал' : 'мимо'}</span>`;
  }));
  $$('[data-die]', root).forEach(b => b.addEventListener('click', () => {
    const n = +b.dataset.die, r = 1 + Math.floor(Math.random() * n);
    play('dice'); b.classList.remove('rolling'); void b.offsetWidth; b.classList.add('rolling');
    const out = $('[data-roll]', root), info = $('[data-rollinfo]', root);
    let k = 0; const t = setInterval(() => { out.textContent = 1 + Math.floor(Math.random() * n); if (++k > 10) { clearInterval(t); out.textContent = r; info.textContent = `D${n}${n === 20 && r === 20 ? ' · КРИТ!' : n === 20 && r === 1 ? ' · ПРОВАЛ' : ''}`; } }, 60);
  }));
}

function mountHome() {
  // выбор стороны
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => { if (b.dataset.pick !== house) applyHouse(b.dataset.pick, true); }));
  $$('.side[data-side]').forEach(b => b.addEventListener('click', e => { if (e.target.closest('a,button')) return; if (b.dataset.side !== house) applyHouse(b.dataset.side, true); }));
  setVars();
  MH.onHouse(hcards);
  hcards();
  mountStats();
  mountDice($('[data-dice]').parentElement);
}
/* ---------- счётчики города на главной ---------- */
async function mountStats() {
  const el = $('#statsMount'); if (!el) return;
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
  const paint = v => {
    const parts = [];
    if (v.residents > 0) parts.push(`в городе <b>${v.residents}</b> ${plural(v.residents, 'житель', 'жителя', 'жителей')}`);
    if (v.quents > 0) parts.push(`подано <b>${v.quents}</b> ${plural(v.quents, 'квента', 'квенты', 'квент')}`);
    if (v.guilds > 0) parts.push(`<b>${v.guilds}</b> ${plural(v.guilds, 'гильдия', 'гильдии', 'гильдий')}`);
    el.innerHTML = parts.length ? parts.join(' <i>·</i> ') : 'Город ждёт первых жителей — <a href="#anketa">стань первым</a>';
  };
  const v = { residents: 0, quents: 0, guilds: 0 };
  paint(v);
  const cab = window.Cabinet; if (!cab || !cab.liveSite || !cab.liveSite()) return;
  try {
    const c = await cab.client();
    const st = await c.rpc('site_stats');
    if (!st.error && st.data && st.data[0]) Object.assign(v, st.data[0]);
    else {
      const [rs, gl] = await Promise.all([c.rpc('residents'), c.rpc('guild_list')]);
      if (!rs.error) v.residents = (rs.data || []).length;
      if (!gl.error) v.guilds = (gl.data || []).filter(g => g.status !== 'archived').length;
    }
    if (el.isConnected) paint(v);
  } catch (_) {}
}
/* ---------- лица Домов: жители Жёлтых и Красных на главной ---------- */
// образцы, пока на стороне мало принятых персонажей
const FACE_DEMO = {
  talbot: [['Эльза Вермеер', 'humans', 'mett', 'engineer', 'female', 'Мастер протезов, верит в машины для всех'], ['Корвин Хальд', 'dwarves', 'dwarf', 'fighter', 'male', 'Бригадир охраны цехов'], ['Лиара Тенн', 'elves', 'high', 'mage', 'female', 'Ткёт плетения у люмеритовых котлов'], ['Ансельм Грей', 'humans', 'west', 'shooter', 'male', 'Стрелок заводского дозора']],
  dorn: [['Брандт Кессель', 'humans', 'east', 'fighter', 'male', 'Литейщик и кулачный боец'], ['Вира Сольт', 'infernals', 'fire', 'mage', 'female', 'Огненная кровь, служит Дому за долг'], ['Кассиан Мор', 'elves', 'dark', 'rogue', 'male', 'Тень на складах оружия'], ['Ингрид Штоль', 'dwarves', 'dwarf', 'engineer', 'female', 'Мастер стволов и затворов']]
};
MH.faceDemo = () => FACE_DEMO;
async function mountFaces() {
  const el = $('#facesMount'); if (!el) return;
  const H = M.houses;
  const card = (r, demo) => {
    const p = M.peoples.find(x => x.id === r.p) || {}, o = (p.origins || []).find(x => x.id === r.o) || {}, cl = M.classes.find(x => x.id === r.c) || {};
    const fig = r.portrait_url || (o.folder && r.c ? charImg(o.folder, r.g === 'male' ? 'male' : 'female', r.c) : '');
    const inner = `<div class="fc-pic">${fig ? `<img src="${esc(fig)}" alt="" loading="lazy">` : ''}${demo ? '<span class="fc-demo">образец</span>' : `<span class="fc-num">№${String(r.number || 0).padStart(3, '0')}</span>`}</div>
      <div class="fc-info"><b>${esc(r.name || 'Без имени')}</b><small>${esc([o.name || p.name, cl.name].filter(Boolean).join(' · '))}</small>${r.line ? `<p>${esc(r.line)}</p>` : ''}</div>`;
    const hk = (r.house || 'talbot') === 'dorn' ? 'dorn' : 'talbot';
    const flag = `<span class="fc-gem h-${hk}" title="${esc(H[hk].name)}" aria-label="${esc(H[hk].name)}"></span><span class="fc-stamp">Принят Советом</span>`;
    return demo ? `<div class="fc-card demo h-${hk}">${flag}${inner}</div>` : `<a class="fc-card h-${hk}" href="#hero-${r.number}">${flag}${inner}</a>`;
  };
  const SHOW = 8;
  const count = (rs, k) => (rs || []).filter(r => (r.house || 'talbot') === k).length;
  const word = n => n % 10 === 1 && n % 100 !== 11 ? 'житель' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'жителя' : 'жителей';
  const paint = rs => {
    const real = (rs || []).slice(-SHOW).reverse();
    // образцы по очереди от двух Домов, пока принятых мало
    const mix = []; for (let i = 0; i < 4; i++) mix.push(['talbot', FACE_DEMO.talbot[i]], ['dorn', FACE_DEMO.dorn[i]]);
    const demo = mix.slice(0, Math.max(0, SHOW - real.length)).map(([house, [name, p, o, c, g, line]]) => ({ name, p, o, c, g, line, house }));
    const t = count(rs, 'talbot'), d = count(rs, 'dorn');
    el.innerHTML = `<div class="sec-head"><div class="eyebrow">Реестр Совета</div><h2>Лица Меттенхейма</h2><p>Досье жителей, чьи квенты принял Совет. Новые карточки появляются здесь сами.</p></div>
    <div class="face-grid face-all">${real.map(r => card(r, false)).join('')}${demo.map(r => card(r, true)).join('')}</div>
    <footer class="face-foot face-foot-all"><span class="muted">${t + d ? `В картотеке ${t + d} ${word(t + d)}` : 'Картотека ждёт первых жителей'}</span>
      <a class="btn small" href="#anketa">Завести досье</a><a class="hlink" href="#residents">Все жители →</a></footer>`;
    $$('[data-face-pick]', el).forEach(b => b.addEventListener('click', () => { if (b.dataset.facePick !== house) applyHouse(b.dataset.facePick, true); }));
  };
  paint(null);
  try { const rs = window.Cabinet && window.Cabinet.residentsData ? await window.Cabinet.residentsData() : null; if (rs && rs.length && el.isConnected) paint(rs); } catch (_) {}
}
function hcards() { $$('[data-hcard]').forEach(c => c.classList.toggle('lit', c.dataset.hcard === house)); }

/* ---------- мастерская персонажа ---------- */
function mountBuilder() {
  const st = Object.assign({ g: 'female', p: 'humans', o: 'mett', c: 'engineer', bg: 'factory', u: 'none', cu: 'doppler' }, store.get('anketa', {}));
  const people = () => M.peoples.find(p => p.id === st.p) || M.peoples[0];
  const origin = () => people().origins.find(o => o.id === st.o) || people().origins[0];
  const cls = () => M.classes.find(c => c.id === st.c) || M.classes[0];
  const chip = (attr, val, label, cur, img) => `<button type="button" class="chip" data-${attr}="${val}" aria-pressed="${val === cur}">${img ? `<img src="${img}" alt="">` : ''}${label}</button>`;
  const form = $('#aForm'), F = form.elements;
  const FIELDS = ['player', 'playerAge', 'discord', 'name', 'age', 'prof', 'edu', 'faith', 'traits', 'fears', 'goal', 'bio'];
  FIELDS.forEach(k => { if (st[k] != null && F[k]) F[k].value = st[k]; });
  F.consent.checked = !!st.consent; F.rules.checked = !!st.rules;
  F.house.value = house;
  // портрет
  const portrait = store.get('portrait', null);
  const showP = src => { $('#pImg').hidden = !src; $('#pEmpty').hidden = !!src; $('#pDel').hidden = !src; if (src) $('#pImg').src = src; };
  showP(portrait);
  $('#pPick').onclick = () => $('#pFile').click();
  $('#pFile').onchange = () => {
    const f = $('#pFile').files[0]; $('#pFile').value = ''; if (!f) return;
    window.MHCrop(f, { aspect: 3 / 4, w: 480, title: 'Кадр портрета персонажа' }).then(c => {
      if (!c) return; const url = c.toDataURL('image/jpeg', .84); store.set('portrait', url); showP(url);
    });
  };
  $('#pDel').onclick = () => { store.set('portrait', null); showP(null); };

  const isInf = () => !!people().infernal;
  const bgAllowed = b => isInf() ? !!b.infernal : !b.infernal && (!b.only || b.only.includes(origin().id));
  function banner() {
    const H = M.houses[house];
    $('#aBannerImg').src = H.banner; $('#aBannerSide').textContent = house === 'dorn' ? 'КРАСНАЯ СТОРОНА' : 'ЖЁЛТАЯ СТОРОНА'; $('#aBannerName').textContent = H.name.toUpperCase();
    F.house.value = house;
    const fl = $('#bFlag');
    if (!fl.getAttribute('src')) fl.src = H.flag;
    else if (!fl.src.endsWith(H.flag)) { fl.classList.add('out'); setTimeout(() => { fl.src = H.flag; fl.classList.remove('out'); }, 280); }
  }
  function draw(swap) {
    if (!people().origins.some(o => o.id === st.o)) st.o = people().origins[0].id;
    if (!bgAllowed(M.backgrounds.find(b => b.id === st.bg) || {})) st.bg = isInf() ? 'renegade' : 'military';
    if (isInf()) st.u = 'none';
    $('#bGender').innerHTML = chip('g', 'female', 'Женский', st.g) + chip('g', 'male', 'Мужской', st.g);
    $('#bPeople').innerHTML = M.peoples.map(p => chip('p', p.id, ({ humans: 'Человек', elves: 'Полуэльф', dwarves: 'Дворф', goblins: 'Гоблин', orcs: 'Орк', infernals: 'Инфернал' })[p.id] || p.name, st.p, p.emblem)).join('');
    $('#bOrigin').innerHTML = people().origins.map(o => chip('o', o.id, o.name, st.o)).join('');
    $('#bOriginNote').innerHTML = `${st.p === 'goblins' || st.p === 'orcs' ? `<div class="slot-box" data-slot="${st.p === 'orcs' ? 'orc' : 'goblin'}" style="margin-bottom:12px"></div>` : ''}<strong>${origin().name}</strong><p>${origin().tagline} ${origin().culture.split('. ').slice(0, 2).join('. ')}.</p>`;
    $('#bClass').innerHTML = M.classes.map(c => chip('c', c.id, c.name, st.c, c.emblem)).join('');
    const chaos = origin().id === 'ice' ? 'ice' : 'fire', KS = M.kings.filter(k => k.chaos === chaos);
    if (isInf() && !KS.some(k => k.id === st.ik)) st.ik = KS[0].id;
    const KK = M.kings.find(k => k.id === st.ik);
    // печати перерисовываются только при смене выбора, иначе огонь дёргался бы при вводе текста
    const sealBox = $('#bSeal'), sealKey = isInf() ? chaos + st.ik : '';
    sealBox.hidden = !isInf();
    if (sealBox.dataset.key !== sealKey) { sealBox.dataset.key = sealKey; sealBox.innerHTML = isInf() ? sealsHTML(KS, KK, chaos) : ''; }
    $('#bUnique').innerHTML = isInf() ? `<div class="note" style="margin:0 0 12px"><strong>Инфернал уже уникален.</strong> Проклятие и Конструкт ему недоступны, а предыстория — только Отступник или Шпион.</div><div class="slot-box" data-slot="infernal"></div><p class="muted">${KK ? `Печать: Дом ${KK.gen}. ` : ""}Сменить её можно выше, под происхождением.</p>` : chip('u', 'none', 'Нет', st.u) + chip('u', 'curse', 'Проклятие', st.u, 'assets/emblems/possessed.webp') + chip('u', 'construct', 'Конструкт', st.u, 'assets/emblems/construct.webp');
    $('#bUniqueNote').hidden = st.u !== 'construct';
    const curse = M.curses.find(x => x.id === st.cu) || M.curses[0];
    $('#bCurse').hidden = st.u !== 'curse';
    $('#bCurseKind').innerHTML = M.curses.map(x => chip('cu', x.id, x.name, st.cu, x.emblem)).join('');
    $('#bCurseImg').src = curse.emblem; $('#bCurseTitle').textContent = curse.name; $('#bCurseText').textContent = curse.text;
    const uEmb = isInf() ? 'assets/emblems/infernal.webp' : st.u === 'construct' ? 'assets/emblems/construct.webp' : st.u === 'curse' ? curse.emblem : '';
    const uName = isInf() ? 'Инфернал · ' + origin().name + (KK ? ' · Дом ' + KK.gen : '') : st.u === 'construct' ? 'Конструкт' : st.u === 'curse' ? 'Проклятие · ' + curse.name : '';
    const list = M.backgrounds.filter(bgAllowed);
    $('#bBg').innerHTML = list.map(b => `<button type="button" class="bg-card" data-bg="${b.id}" aria-pressed="${b.id === st.bg}"><img src="${b.img}" alt="" loading="lazy"><span>${b.name}</span></button>`).join('');
    const bgo = M.backgrounds.find(b => b.id === st.bg); $('#bBgTitle').textContent = bgo ? bgo.name : ''; if (bgo) $('#bBgImg').src = bgo.img;
    const eduOk = (bgo && bgo.edu) || M.education.map(e => e[0]);
    $('#bBgText').innerHTML = bgo ? `${esc(bgo.text)}<span class="edu-tag">Образованность: ${M.education.filter(e => eduOk.includes(e[0])).map(e => e[1]).join(' · ')}</span>` : '';
    let eduCur = (M.education.find(e => e[1] === F.edu.value) || [])[0];
    if (!eduOk.includes(eduCur)) { eduCur = eduOk.includes('life') ? 'life' : eduOk[0]; F.edu.value = M.education.find(e => e[0] === eduCur)[1]; }
    $('#bEdu').innerHTML = M.education.map(([id, label]) => { const ok = eduOk.includes(id); return `<button type="button" class="chip${ok ? '' : ' locked'}" data-edu="${id}" aria-pressed="${id === eduCur}" ${ok ? '' : `disabled title="Недоступно для предыстории «${bgo ? bgo.name : ''}»"`}>${ok ? '' : '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg>'}${label}</button>`; }).join('');
    $('#bEduNote').textContent = (M.education.find(e => e[0] === eduCur) || [])[2] || '';
    $('#bgCount').textContent = `Выбрано: ${list.findIndex(b => b.id === st.bg) + 1} из ${list.length}`;
    const o = origin(), c = cls(), H = M.houses[house];
    const src = charImg(o.folder, st.g, c.id), fig = $('#bFig');
    if (fig.getAttribute('src') !== src) {
      if (swap) { fig.classList.add('out'); setTimeout(() => { fig.src = src; fig.onload = () => fig.classList.remove('out'); }, 200); } else fig.src = src;
      fig.alt = `${o.name}, ${c.name}`;
    }
    const nm = F.name.value.trim() || 'Персонаж', age = F.age.value;
    $('#bDossier').innerHTML = `<small class="eyebrow">ЛИЧНОЕ ДЕЛО · ${H.side.toUpperCase()}</small><h3>${esc(nm)}</h3>
      <div class="meta">${[age ? age + ' лет' : '', st.g === 'female' ? 'Женщина' : 'Мужчина', c.name].filter(Boolean).join(' · ')}</div>
      <p class="row">${people().name} · ${o.name}</p><p class="row">Профессия · ${esc(F.prof.value)}</p>${uName ? `<p class="row hl">${uName}</p>` : ''}
      <div class="emblems"><figure><img src="${o.emblem}" alt="">РАСА</figure><figure><img src="${c.emblem}" alt="">КЛАСС</figure><figure class="${uEmb ? '' : 'empty'}">${uEmb ? `<img src="${uEmb}" alt="">` : '<i></i>'}УНИКАЛЬНОСТЬ</figure></div>`;
  }
  function save() { const d = { ...st, consent: F.consent.checked, rules: F.rules.checked }; FIELDS.forEach(k => d[k] = F[k].value); store.set('anketa', d); }
  form.addEventListener('click', e => {
    const b = e.target.closest('.chip[data-g],.chip[data-p],.chip[data-o],.chip[data-c],.chip[data-u],.chip[data-cu],.iseal[data-ik]'); if (!b) return;
    for (const k of ['g', 'p', 'o', 'c', 'u', 'cu', 'ik']) if (b.dataset[k]) st[k] = b.dataset[k];
    if (b.dataset.p) st.o = people().origins[0].id;
    play('card'); draw(true); save(); window.Cabinet && window.Cabinet.fillSlots($('#aForm'));
    if (b.dataset.ik) { const n = $(`.iseal[data-ik="${b.dataset.ik}"]`); n && n.focus({ preventScroll: true }); $('.seal-card').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  });
  $('#bBg').addEventListener('click', e => { const b = e.target.closest('[data-bg]'); if (!b) return; st.bg = b.dataset.bg; draw(); save(); });
  $('#bEdu').addEventListener('click', e => { const b = e.target.closest('[data-edu]'); if (!b || b.disabled) return; F.edu.value = M.education.find(x => x[0] === b.dataset.edu)[1]; play('click'); draw(); save(); });
  F.house.addEventListener('change', () => applyHouse(F.house.value, true));
  form.addEventListener('input', e => { if (e.target !== F.house) { draw(); save(); } });
  const toast = t => { $('#bToast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => $('#bToast').textContent = '', 4000); };
  form.addEventListener('submit', e => {
    e.preventDefault(); save();
    if (!F.consent.checked || !F.rules.checked) { toast('Отметь согласие и подтверди, что прочитал правила'); return; }
    toast('Анкета сохранена в этом браузере');
  });
  $('#bCab').addEventListener('click', () => { save(); try { sessionStorage.setItem('mh:open-char', 'anketa'); } catch {} location.hash = '#cabinet'; });
  $('#bCopy').addEventListener('click', () => {
    const o = origin(), c = cls(), bgo = M.backgrounds.find(b => b.id === st.bg);
    const txt = `АНКЕТА · ХРОНИКИ МЕТТЕНХЕЙМА\n\nИГРОК\nИмя: ${F.player.value}\nВозраст: ${F.playerAge.value}\nDiscord: ${F.discord.value}\nСторона: ${M.houses[house].name}\n\nПЕРСОНАЖ\nИмя: ${F.name.value}\nВозраст: ${F.age.value}\nПол: ${st.g === 'female' ? 'Женский' : 'Мужской'}\nРаса: ${people().name} (${o.name})\nКласс: ${c.name}\nПрофессия: ${F.prof.value}\nПредыстория: ${bgo ? bgo.name : ''}\nУникальность: ${isInf() ? 'Инфернал, Дом ' + ((M.kings.find(k => k.id === st.ik) || {}).gen || '—') : st.u === 'construct' ? 'Конструкт' : st.u === 'curse' ? 'Проклятие (' + (M.curses.find(x => x.id === st.cu) || M.curses[0]).name + ')' : 'Нет'}\n\nХАРАКТЕР\nОбразованность: ${F.edu.value}\nВера: ${F.faith.value}\nОсобенности: ${F.traits.value}\nСлабости и страхи: ${F.fears.value}\nЦель и мотивации: ${F.goal.value}\n\nБИОГРАФИЯ\n${F.bio.value}`;
    const ta = $('#bExport');
    navigator.clipboard.writeText(txt).then(() => toast('Анкета скопирована — вставь её в Discord'), () => { ta.hidden = false; ta.value = txt; ta.select(); toast('Скопируй текст вручную из поля ниже'); });
  });
  MH.onHouse(() => { banner(); draw(); });
  banner(); draw();
}

/* ================= ЛОР ================= */
function pageCity() {
  return head({ eyebrow: 'Город двух заводов', title: 'Меттенхейм', lead: 'Пар, сталь и Люмерит. Два дома спорят о будущем, пока Лимн меняется вокруг них.', bg: 'assets/city-bg.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'city') + `
<section class="content"><div class="wrap"><div class="prose reveal">
<p class="lead">Меттенхейм вырос у реки и железной руды. Семь веков он превращал дым плавилен в механизмы, а механизмы — в силу, с которой считается даже Западная Корона.</p>
<h2>На пороге новой эпохи</h2>
<p>Шахтёры Меттенхейма вскрыли кристаллические жилы лей-линий. Открытие изменило промышленность: заводы получили новый источник энергии, а автоматоны, машины и конструкты — новое топливо. Разработки, зависевшие от постоянного подключения, стали самостоятельнее. Город совершил скачок, на который при прежних условиях ушло бы два столетия.</p>
<p>Табита Талбот видит возможность передать достижения всему Лимну и убрать людей из опасной работы. Виктор Дорн стремится сохранить контроль над ними и обеспечить военное превосходство. Каждое новое месторождение усиливает борьбу за то, кому достанется энергия и какие машины будут построены.</p>
<p>Город живёт сменами. Инженеры испытывают новые устройства, рабочие собирают машины, а владельцы предприятий решают, куда отправятся следующие партии топлива. За пределами стен меняется весь Лимн, и Меттенхейму предстоит доказать, что его машины способны его защитить.</p>
<h2>Как устроен город</h2>
<div class="grid2">
<div class="panel art-card"><img src="assets/art/bg-houses.webp" alt="" loading="lazy"><h4>Заводская сторона</h4><p class="muted">Два гигантских предприятия, котельные, литейные дворы и рабочие кварталы. Остановка завода оставляет без хлеба целые улицы.</p></div>
<div class="panel art-card"><img src="assets/art/head-rust.webp" alt="" loading="lazy"><h4>Ржавые кварталы</h4><p class="muted">Тесные улочки вдоль реки, где живут рабочие, гоблинские артели и все, кто ищет заработок без лишних вопросов.</p></div>
<div class="panel art-card"><img src="assets/art/bg-rules.webp" alt="" loading="lazy"><h4>Совет</h4><p class="muted">Промышленная хартия даёт городу собственный совет и широкие права в обмен на приоритет коронных заказов.</p></div>
<div class="panel art-card"><img src="assets/art/head-lumerite.webp" alt="" loading="lazy"><h4>Шахты Люмерита</h4><p class="muted">Глубокие штреки под городом. Кто контролирует месторождение, тот решает, какие машины будут работать завтра.</p></div>
</div>
<h2>Два пути</h2>
<p>Оба Дома выросли из одной аварии и до сих пор не могут работать друг без друга. Ни один из них не прав целиком — подробно в главе <a href="#rivalry">«Красные и Жёлтые»</a>.</p>
<div class="grid2">${['talbot', 'dorn'].map(k => `<a class="link-card" href="#houses"><div class="bg" style="background-image:url('${M.houses[k].banner}')"></div><div class="eyebrow">${M.houses[k].side}</div><h3>${M.houses[k].name}</h3><p>${M.houses[k].motto}</p></a>`).join('')}</div>
</div></div></section>`;
}
const CHRONO_HTML = `<section class="section tight" id="chrono"><div class="wrap">
  <div class="sec-head"><div class="eyebrow">Хронометр · поверни эпоху</div><h2>Как появился Меттенхейм</h2><p>Город не был построен за один день. Он вырос из дыма первых плавилен, пережил борьбу домов и подошёл к эпохе, в которой энергии не хватало даже для человеческих амбиций.</p></div>
  <div class="chrono"><div class="dial" id="dial"><div class="face"></div><img class="gear" id="dialGear" src="assets/gear-md.webp" alt=""><div class="hand" id="dialHand"></div><div class="hub"></div></div>
  <article class="panel era" id="era" aria-live="polite"></article></div>
</div></section>
`;
function mountChrono() {
  if (!$('#dial')) return;
  // хронометр
  const dial = $('#dial'), N = M.eras.length;
  M.eras.forEach((e, i) => {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2, b = document.createElement('button');
    b.className = 'mark'; b.textContent = e.n; b.setAttribute('aria-label', `Эпоха ${e.n}: ${e.title}`);
    b.style.left = (50 + Math.cos(a) * 43) + '%'; b.style.top = (50 + Math.sin(a) * 43) + '%';
    b.addEventListener('click', () => era(i)); dial.append(b);
  });
  let cur = 0;
  function era(i) {
    cur = (i + N) % N; const e = M.eras[cur];
    $$('.mark', dial).forEach((m, j) => m.setAttribute('aria-selected', String(j === cur)));
    $('#dialHand').style.setProperty('--a', (cur / N * 360 + 180) + 'deg');
    $('#dialGear').style.transform = `rotate(${cur * -60}deg)`;
    const box = $('#era');
    box.innerHTML = `<div class="era-in"><div class="years">ЭПОХА ${e.n} · ${e.years}</div><h3>${e.title}</h3>${e.text.map(p => `<p>${p}</p>`).join('')}
      <div class="pager"><button class="btn small ghost" data-step="-1">← Раньше</button><button class="btn small" data-step="1">Позже →</button></div></div>`;
    $$('[data-step]', box).forEach(s => s.addEventListener('click', () => { era(cur + +s.dataset.step); if (soundOn) { snd.gears.currentTime = 0; snd.gears.volume = .25; snd.gears.play().catch(() => {}); clearTimeout(stopT); stopT = setTimeout(() => gearFade(0, 200), 400); } }));
  }
  era(0);
}
function pageHistory() {
  return head({ eyebrow: 'Архив Меттенхейма · Том I', title: 'История города', lead: 'От поселения у плавилен до города машин. Ранняя история остаётся реконструкцией архивариусов: даты связывают события, но не являются окончательным каноном.', bg: 'assets/codex/history.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'history') + `
${CHRONO_HTML}
<section class="content"><div class="wrap"><div class="prose reveal" style="max-width:860px">
${M.eras.map(e => `<article class="panel" style="margin-bottom:6px"><div class="eyebrow">Эпоха ${e.n} · ${e.years}</div><h2 style="margin:6px 0 12px;font-size:30px">${e.title}</h2>${e.text.map(p => `<p style="margin-bottom:10px">${p}</p>`).join('')}</article>`).join('')}
</div></div></section>`;
}
function pageHouses() {
  const H = M.houses;
  return head({ eyebrow: 'Совет и стороны', title: 'Дома Меттенхейма', lead: 'Городом правят пять Домов. Два завода делят его на Красных и Жёлтых, а казна, Запад и Нижний город — в руках ещё трёх Домов.', bg: 'assets/house-talbot-banner.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'houses') + `
<section class="content"><div class="wrap">
<div class="prose">
<h2>Пять Домов</h2>
<p>Старой знати в Меттенхейме нет — её заменили заводы, казна и люди. За столом Совета сидят пять Домов, и у каждого своё дело, без которого город встанет.</p>
<ul>
<li><b>Хальтенбаум</b> — во главе Совета: казна, городской суд и переговоры от имени города. Их охраняет Гвардия Хартии из Верхнего квартала.</li>
<li><b>Дорн</b> — Красные: рудники, плавильни, машины, танкеры и оружие. Своя армия — Стальной караул.</li>
<li><b>Талбот</b> — Жёлтые: точная механика, протезы, автоматоны, библиотека и реестр. Своя армия — Цифры, в простонародье Сотня.</li>
<li><b>Мириндаль</b> — бывшие послы Короны: транспортное дело, коронный заказ и связи с Западом.</li>
<li><b>Гунт</b> — Нижний город: Ржавые кварталы, перевозки, наём и люди, которых Аберама может вывести на площадь.</li>
</ul>
<p class="note"><b>Кого выбирают в анкете.</b> Игровых сторон две — Талбот или Дорн: от этого зависит, на каком заводе персонаж вправе работать и какие знания открыты ему в начале. С остальными Домами персонаж любой стороны живёт и работает по RP: служит в суде Хальтенбаумов, возит грузы Мириндалей или ищет защиты у Гунтов.</p>
</div>
${councilHTML()}
<div class="prose" style="margin-top:48px">
<h2>Две стороны: Красные и Жёлтые</h2>
<p>Прежде оба крупных завода принадлежали Виктору Дорну. После развода Табита Талбот получила производство деталей и протезов, Виктор сохранил крупнейший завод машин, танкеров и оружия. Противоположные взгляды владельцев раскололи город пополам.</p>
</div>
<div class="houses">${['talbot', 'dorn'].map(k => `<article class="panel house-card ${k === house ? 'lit' : ''}" data-hcard="${k}"><img src="${H[k].img}" alt="">${H[k].crest ? `<img class="hc-crest" src="${H[k].crest}" alt="Герб: ${H[k].name}" loading="lazy">` : ''}<div><div class="eyebrow ${k[0]}">${H[k].side}</div><h3>${H[k].name}</h3><p>${H[k].head}</p>${ul(H[k].points)}<p style="margin-top:14px"><button class="btn small" data-pick="${k}" aria-pressed="false">Выбрать сторону</button></p></div></article>`).join('')}</div>
<div class="prose" style="margin-top:32px">
<h3>Борьба за Люмерит</h3><p>Контроль над месторождениями даёт энергию заводам. Оба Дома бурят шахты во все стороны от города, но расходятся в том, для чего строить машины и на каких условиях делиться разработками с другими землями.</p>
<h3>Ни одна сторона не права целиком</h3><p>Дорн гибок и держит людей на работе, но давит и переигрывает слово. Талбот честен по договору и мечтает убрать людей из опасного труда, но правила у него сильнее милосердия. Свет и тень обоих Домов, их общая авария и то, о чём они молчат, — в главе <a href="#rivalry">«Красные и Жёлтые»</a>.</p>
<p class="note">Сторона отражает взгляды и интересы персонажа, а не светлую или тёмную репутацию. Фракционная репутация описана в разделе <a href="#factions">«Фракции, счёт и ступени»</a>. Кто правит городом и у кого какая армия — в разделе <a href="#laws">«Городская власть и законы»</a>.</p>
</div></div></section>`;
}
function pageRivalry() {
  const R = M.rivalry, H = M.houses, li = x => `<li>${x}</li>`;
  return head({ eyebrow: 'Совет и стороны', title: 'Красные и Жёлтые', lead: R.lead, bg: 'assets/house-dorn-banner.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'rivalry') + `
<section class="content"><div class="wrap"><div class="prose reveal">
<h2>Одна авария — два вывода</h2>${R.accident.map(p => `<p>${p}</p>`).join('')}
<h2>Свет и тень</h2>
<table class="cn-table rv-table"><thead><tr><th></th><th style="color:#ee6a52">${H.dorn.name} · ${H.dorn.side}</th><th style="color:#f0c96a">${H.talbot.name} · ${H.talbot.side}</th></tr></thead><tbody>${R.table.map(([k, dn, tb]) => `<tr><td data-l=""><b>${k}</b></td><td data-l="Дорн">${dn}</td><td data-l="Талбот">${tb}</td></tr>`).join('')}</tbody></table>
<h2>О чём не говорят вслух</h2>
<div class="grid2"><article class="panel" style="border-top:2px solid #ee6a52"><div class="eyebrow">Красные</div><h3 style="margin:4px 0 8px">Тень Дорна</h3><ul>${R.dornHide.map(li).join('')}</ul></article>
<article class="panel" style="border-top:2px solid #f0c96a"><div class="eyebrow">Жёлтые</div><h3 style="margin:4px 0 8px">Тень Талбота</h3><ul>${R.talbotHide.map(li).join('')}</ul></article></div>
<h2>Вместе, несмотря ни на что</h2>${R.together.map(p => `<p>${p}</p>`).join('')}
<h2>Шахты во все стороны</h2>${R.mines.map(p => `<p>${p}</p>`).join('')}
<h2>Как выбрать сторону</h2>
<div class="grid2">${R.choose.map(([w, t]) => `<div class="panel"><h4 style="font-family:var(--f-display);font-weight:400;font-size:19px;margin-bottom:4px">${w}</h4><p class="muted" style="font-size:15px">${t}</p></div>`).join('')}</div>
<h2>Вопросы для квенты</h2><ul>${R.quenta.map(li).join('')}</ul>
<p class="note">Принадлежность к Дому отражает взгляды и интересы персонажа, а не светлую или тёмную сторону. Подробно о каждом Доме — в главе <a href="#houses">Дома Меттенхейма</a>, о Люмерите — в главе <a href="#lumerite">Люмерит</a>.</p>
<p style="margin-top:24px"><a class="btn" href="#anketa">Создать персонажа</a></p>
</div></div></section>`;
}
/* Пять Домов Совета: лор. Игровые стороны остаются только Талбот и Дорн. */
function councilHTML() {
  const C = M.council; if (!C) return '';
  const by = Object.fromEntries(C.houses.map(h => [h.id, h]));
  const nm = id => id === 'crown' ? 'Западная Корона' : (by[id] || {}).name || id;
  const crest = h => `<span class="cn-crest" style="--hc:${h.tone}"><img src="${h.crest}" alt="Герб: ${esc(h.name)}" loading="lazy" onerror="this.remove()"><b>${h.initial}</b></span>`;
  const chip = id => { const h = by[id]; return `<button type="button" class="cn-chip" data-goto="cn-${id}" style="--hc:${h.tone}">${crest(h)}<span><b>${esc(h.name)}</b><small>${esc(h.sum)}</small></span></button>`; };
  const card = h => {
    const rel = C.relations.filter(r => r[0] === h.id || r[1] === h.id).map(r => `<li><b>${esc(nm(r[0] === h.id ? r[1] : r[0]))}</b> — ${esc(r[2])}</li>`).join('');
    return `<article class="panel cn-card" id="cn-${h.id}" style="--hc:${h.tone}">
<header class="cn-head">${crest(h)}<div><div class="eyebrow">${esc(h.role)}</div><h3>${esc(h.name)}</h3>${h.motto ? `<p class="cn-motto">«${esc(h.motto)}»${h.mottoNote ? ` <small>· ${esc(h.mottoNote)}</small>` : ''}</p>` : ''}<p class="cn-person">${esc(h.person)}</p>${(C.force || {})[h.id] ? `<p class="cn-person"><b>Сила:</b> ${esc(C.force[h.id])}</p>` : ''}</div></header>
<p>${esc(h.story[0])}</p>
<details class="cn-more"><summary>История Дома полностью</summary>${h.story.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}${h.quote ? `<blockquote class="cult-q">${esc(h.quote)}</blockquote>` : ''}</details>
<h4>Связи</h4><ul class="cn-rel">${rel}</ul></article>`;
  };
  return `<div class="council">
<h2 class="cn-title">Совет Меттенхейма</h2><p class="cn-lead">${esc(C.lead)}</p>
<div class="cn-scheme">
<div class="cn-tier"><span class="cn-tier-l">Во главе Совета</span>${chip('haltenbaum')}</div>
<div class="cn-tier"><span class="cn-tier-l">Промышленное ядро</span>${chip('dorn')}${chip('talbot')}</div>
<div class="cn-tier"><span class="cn-tier-l">Свои ресурсы и своя игра</span>${chip('mirindal')}${chip('gunt')}</div>
</div>
<div class="cn-cards">${C.houses.map(card).join('')}</div>
<h2 class="cn-title">Карта отношений</h2>
<table class="cn-table"><thead><tr><th>Пара</th><th>Отношения</th><th>Суть</th></tr></thead><tbody>${C.relations.map(r => `<tr><td data-l="Пара">${esc(nm(r[0]))} <span class="muted">и</span> ${esc(nm(r[1]))}</td><td data-l="Отношения"><b>${esc(r[2])}</b></td><td data-l="Суть">${r[3]}</td></tr>`).join('')}</tbody></table>
<h2 class="cn-title">Последний совет</h2><p class="cn-lead">${esc(C.lastCouncil.text)}</p>
<table class="cn-table cn-goals"><thead><tr><th>Дом</th><th>Чего добивается</th></tr></thead><tbody>${C.lastCouncil.goals.map(g => `<tr><td data-l="Дом">${esc(nm(g[0]))}</td><td data-l="Чего добивается">${esc(g[1])}</td></tr>`).join('')}</tbody></table>
</div>`;
}
function pageLumerite() {
  return head({ eyebrow: 'Энергия лей-линий', title: 'Люмерит', lead: 'Застывшая магия мира. Источник энергии для заводов и единственный источник силы для плетения.', bg: 'assets/codex/magic.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'lumerite') + `
<section class="content"><div class="wrap"><img class="wide-art" src="assets/art/head-lumerite.webp" alt=""><div class="prose reveal">
<h2>Гибель Тихого древа</h2><p>Лей-линии слабели годами: нити силы, что текли сквозь всё живое, кристаллизовались и уходили под землю. В 700 году в Меттенхейме нашли первые люмеритовые жилы — застывшую магию мира, спрятанную в камне. Тогда маги ещё плели своей внутренней силой. В 702 году, во время падения Риверсайда и пробуждения Древнего, было уничтожено последнее Тихое древо — последний оплот магии этого мира. Магия внутри живых исчезла вовсе.</p>
<p>Чистый кристалл светится изнутри холодным золотом и тёплый на ощупь. Его первыми нашли в шахтах Меттенхейма.</p>
<h2>Магия только через Люмерит</h2><p>Живые существа больше не проводят лей-линии сквозь себя. Чтобы колдовать, магу нужен Люмерит: он впитывает кристалл и плетёт через него заклинание. Без Люмерита даже опытный маг бессилен.</p>
<p>Плести через жилу умеют не все. Это <b>Дар жилы</b> — особый талант, который есть у немногих и который нужно развить. Поэтому магия больше не принадлежит каждому: магами становятся только те, кто научился обращаться с Люмеритом в новых условиях. В игре Дар жилы есть у класса Маг.</p>
<h2>Промышленное применение</h2><p>Люмерит даёт огромный объём энергии. Из него производят топливо для автоматонов, больших машин и конструктов. Изобретения, раньше требовавшие постоянного подключения к заводу, стали автономными.</p>
<h2>Большие жилы</h2><p>Пыль и мелкие осколки Люмерита находят повсюду, но заводам и будущим реакторам нужны большие жилы — цельные узлы кристалла. Их мало, и никто не знает, где искать следующую. Поэтому и Дорны, и Талботы бурят разведочные шахты во все стороны от города, наперегонки и наугад.</p>
<p>Округа платит за это: проседает земля над старыми выработками, уходит вода из колодцев, растут отвалы, пустеют выкупленные деревни. Старые шахтёры говорят, что большая жила тёплая и в тишине в ней будто что-то бьётся, а после её вскрытия вокруг вянут сады. Учёные Талботов записывают это как «побочные колебания».</p>
<h2>Цена контроля</h2><p>Для Талбот новая энергия открывает путь к развитию всего мира и к машинам, которые заменят людей в опасной работе. Для Дорна — обеспечивает силу и военное превосходство. Маги, заводы и Дома тянутся к одним и тем же жилам, и борьба за Люмерит определяет будущее Меттенхейма. Подробно о споре Домов — в главе <a href="#rivalry">«Красные и Жёлтые»</a>.</p>
<p class="note">Как маг тратит и заряжает кристаллы — в главе <a href="#magic">Магия</a>. Кристаллы и переработка Люмерита — в <a href="#craft">Крафт-станции</a>.</p>
</div></div></section>`;
}
const cultCard = (c, kind) => `<article class="panel cult cult-${c.tone}"><div class="eyebrow">${c.title}</div><h3 style="margin:6px 0 2px">${c.name}</h3><div class="muted" style="font-size:13px;margin-bottom:10px">${kind} · ${c.house}</div><p>${c.text}</p><h4>Обряды</h4>${ul(c.rites)}<h4>Как это играется</h4>${ul(c.play)}<p class="muted" style="font-size:13.5px">${c.gift}</p><blockquote class="cult-q">«${c.quote}»</blockquote></article>`;
function pageFaith() {
  const T = M.trinity, P = M.progress;
  return head({ eyebrow: 'Столпы, шестерня и запретные боги', title: 'Вера', lead: 'В Меттенхейме молятся Столпам, тайно чтят Старых богов и платят культам Юга и Востока. А сам город родил антиверу: богов нет, всё решает ум. Дворфы и инферналы хранят своё.', bg: 'assets/codex/faith.webp', crumbs: 'Мир' }) + subnav(LORE, 'faith') + `
<section class="content"><div class="wrap">
<div class="sec-head"><div class="eyebrow">Новая вера людей</div><h2>Троединство</h2><p>Вера, которую люди принесли из Терры Валор. Вера в Тарна, Солла и Морна. Столпы — не совсем обычные боги, а стиль жизни и путь, которому следуют. Удел Порядка наследуется, Труд принимает любого, а Безмолвие выбирается сознательно.</p></div>
<div class="faith-grid">${T.map(t => `<article class="panel pillar"><img class="medal" src="assets/art/faith-${({ Тарн: 'tarn', Солл: 'varn', Морн: 'morn' })[t.name]}.webp" alt=""><div class="role">${t.role}</div><h3>${t.name}</h3><p>${t.text}</p><h4>Удел</h4>${ul(t.who)}<h4>Как это играется</h4>${ul(t.play)}<h4>Цена</h4>${ul(t.minus)}</article>`).join('')}</div>
<p class="note" style="margin-top:18px">Вера не даёт бонусов к кубам. Она подсказывает, как персонаж думает, куда идёт за помощью и какие сцены ему по душе — а мастер учитывает это в ивентах.</p>

<div class="grid2" style="margin-top:30px">
<article class="panel prose"><h3 style="margin-top:0">Учение о сотворении</h3>${(M.trinityLore || {}).genesis.map(x => `<p>${x}</p>`).join('')}</article>
<article class="panel prose"><h3 style="margin-top:0">Четыре истины</h3><ul>${M.trinityLore.tenets.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul><h3>Обряды</h3><ul>${M.trinityLore.rites.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul></article>
</div>

<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Учение церкви</div><h2>Уделы и Столп</h2><p>${M.trinityOrder.lots.lead}</p></div>
<div class="grid3">${M.trinityOrder.lots.rows.map(([n, d]) => `<article class="panel"><h3 style="margin:0 0 8px;font-size:21px">${n}</h3><p class="muted" style="margin:0">${d}</p></article>`).join('')}</div>
<div class="grid2" style="margin-top:18px">
<article class="panel prose"><h3 style="margin-top:0">Столп мира</h3>${M.trinityOrder.pillar.map(x => `<p>${x}</p>`).join('')}</article>
<div style="display:grid;gap:18px;align-content:start"><article class="panel"><div class="eyebrow">Можно ли сменить Удел</div>${kvRows(M.trinityOrder.change)}</article>
<article class="panel"><div class="eyebrow">Знаки Удела</div>${kvRows(M.trinityOrder.signs)}</article></div></div>
<div class="sec-head" style="margin-top:44px"><div class="eyebrow">То, за что сжигают</div><h2>Ереси и расколы</h2></div>
<div class="grid3">${M.trinityOrder.heresies.map(([n, d]) => `<article class="panel ban"><h3>${n}</h3><p class="muted">${d}</p></article>`).join('')}</div>
<div class="sec-head" style="margin-top:44px"><div class="eyebrow">Голос храма</div><h2>Песнопения</h2></div>
<div class="grid3 hymns">${M.trinityLore.hymns.map(h => `<article class="panel hymn"><div class="eyebrow">${h.when}</div><h3>${h.name}</h3><p>${h.lines.join('<br>')}</p></article>`).join('')}</div>
<div class="grid2" style="margin-top:18px">
<article class="panel"><div class="eyebrow">Книги и трактаты</div>${kvRows(M.trinityLore.texts)}</article>
<article class="panel"><div class="eyebrow">Церковь</div>${kvRows(M.trinityLore.church)}</article>
</div>
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Запад · Дом Гриммар</div><h2>Инквизиторы Коллегии</h2><p>${M.inquisition.lead}</p></div>
<div class="grid2">
<article class="panel prose"><img class="inq-crest" src="assets/crests/grimmar.webp?v=2" alt="Герб дома Гриммар">${M.inquisition.about.map(x => `<p>${x}</p>`).join('')}</article>
<div style="display:grid;gap:18px;align-content:start">
<article class="panel"><div class="eyebrow">Кого ищут</div>${kvRows(M.inquisition.hunt)}</article>
<article class="panel"><div class="eyebrow">Чины</div>${kvRows(M.inquisition.ranks)}</article>
</div></div>
<div class="grid2" style="margin-top:18px">
<article class="panel prose"><h3 style="margin-top:0">Как они работают</h3>${ul(M.inquisition.ways)}</article>
<article class="panel prose"><h3 style="margin-top:0">В игре</h3>${ul(M.inquisition.play)}</article>
</div>

<div class="faith-banner"><img src="assets/art/head-progress.webp" alt=""><img class="medal" src="assets/art/faith-progress.webp" alt=""></div>
<div class="sec-head" style="margin-top:30px"><div class="eyebrow">Антивера Меттенхейма</div><h2>Вера в Прогресс</h2><p>${P.lead}</p></div>
<div class="grid2">
<article class="panel prose"><h3 style="margin-top:0">Мир без создателя</h3>${P.myth.map(x => `<p>${x}</p>`).join('')}</article>
<article class="panel prose"><h3 style="margin-top:0">Заповеди Оборота</h3><ul>${P.tenets.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul></article>
</div>
<div class="grid2" style="margin-top:18px">
<article class="panel prose"><h3 style="margin-top:0">Традиции, а не обряды</h3><p>Молитв у прогрессистов нет, но у цехов есть свои обычаи:</p><ul>${P.rites.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}<li><b>Символ</b> — ${P.symbol.charAt(0).toLowerCase() + P.symbol.slice(1)}</li></ul></article>
<article class="panel prose"><h3 style="margin-top:0">Без жрецов</h3><p>Храмов и жрецов у Прогресса нет — есть цех и его лестница:</p><ul>${P.ranks.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul></article>
</div>
<article class="panel pillar" style="margin-top:18px"><div class="role">Путь шестерни</div><h3>Прогрессист</h3><h4>Удел</h4>${ul(P.who)}<h4>Как это играется</h4>${ul(P.play)}<h4>Цена</h4>${ul(P.minus)}</article>
<div class="grid3" style="margin-top:18px">${P.currents.map(([e, n, d]) => `<article class="panel"><div class="eyebrow">${e}</div><h3 style="margin:6px 0 8px">${n}</h3><p class="muted">${d}</p></article>`).join('')}</div>
<p class="note" style="margin-top:18px">${P.note}</p>

<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Вера Юга</div><h2>Культы Юга</h2><p>Юг живёт верой в предначертанность. У каждого великого Дома свой покровитель — древнее существо, которому служат жрецы и храмовые армии. Знать и духовенство здесь почти неотличимы.</p></div>
<div class="grid3">${M.southCults.map(c => cultCard(c, 'Покровитель')).join('')}</div>

<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Вера Востока</div><h2>Культы Востока</h2><p>На Востоке богам не молятся — им платят. Каждый великий Дом держит свой обряд силы: железо, зверя или духов леса. Простые восточники в культы не посвящены, но знают их знаки и боятся их.</p></div>
<div class="grid3">${M.eastCults.map(c => cultCard(c, 'Обряд')).join('')}</div>
<p class="note" style="margin-top:18px">Дары культов — часть веры, а не механика: игромеханически их нет, но персонаж в них верит и ведёт себя соответственно. В анкете такая вера отмечается как «Культист», а культ указывается в квенте. Для Троединства культы — тьма за песками и лесами, для Прогресса — суеверие.</p>

<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Хранители Природы</div><h2>Старая вера</h2><p>Вера в Первородных богов Лимна, существовавших задолго до людей и королевств. Староверы верят в равновесие и круговорот мира: смерть — не конец, а вмешательство в естественный ход вещей рождает уродства и катастрофы.</p></div>
<article class="panel banned"><span class="stamp">ЗАПРЕЩЕНА</span>
<p style="max-width:62ch">Совет Меттенхейма запретил Старую веру, когда староверы начали срывать работу шахт Люмерита, называя добычу раной на теле Лимна. Публичные обряды, святилища-рощи и костяные талисманы на виду караются штрафом, конфискацией и изгнанием из города. Многие продолжают верить тайно.</p>
<div class="gods" style="margin-top:20px">${M.oldGods.map(([n, d]) => `<div class="god"><b>${n}</b><span>${d}</span></div>`).join('')}</div>
</article>

<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Вера дворфов</div><h2>Вера в Камень</h2><p>Дворфы верят, что их народ высечен из камня гор, а Камень — первый предок, который помнит каждого, кто жил под ним. Сердце Камня — Железный Горн, и каждый удар молота считается молитвой ему.</p></div>
<div class="grid2">
<article class="panel prose"><h3 style="margin-top:0">Во что они верят</h3><ul><li>Камень помнит всё: имя, высеченное в камне, не умирает</li><li>Предки уходят в скалу и держат на себе своды</li><li>Ремесло — разговор с Камнем, ржавый инструмент — оскорбление предков</li><li>Потерянный дом не потерян, пока жив хоть один, кто помнит его камни</li></ul></article>
<article class="panel prose"><h3 style="margin-top:0">Обряды</h3><ul><li><b>Имя в камне.</b> Ребёнку высекают имя на родовом камне. Вдали от дома — на любом камне, который дворф носит с собой.</li><li><b>Первая искра.</b> Первое изделие ученика кладут в горн как дар, а не продают.</li><li><b>Тишина обвала.</b> По погибшим под землёй молчат столько ударов сердца, сколько им было лет.</li><li><b>Символ</b> — молот на наковальне, вписанный в гору.</li></ul>
<p>Жрецов нет. Есть Хранители Памяти — старейшины, помнящие родословные и названия залов Кхазад-Кадрина и Каз'Громара.</p></article>
</div>
<p class="note" style="margin-top:18px">Доступна только дворфам. С Прогрессом Вера в Камень уживается легко — и та и другая чтит руки мастера. К Старой вере дворфы равнодушны: её боги не жили под землёй.</p>

<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Вера инферналов</div><h2>Вера в Инфернальных Королей</h2><p>Для инферналов Короли — не правители, а истинные боги-создатели: они носители хаоса, из которого сделан весь народ Инферно. Поклоняются своему Дому и его греху. Подробно о Домах — в главе <a href="#inferno">Инферно и Короли</a>.</p></div>
<div class="grid2">
<article class="panel prose"><h3 style="margin-top:0">Во что они верят</h3><ul><li>Грех — не порок, а природа, которую дал Король</li><li>Сделка священна: нарушивший договор теряет душу</li><li>Сила, добытая голодом, принадлежит и инферналу, и его Королю</li><li>Ледяные верят, что закованные Короли однажды проснутся</li></ul></article>
<article class="panel prose"><h3 style="margin-top:0">Как это выглядит в Меттенхейме</h3><p>Открыто молиться Королям в городе — значит выдать себя. Вера держится на мелочах: знак Дома, вырезанный изнутри перчатки, клятва на инфернальном языке шёпотом, первая порция голода, которую оставляют Королю.</p><p>Шпион молится Королю, который всё ещё его слышит. Отступник — Королю, от которого бежит. Это одна вера и две очень разные молитвы.</p></article>
</div>
<p class="note" style="margin-top:18px">Доступна только инферналам. Для Троединства, Прогресса и Старой веры поклонение Королям — ересь хуже любой другой.</p>

<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Своя вера</div><h2>Другое</h2><p>Если вера персонажа не подходит ни под одну из описанных — чужеземный культ, семейный обычай, личная клятва, — выбери в анкете «Другое» и опиши её в особенностях или квенте. Новую веру утверждает мастер.</p></div>
</div></section>`;
}
const kvRows = rows => `<div class="kv">${rows.map(([k, v]) => `<div class="wrow"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
const SPELL_COST_HTML = () => kvRows(window.SPELL_COST || []);
const RECHARGE_HTML = () => kvRows(window.RECHARGE || []);
const SPELL_ROLE = { 'урон': 'dmg', 'помощь': 'help', 'усиление': 'buff' };
const spellCard = (n, k, r, d, c, id) => `<div class="spell${id ? ' has-art' : ''}">${id ? `<img class="spell-art" src="assets/spells/${id}.webp" alt="" loading="lazy" onerror="this.remove()">` : ''}<div class="spell-top"><b>${n}</b><span class="spell-k">${k}</span>${r ? `<span class="spell-r ${SPELL_ROLE[r] || ''}">${r}</span>` : ''}<span class="spell-c" title="Кристаллов и ячеек">${c}◆</span></div><p>${d}</p></div>`;
function pageMagic() {
  return head({ eyebrow: 'Лей-линии и плетение', title: 'Магия', lead: 'С гибелью последнего Тихого древа в 702 году магия ушла из живых в камень. Колдовать можно только через Люмерит — и только тем, у кого есть Дар жилы.', bg: 'assets/codex/arcane-v2.webp', crumbs: 'Мир' }) + subnav(LORE, 'magic') + `
<section class="content"><div class="wrap">
<div class="mg-intro">
  <div class="mg-lore"><p class="mg-drop">Лей-линии — нити силы, когда-то пронизывавшие всё живое. Годами они слабели и уходили под землю люмеритовыми жилами — в 700 году их нашли в шахтах Меттенхейма.</p>
    <p>До тех пор маги плели заклинания своей внутренней силой. Но в 702 году, во время падения Риверсайда, погибло последнее Тихое древо, и магия внутри людей исчезла вовсе. Теперь маг плетёт только через Люмерит. Впитывать кристалл и плести через него умеют немногие, и потому маги в Меттенхейме редки и нужны заводам как никогда.</p></div>
  <aside class="mg-facts">
    <div><b>Дар жилы</b><span>редкий врождённый талант — без него Люмерит не откликается</span></div>
    <div><b>4 плетения</b><span>базовые способности есть у каждого мага с первого дня</span></div>
    <div><b>5 школ</b><span>дальше маг растёт по ветвям школ на древе развития</span></div>
  </aside>
</div>
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Кристаллы магии</div><h2>Как плетут заклинание</h2></div>
<div class="mg-flow">
  <div class="mg-step"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 36 16 30 44H18L12 16Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 16h24M24 4l-6 12 6 28 6-28Z" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".6"/></svg><span class="mg-k">1 · Кристалл</span><p>Маг берёт кристалл Люмерита и напитывает его — в нём сила для плетения.</p></div>
  <div class="mg-step"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 30c6-14 12 14 18 0s12 14 18 0" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 20c6-10 12 10 18 0s12 10 18 0" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".6"/><circle cx="24" cy="25" r="3" fill="currentColor"/></svg><span class="mg-k">2 · Плетение</span><p>Прямо в моменте он создаёт из кристалла одно из заклинаний своего пула.</p></div>
  <div class="mg-step"><svg viewBox="0 0 48 48" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<rect x="${5 + i * 8}" y="14" width="6" height="20" rx="1" fill="${i < 3 ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"/>`).join('')}</svg><span class="mg-k">3 · Ячейки плетения</span><p>Своей магии у мага нет, но пропустить Люмерит через себя стоит выдержки тела: любое плетение — 1 ячейка, а силу заклинания задают кристаллы.</p></div>
</div>
<div class="panel mg-res">
  <div><div class="eyebrow">Резервуар</div><b>6 ячеек выдержки</b><span>с ростом в классе — до 10</span></div>
  <div class="mg-pips" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < 6 ? 'on' : ''}"></i>`).join('')}</div>
  <ul><li><b>Восстанавливаются</b> со временем: 1 за час покоя, все — за ночь сна, быстрее — Зелье выдержки.</li><li><b>Исчерпал все</b> — Истощение.</li><li><b>Сверх резервуара</b> — только ценой тела: Сильное истощение.</li></ul>
</div>
<div class="grid2" style="margin-top:22px">
<article class="panel"><div class="eyebrow">Цена заклинаний</div>${SPELL_COST_HTML()}</article>
<article class="panel"><div class="eyebrow">Как восстановиться</div>${RECHARGE_HTML()}</article></div>
<div class="cards-list" style="margin-top:18px">${(window.CRYSTAL_RULES || []).map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<p class="note" style="margin-top:16px">Кристаллы люмерита, огранённые кристаллы и Сердце жилы делают на люмеритовой станции. Рецепты в Крафт-станции.</p>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Недоступно игрокам</div><h2>Запретные школы</h2><p>Плетение мага зависит от его фантазии, и доступны все школы — кроме трёх.</p></div>
<div class="grid3">
<article class="panel ban"><h3>Магия Света</h3><p class="muted">Ею могут владеть лишь истово чистые люди.</p></article>
<article class="panel ban"><h3>Тёмная магия</h3><p class="muted">Разрывы линий и использование сил своих союзников.</p></article>
<article class="panel ban"><h3>Магия Гнили</h3><p class="muted">Магия болезни. Маг Гнили не может создавать плетение: касаясь линий, он их заражает.</p></article>
</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Плетения мага</div><h2>Базовые способности</h2><p>Их знает каждый маг с самого начала. Одну из них маг выбирает при входе в класс на древе.</p></div>
<div class="spell-list base">${M.classes.find(c => c.id === 'mage').abilities.filter(a => a[1] !== 'РЕСУРС').map(([n, k, d]) => spellCard(n, k, '', d.replace(/^(Простое|Среднее|Сложное)\.\s*/, ''), /^Среднее/.test(d) ? 3 : 1)).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Пул заклинаний</div><h2>Создание заклинаний</h2><p>У каждого мага свой пул — заклинания его школы, которые он умеет создавать. С каждой ступенью школы пул растёт.</p></div>
<div class="grid2">
<article class="panel"><div class="eyebrow">Как это происходит</div><p style="margin:8px 0 0">Маг берёт кристалл, напитывает его Люмеритом и создаёт из него одно из заклинаний своего пула — прямо в момент плетения. Заклинание тратит его ячейки плетения по силе: простое 1, среднее 3, сложное 5 — и каждое плетение истощает резервуар.</p></article>
<article class="panel"><div class="eyebrow">Своя и чужие школы</div><p style="margin:8px 0 0"><b>Своя школа</b> — первая, которую маг взял на древе. Создавать заклинания маг может только своей школы. Заклинания других школ он может использовать, но создать их сам не сумеет.</p></article>
</div>
<div class="sp-steps">${((M.spellCraft || {}).steps || []).map(([n, how, what, big], i) => `<div class="sp-step"><span class="sp-n">${i + 1}</span><b>${n}</b><small>${how}</small><em>${big}</em><span>${what}</span></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Школы</div><h2>Пять школ и их заклинания</h2><p>У каждой школы три силы заклинаний. Из этого списка маг набирает свой пул: простые — на узле школы и малом узле, одно среднее из четырёх — на развилке, одно сложное из двух — на вершине. Сила растёт с ценой: простое бьёт одну цель на 2 ЕУ или лечит на 3–6 ОЗ, среднее — 3 ЕУ или область, сложное — 3 ЕУ +1d6 по области.</p></div>
<div class="spell-legend"><span><b>1</b> простое — урон, помощь, усиление</span><span><b>3</b> среднее — одно из четырёх на развилке</span><span><b>5</b> сложное — одно из двух на вершине</span></div>
${(M.spells || []).map(s => { const sc = (M.schools || []).find(x => x.name === s.school) || {}; return `<article class="panel spell-school" id="sp-${s.art}"><header><img src="assets/art/school-${s.art}.webp" alt=""><div><div class="eyebrow">Ветвь древа мага</div><h3>${s.school}</h3><p class="muted">${sc.text || ''}</p>${s.note ? `<p class="note" style="margin-top:8px">${s.note}</p>` : ''}${s.style ? `<p class="spell-style"><b>Стиль школы:</b> ${s.style}</p>` : ''}</div></header>
  ${[['simple', 'Простые · 5 в пул', 1], ['mid', 'Средние · одно на выбор', 3], ['hard', 'Сложные · одно на выбор', 5]].map(([key, lbl, c]) => `<div class="spell-tier t${c}"><div class="spell-tier-h"><span class="spell-cost">${c}</span>${lbl}<small>${c === 1 ? '1 кристалл · 1 ячейка' : c === 3 ? '3 кристалла · 1 ячейка' : '5 кристаллов · 1 ячейка'}</small></div><div class="spell-list">${s[key].map(([n, k, r, d], i) => spellCard(n, k, r, d, c, `${s.art}-${key[0] === 's' ? 's' : key[0] === 'm' ? 'm' : 'h'}${i + 1}`)).join('')}</div></div>`).join('')}
</article>`; }).join('')}
<p style="margin-top:22px"><a class="btn" href="#tree-mage">Открыть древо мага</a></p>
</div></section>`;
}
function pageMap() {
  return `<h1 class="sr-only">Карта мира</h1><div class="map-full"><div class="map-wrap"><div class="map-view" id="mapView"><div class="map-layer" id="mapLayer"></div></div>
  <div class="map-ctrl"><button data-z="1" aria-label="Приблизить">+</button><button data-z="-1" aria-label="Отдалить">−</button><button data-z="0" aria-label="Весь Лимн" title="Весь Лимн">⟲</button></div>
  <aside class="panel map-info" id="mapInfo"></aside>
  <div class="map-hint">Двигай и приближай карту · нажми на регион, чтобы приблизить · <a href="#limn">о мире Лимна</a></div></div></div>`;
}
function mountMap() {
  const MP = M.worldMap, view = $('#mapView'), layer = $('#mapLayer'), info = $('#mapInfo');
  let s = 1, tx = 0, ty = 0, k = 1, drag = null, moved = false, focus = null;
  const apply = (anim) => { layer.classList.toggle('anim', !!anim); layer.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`; layer.style.setProperty('--inv', 1 / s); };
  const size = () => { const W = view.clientWidth, H = view.clientHeight; k = Math.min(W / MP.w, H / MP.h); layer.style.width = MP.w * k + 'px'; layer.style.height = MP.h * k + 'px'; };
  const fitBox = ([x1, y1, x2, y2], anim) => { x1 += MP.ox || 0; x2 += MP.ox || 0; y1 += MP.oy || 0; y2 += MP.oy || 0; const pad = view.clientWidth > 800 ? 330 : 0, W = view.clientWidth, H = view.clientHeight, bw = (x2 - x1) * k, bh = (y2 - y1) * k; s = Math.min(6, Math.max(1.25, Math.min((W - pad * .6) / bw, H / bh) * .95)); tx = (W - pad) / 2 - (x1 + x2) / 2 * k * s; ty = H / 2 - (y1 + y2) / 2 * k * s; apply(anim); };
  const houseText = n => { const all = []; (M.peoples || []).forEach(p => (p.origins || []).forEach(o => ((o.lore || {}).houses || []).forEach(h => all.push(h)))); const h = all.find(x => x.name === n); return h ? h.text : ''; };
  const pinsHTML = () => MP.pins.map((p, i) => `<button class="map-pin${p.r ? ' sub' : ''}" data-pin="${i}" data-r="${p.r || ''}" style="left:${(p.x + (MP.ox || 0)) / MP.w * 100}%;top:${(p.y + (MP.oy || 0)) / MP.h * 100}%"><i></i><span>${p.n}</span></button>`).join('');
  const regInfo = id => { const R = MP.regions[id]; info.innerHTML = `<div class="eyebrow">Регион</div><h3>${R.name}</h3><p>${R.lead}</p><p class="map-kv"><b>Главные:</b> ${R.houses}</p><p class="map-kv"><b>Особенности:</b> ${R.feat}</p><button class="btn small ghost" data-back>← Весь Лимн</button>`; };
  const worldInfo = () => { info.innerHTML = `<div class="eyebrow">Перекрёсток миров</div><h3>Лимн</h3><p>Запад, Восток и Юг лежат вокруг Нокторна — мёртвого сердца бывшего Великого Леса. На севере — снега Эйрлианда, в морях — острова, а на востоке за туманом виден край чужого материка.</p><p class="map-kv">Нажми на регион, чтобы приблизить его.</p>`; };
  const setFocus = id => { focus = id; layer.dataset.focus = id || ''; $$('.rg', layer).forEach(p => p.classList.toggle('on', p.dataset.r === id)); };
  const goRegion = id => { setFocus(id); regInfo(id); fitBox(MP.regions[id].box, true); play('card'); };
  const goWorld = () => { setFocus(null); worldInfo(); size(); s = 1; tx = (view.clientWidth - MP.w * k) / 2; ty = (view.clientHeight - MP.h * k) / 2; apply(true); };
  const zoom = (f, cx, cy) => { const ns = Math.min(4, Math.max(1, s * f)); if (cx == null) { cx = view.clientWidth / 2; cy = view.clientHeight / 2; } tx = cx - (cx - tx) * ns / s; ty = cy - (cy - ty) * ns / s; s = ns; apply(); };
  layer.innerHTML = `<img src="${MP.img}" alt="Карта Лимна" draggable="false" decoding="async">` + pinsHTML();
  goWorld();
  fetch(MP.zones).then(r => r.text()).then(svg => { layer.insertAdjacentHTML('afterbegin', svg); setFocus(focus); }).catch(() => {});
  view.addEventListener('wheel', e => { e.preventDefault(); const r = view.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  view.addEventListener('pointerdown', e => { if (e.target.closest('.map-pin')) return; drag = { x: e.clientX - tx, y: e.clientY - ty, sx: e.clientX, sy: e.clientY }; moved = false; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => { if (!drag) return; if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 5) { moved = true; view.classList.add('drag'); } if (moved) { tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); } });
  const up = e => { const wasDrag = moved; drag = null; view.classList.remove('drag'); if (!wasDrag && e && e.type === 'pointerup') { const el = document.elementFromPoint(e.clientX, e.clientY), rg = el && el.closest && el.closest('.rg'); if (rg && rg.dataset.r !== focus) goRegion(rg.dataset.r); } };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', () => { drag = null; view.classList.remove('drag'); });
  layer.addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (!b) return; const p = MP.pins[+b.dataset.pin]; $$('.map-pin', layer).forEach(x => x.classList.toggle('on', x === b)); info.innerHTML = `<div class="eyebrow">${p.k || ''}</div><h3>${p.n}</h3><p>${p.t || houseText(p.h) || ''}</p>${p.r ? `<button class="btn small ghost" data-reg="${p.r}">← ${MP.regions[p.r].name}</button>` : ''}`; if (p.r && focus !== p.r) { setFocus(p.r); fitBox(MP.regions[p.r].box, true); } play('click'); });
  info.addEventListener('click', e => { if (e.target.closest('[data-back]')) goWorld(); const g = e.target.closest('[data-reg]'); if (g) goRegion(g.dataset.reg); });
  $$('[data-z]').forEach(b => b.addEventListener('click', () => { const z = +b.dataset.z; z ? zoom(z > 0 ? 1.4 : 1 / 1.4) : goWorld(); }));
  window.addEventListener('resize', () => focus ? (size(), fitBox(MP.regions[focus].box)) : goWorld());
}
function pageLimn() {
  const L = M.limnOld, N = M.limn;
  return head({ eyebrow: 'Перекрёсток миров', title: 'Лимн', lead: 'Мир бесконечного Великого Леса, ставший перекрёстком миров. Его история до людей, его боги и миры, которые его касаются.', bg: 'assets/codex/archive.webp', crumbs: 'Мир' }) + subnav(LORE, 'limn') + `
<section class="content"><div class="wrap">
<div class="mg-intro"><div class="mg-lore"><p class="mg-drop">${N.what}</p></div>
<aside class="mg-facts">${N.facts.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</aside></div>
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Сказание</div><h2>Зарождение мира</h2></div>
<ol class="wg saga">${N.saga.map(([t, d], i) => `<li><span class="wg-n">${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][i]}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ol>
<blockquote class="saga-end">${N.sagaEnd}</blockquote>
<div class="sec-head" style="margin-top:48px"><div class="eyebrow">Что было дальше</div><h2>Конец эпохи</h2></div>
<div class="${N.after.length > 1 ? 'grid2' : ''}">${N.after.map(([t, d]) => `<article class="panel"><h3 style="margin:0 0 8px;font-size:22px">${t}</h3><p class="muted" style="margin:0">${d}</p></article>`).join('')}</div>
<article class="panel noct"><div class="eyebrow">Вечное проклятие</div><h2>Нокторн</h2>${N.noctorn.map(x => `<p>${x}</p>`).join('')}</article>
<div class="grid2" style="margin-top:18px">${N.terms.map(([n, d]) => `<article class="panel"><h3 style="margin:0 0 8px;font-size:22px">${n}</h3><p class="muted" style="margin:0">${d}</p></article>`).join('')}</div>
<div class="sec-head" style="margin-top:64px"><div class="eyebrow">Перекрёстки миров</div><h2>Миры, касающиеся Лимна</h2><p>Мироздание состоит из бесконечного числа миров, соединённых перекрёстками лей-линий. Вот ближайшие к Лимну.</p></div>
<div class="ww">${(M.worldsFull || []).map(w => `<article class="panel ww-card t-${w.tone}"><div class="ww-head"><div class="eyebrow">${w.ep}</div><h3>${w.name}</h3>${w.quote ? `<p class="ww-quote">${w.quote}</p>` : ''}</div>${(Array.isArray(w.text) ? w.text : [w.text]).map(x => `<p class="ww-text">${x}</p>`).join('')}${w.rows.length ? `<div class="ww-rows">${w.rows.map(([k, v]) => `<div><span>${k}</span><p>${v}</p></div>`).join('')}</div>` : ''}${w.tiers ? `<div class="ww-tiers"><div class="ww-tiers-h">${w.tiersTitle || ''}</div>${w.tiers.map(([m, r, g], i) => `<div class="ww-tier" style="--g:${g};--i:${w.ladder ? i : 0}"><i></i><b>${m}</b><span>${r}</span></div>`).join('')}</div>` : ''}${w.more ? `<details class="ww-more"><summary><span>Тайны мира</span><em>${w.more.length}</em></summary>${w.more.map(([h, d]) => `<div><b>${h}</b><p>${d}</p></div>`).join('')}</details>` : ''}${w.link ? `<a class="btn small ghost" href="${w.link}">Подробнее</a>` : ''}</article>`).join('')}</div>
<div class="sec-head" style="margin-top:64px"><div class="eyebrow">Старая вера</div><h2>Хранители Природы</h2></div>
<div class="mg-intro"><div class="mg-lore">${L.intro.map(x => `<p>${x}</p>`).join('')}</div>
<aside class="mg-facts"><div><b>Круговорот мира</b><span>${L.cycle}</span></div><div><span style="font-style:italic;color:var(--parch)">${L.quote}</span></div></aside></div>
<div class="grid2" style="margin-top:22px">
<article class="panel prose"><h3 style="margin-top:0">Во что верят староверы</h3>${ul(L.beliefs)}</article>
<article class="panel prose"><h3 style="margin-top:0">Старые традиции</h3>${ul(L.traditions)}</article></div>
<div class="sec-head" style="margin-top:44px"><div class="eyebrow">Первородные</div><h2>Семь Старых Богов</h2><p>Сегодня их чтят тайно: Совет Меттенхейма запретил Старую веру. Троединство пришло из Терры Валор и рассказывает о сотворении по-своему — <a href="#faith">см. «Вера»</a>.</p></div>
<div class="og-list">${L.gods.map(([n, ep, d, rule, q]) => `<article class="panel og"><div class="og-h"><h3>${n}</h3><span>${ep}</span></div><p>${d}</p><p class="og-rule"><b>Отвечал за:</b> ${rule}</p><p class="og-q">${q}</p></article>`).join('')}</div>
<p style="margin-top:26px"><a class="btn" href="#world">Дальше — летопись после прихода людей</a></p>
</div></section>`;
}
function pageWorld() {
  const sl = [0, 'Мор\'Аль, пытаясь уничтожить эльфов, открыл портал в Тир\'Нарак — и ослабил границы миров. Лимн слился с Террой Валор, миром людей. Этот год стал нулевым в летописи: год Слияния и Великого Перехода.'];
  return head({ eyebrow: 'Эпоха людей', title: 'История мира', lead: 'От Слияния и Великого Перехода до открытия Люмерита.', bg: 'assets/codex/archive.webp', crumbs: 'Мир' }) + subnav(LORE, 'world') + `
<section class="content"><div class="wrap">
${sl ? `<div class="mg-intro"><div class="mg-lore"><p class="mg-drop">${sl[1]}</p><p>Что было до людей, Лимн помнит сам — об этом страница <a href="#limn">«Лимн»</a>. Люди же принесли с собой свою веру, Троединство, и свой счёт лет.</p></div>
<aside class="mg-facts"><div><b>0 год</b><span>Слияние Лимна и Терры Валор</span></div><div><b>700</b><span>открытие Люмерита</span></div><div><b>702</b><span>падение Риверсайда и гибель последнего Тихого древа</span></div></aside></div>` : ''}
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Летопись</div><h2>От Слияния до падения Риверсайда</h2><p>Годы считают от Слияния — дня, когда люди пришли в Лимн.</p></div>
<div class="we">${M.worldEras.map(e => `<article class="panel we-era"><div class="eyebrow">${e.y}</div><h3>${e.t}</h3><p class="we-lead">${e.lead}</p>${e.items.length ? `<div class="we-items">${e.items.map(([h, d]) => `<div><b>${h}</b><p>${d}</p></div>`).join('')}</div>` : ''}</article>`).join('')}</div>
<p style="margin-top:26px"><a class="btn ghost" href="#limn">Лимн до людей</a> <a class="btn ghost" href="#history">История Меттенхейма</a></p>
</div></section>`;
}
function pageDeck() {
  const T = M.trinkets, all = [...T.quiet.items, ...T.rotten.items];
  return head({ eyebrow: 'Архив необъяснимого', title: 'Безделицы', lead: 'Проклятые вещицы с особой силой. Каждая срабатывает один раз — и каждая берёт что-то взамен.', bg: 'assets/codex/deck.webp', crumbs: 'Мир' }) + subnav(LORE, 'deck') + `
<section class="content"><div class="wrap">
<div class="prose" style="margin-bottom:30px"><p>Гниль оседает не только в людях. Иногда она впитывается в вещь — пуговицу, ключ, огарок свечи — и та начинает делать то, чего вещи делать не должны. Скупщики Ржавых кварталов зовут их безделицами: с виду мусор, в кармане — чудо на один раз. Никто не знает заранее, во что это чудо обойдётся.</p></div>
<div class="panel deck-draw"><button class="card3d" id="deckCard" data-nosnd aria-label="Найти безделицу"><div class="in"><div class="face"><img src="assets/card-back.webp" alt=""></div><div class="face front"><div><span id="deckNum">?</span><b id="deckName">—</b></div></div></div></button>
<div><div class="eyebrow">Бросок 1d${all.length}</div><h3 style="font-size:30px;margin:6px 0 10px">Найденная безделица</h3><p class="muted" id="deckText">Нажми, чтобы бросить 1d${all.length}: механизм покажет, какая безделица попалась, что она делает и чем за это придётся заплатить.</p><p style="margin-top:14px"><button class="btn" id="deckDraw" data-nosnd>Найти безделицу</button></p></div></div>
<div class="panel" style="margin-top:24px"><span class="ctrl-label">Как работают безделицы</span>${ul(T.rules)}</div>
${[T.quiet, T.rotten].map((g, gi) => `<div class="sec-head" style="margin-top:56px"><div class="eyebrow">${g.note}</div><h2>${g.name}</h2></div><div class="trinkets">${g.items.map(([n, what, fx, cost], i) => `<article class="panel trinket${gi ? ' rotten' : ''}" data-card="${esc(n)}"><div class="tr-n">${gi * T.quiet.items.length + i + 1}</div><h3>${n}</h3><p class="tr-what">${what}</p><p class="tr-fx">${fx}</p><p class="tr-cost"><span>Подвох:</span> ${cost}</p></article>`).join('')}</div>`).join('')}
</div></section>`;
}
function mountDeck() {
  const T = M.trinkets, all = [...T.quiet.items, ...T.rotten.items];
  const card = $('#deckCard'); const draw = () => {
    const n = 1 + Math.floor(Math.random() * all.length), [name, , fx, cost] = all[n - 1], rotten = n > T.quiet.items.length;
    play('card'); card.classList.remove('flip'); void card.offsetWidth;
    setTimeout(() => {
      $('#deckNum').textContent = n; $('#deckName').textContent = name; card.classList.add('flip');
      $$('.trinket.hit').forEach(r => r.classList.remove('hit'));
      const row = $$('[data-card]').find(r => r.dataset.card === name); if (row) row.classList.add('hit');
      $('#deckText').innerHTML = `<b style="color:var(--parch)">${rotten ? 'Гнилая безделица' : 'Тихая безделица'}.</b> ${esc(fx)} <span style="color:#d98a7a">Подвох: ${esc(cost)}</span>`;
    }, 250);
  };
  card.addEventListener('click', draw); $('#deckDraw').addEventListener('click', draw);
}

/* ================= ПРАВИЛА / НАЧАЛО ================= */
function pageRules() {
  const R = (window.RULES || []).filter(r => r.id !== 'discord');
  return head({ eyebrow: 'Свод города', title: 'Правила сервера', lead: 'Начиная игру, вы соглашаетесь со всеми правилами проекта. Незнание правил не освобождает от ответственности.', bg: 'assets/codex/rules.webp', crumbs: 'Правила' }) + `
<section class="content"><div class="wrap"><div class="rsrch panel"><input type="search" class="rsrch-in" placeholder="Найти в правилах: кража, смерть персонажа, драка, оскорбления…" aria-label="Поиск по правилам"><span class="rsrch-n muted"></span><div class="rsrch-hints">${["кража", "смерть персонажа", "бой", "оскорбления", "читы", "возраст"].map(h => `<button type="button" data-rq="${h}">${h}</button>`).join("")}</div></div>${R.map((r, i) => `<section class="rule-sec" id="r-${r.id}"><h2><span class="n">§ ${i + 1}</span>${r.title}</h2><div class="body">${r.html}</div></section>`).join('')}</div></section>`;
}
/* ---------- поиск по правилам: по словам и по смыслу ---------- */
// Слова сравниваются по основе (без окончаний), а запрос расширяется близкими по смыслу словами.
const RULE_SYN = [
  ['бой', 'драк', 'сраж', 'битв', 'атак', 'напад', 'пвп', 'pvp', 'поедин', 'дуэл'],
  ['смерт', 'убийств', 'убит', 'убива', 'ck', 'ск', 'перманент', 'гибел', 'умер'],
  ['краж', 'вор', 'воров', 'ограб', 'граб', 'обокр', 'украс', 'укра', 'мародер', 'лут'],
  ['оскорб', 'мат', 'токсич', 'руга', 'бран', 'униж', 'хамств', 'травл'],
  ['чит', 'баг', 'эксплойт', 'абуз', 'дюп', 'уязвим'],
  ['стро', 'постро', 'баз', 'здан', 'дом', 'жиль'],
  ['метагейм', 'мг', 'мета'],
  ['павергейм', 'пг', 'pg'],
  ['рп', 'ролев', 'отыгр', 'roleplay'],
  ['nrp', 'нрп', 'ooc', 'оос', 'вне рол'],
  ['бан', 'наказ', 'варн', 'предупрежд', 'мут', 'кик', 'блокир'],
  ['возраст', 'лет', 'взросл', 'несовершеннолет', '18', '21'],
  ['квент', 'анкет', 'персонаж', 'биограф'],
  ['похищ', 'плен', 'заложн', 'связ', 'пыт'],
  ['маг', 'заклин', 'плетен', 'люмерит'],
  ['торг', 'продаж', 'рын', 'деньг', 'монет', 'обмен'],
  ['голос', 'войс', 'микрофон', 'войс-чат'],
  ['реклам', 'спам', 'флуд'],
  ['администрац', 'админ', 'мастер', 'модератор', 'жалоб', 'тикет', 'обращен']
];
const RU_END = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'иях', 'ией', 'ию', 'ия', 'ие', 'ий', 'ах', 'ях', 'ов', 'ев', 'ей', 'ой', 'ый', 'ая', 'яя', 'ое', 'ее', 'ые', 'ую', 'юю', 'ом', 'ем', 'ам', 'ям', 'ться', 'тся', 'ть', 'ти', 'ет', 'ит', 'ут', 'ют', 'ат', 'ят', 'ал', 'ил', 'ла', 'ло', 'ли', 'ся', 'сь', 'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь'];
const ruStem = w => { w = w.toLowerCase().replace(/ё/g, 'е'); if (w.length <= 3) return w; for (const e of RU_END) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length); return w; };
const ruWords = t => (t.toLowerCase().replace(/ё/g, 'е').match(/[a-zа-я0-9]+/g) || []);
function ruleTerms(q) {
  const stems = ruWords(q).filter(w => w.length > 1).map(ruStem);
  const groups = stems.map(st => { const g = RULE_SYN.find(gr => gr.some(x => st.startsWith(x) || x.startsWith(st) && st.length >= 3)); return g ? [...new Set([st, ...g])] : [st]; });
  return groups;
}
function mountRuleSearch() {
  const box = $('.rsrch'); if (!box) return;
  const inp = $('.rsrch-in', box), cnt = $('.rsrch-n', box);
  const secs = $$('.rule-sec');
  const items = secs.map(sec => ({ sec, els: $$('.body p, .body li, .body h3, .body h4, .body tr, .body dd, .body dt', sec).filter(e => !e.querySelector('p, li')) }));
  items.forEach(it => it.els.forEach(e => { e.dataset.raw = e.innerHTML; e.dataset.words = ruWords(e.textContent).map(ruStem).join(' '); }));
  const reset = () => { items.forEach(it => { it.sec.hidden = false; it.els.forEach(e => { e.classList.remove('rs-hit', 'rs-dim'); e.innerHTML = e.dataset.raw; }); }); cnt.textContent = ''; };
  const mark = (e, groups) => {
    const all = groups.flat().filter(x => x.length >= 2).sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!all.length) return;
    const re = new RegExp('(^|[^a-zа-яё0-9])((?:' + all.join('|') + ')[a-zа-яё0-9]*)', 'gi');
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach(n => { const t = n.nodeValue; if (!re.test(t)) return; re.lastIndex = 0; const span = document.createElement('span'); span.innerHTML = esc(t).replace(re, '$1<mark>$2</mark>'); n.replaceWith(...span.childNodes); });
  };
  let tm = null;
  const run = () => {
    const q = inp.value.trim(); reset(); if (q.length < 2) return;
    const groups = ruleTerms(q); let hits = 0, first = null;
    items.forEach(it => {
      let any = false;
      it.els.forEach(e => {
        const ws = e.dataset.words.split(' ');
        const ok = groups.every(g => g.some(x => ws.some(w => w.startsWith(x) || (x.length >= 4 && x.startsWith(w) && w.length >= 3))));
        e.classList.toggle('rs-hit', ok); e.classList.toggle('rs-dim', !ok);
        if (ok) { any = true; hits++; mark(e, groups); first = first || e; }
      });
      it.sec.hidden = !any;
    });
    cnt.textContent = hits ? `Найдено пунктов: ${hits}` : 'Ничего не нашлось — попробуй другое слово';
  };
  inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 180); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const h = $('.rs-hit'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  $$('[data-rq]', box).forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.rq; run(); inp.focus(); }));
}
function pageDiscord() {
  const r = (window.RULES || []).find(x => x.id === 'discord') || { html: '' };
  return head({ eyebrow: 'Сообщество', title: 'Правила Discord', lead: 'Как общаться на сервере проекта, какие каналы для чего и куда писать администрации.', bg: 'assets/codex/rules.webp', crumbs: 'Правила' }) + `
<section class="content"><div class="wrap"><div class="rsrch panel"><input type="search" class="rsrch-in" placeholder="Найти в правилах: кража, смерть персонажа, драка, оскорбления…" aria-label="Поиск по правилам"><span class="rsrch-n muted"></span><div class="rsrch-hints">${["кража", "смерть персонажа", "бой", "оскорбления", "читы", "возраст"].map(h => `<button type="button" data-rq="${h}">${h}</button>`).join("")}</div></div><section class="rule-sec"><h2><span class="n">§</span>Правила сообщества</h2><div class="body">${r.html}</div></section></div></section>`;
}
/* ---------- Лаунчер: файл лежит в launcher/, адрес launcher/config.json вшит в программу — не менять ---------- */
const LAUNCHER = { file: 'launcher/ChroniclesLauncherSetup.exe', sha: 'AAAFB38164A0F390707AE41F20E87B987A541E3FB03C0B01820F3BD6C0465149' };
const IS_WIN = /Windows NT/i.test(navigator.userAgent);
// кнопка-пластина: на Windows скачивает Setup, на остальных ведёт на страницу лаунчера
const lnPlate = () => `<a class="ln-plate" ${IS_WIN ? `href="${LAUNCHER.file}" download` : 'href="#launcher"'}><img src="assets/launcher-emblem.webp" alt="" width="84" height="84"><span class="ln-txt"><b>${IS_WIN ? 'Скачать лаунчер' : 'Лаунчер сервера'}</b><small>${IS_WIN ? 'Windows 10/11 · 64-bit' : 'Только для Windows'}</small></span><svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${IS_WIN ? 'M12 3v12m-5-5 5 5 5-5M4 20h16' : 'M5 12h14m-6-6 6 6-6 6'}"/></svg></a>`;
const launcherBtn = () => `<div class="ln-cta">${lnPlate()}${IS_WIN ? '<a class="ln-more" href="#launcher">Как установить</a>' : '<p class="ln-only">Лаунчер работает только на Windows. Скачай его с компьютера.</p>'}</div>`;
// полоса с лаунчером для анкеты и «Как начать играть»
const launcherBar = text => `<aside class="panel ln-bar" aria-label="Лаунчер сервера"><div><h3>Лаунчер Меттенхейма</h3><p class="muted">${text}</p></div>${launcherBtn()}</aside>`;
function launcherHTML() {
  const steps = [
    ['Скачай Setup', 'Бери файл только с нашего сайта.'],
    ['Выбери папку и нажми «Установить»', 'Права администратора не нужны.'],
    ['Запусти Steam, затем лаунчер', 'Войди в аккаунт, на котором есть Conan Exiles.'],
    ['Дождись модов', 'Лаунчер сам подпишет тебя на недостающие моды и скачает их.'],
    ['Нажми «ИГРАТЬ»', 'Когда прозвучит сигнал и появится «Проверено», можно заходить на сервер.']
  ];
  return `<section class="panel ln-panel" aria-labelledby="lnTitle">
  <div class="ln-top"><div><div class="eyebrow">Вход на сервер</div><h2 id="lnTitle">Лаунчер Меттенхейма</h2><p class="muted">Скачивает моды и подключает к серверу.</p></div>
  ${IS_WIN ? lnPlate() : '<p class="ln-only">Лаунчер только для Windows. Открой эту страницу на компьютере, чтобы скачать его.</p>'}</div>
  <dl class="ln-req"><div><dt>Система</dt><dd>Windows 10/11, 64-bit</dd></div><div><dt>Игра</dt><dd>Steam и Conan Exiles Enhanced</dd></div><div><dt>Моды</dt><dd>около 50 ГБ</dd></div><div><dt>Свободное место</dt><dd>примерно 105 ГБ</dd></div></dl>
  <ol class="ln-steps">${steps.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
  <div class="ln-warn"><b>Предупреждение Windows</b><p>У файла нет цифровой подписи, поэтому Windows SmartScreen может показать предупреждение. Скачивай лаунчер только с нашего сайта.</p>
  <p class="ln-sha">SHA-256 файла: <code>${LAUNCHER.sha}</code></p></div>
</section>`;
}
function pageStart() {
  const steps = [
    ['Познакомься с миром', 'Меттенхейм живёт между двумя заводами и двумя взглядами на будущее. Прочитай о городе, Люмерите и домах Талбот и Дорн.', 'city', 'Открыть город'],
    ['Выбери народ и класс', 'Люди, полуэльфы, дворфы, гоблины, орки или инферналы. Пять классов: Боец, Плут, Маг, Стрелок и Инженер. Посмотри древо развития своего класса. Часть мест ограничена — смотри выше.', 'races', 'Изучить народы'],
    ['Прочитай правила', 'Ознакомься с правилами сообщества и ролевой игры, прежде чем вступать в сцену.', 'rules', 'Правила сервера'],
    ['Собери анкету', 'Выбери сторону, происхождение и предысторию, напиши квенту. Войди в личный кабинет через Discord и отправь квенту мастерам — ответ придёт в кабинет и в личку.', 'anketa', 'Открыть анкету'],
    ['Дождись решения мастеров', 'Мастер прочитает квенту и примет её, вернёт на доработку или отклонит. Решение придёт в кабинет и в личку Discord. После принятия бот откроет тебе личный канал персонажа, выдаст роли и сменит ник на «номер | имя».', 'cabinet', 'Личный кабинет'],
    ['Подключись', 'Скачай лаунчер, дождись «Проверено» и нажми «ИГРАТЬ». Зайти на сервер и создать персонажа можно сразу, ещё до проверки квенты. Выйти за пределы начальной локации можно только после того, как мастера одобрят квенту. Требования и порядок установки — ниже на этой странице.', 'launcher', 'Страница лаунчера']
  ];
  return head({ eyebrow: 'Первые шаги', title: 'Как начать играть', lead: 'От знакомства с городом до первой ролевой сцены — шаг за шагом.', bg: 'assets/codex/archive.webp', crumbs: 'Начать' }) + subnav(START_NAV, 'start') + `
<section class="content"><div class="wrap">${launcherBar('Моды весят около 50 ГБ. Поставь лаунчер заранее, пока мастера читают квенту.')}<div class="panel start-slots"><div class="eyebrow">Ограниченные места</div><h3>Не все роли бесконечны</h3><div class="ss-grid"><div><b>7</b><span>Инферналы</span></div><div><b>7</b><span>Проклятые</span></div><div><b>15</b><span>Гоблины</span></div><div><b>7</b><span>Орки</span></div></div><p class="muted">Счётчики свободных мест — в анкете. Пока квента на проверке, место держится за тобой.</p></div><ol class="steps" style="list-style:none;padding:0;margin:0;max-width:820px">${steps.map(([t, d, r, b], i) => `<li class="panel step reveal" style="animation-delay:${i * 70}ms"><div class="num">${i + 1}</div><div><h3>${t}</h3><p>${d}</p><p style="margin-top:12px"><a class="btn small ghost" href="#${r}">${b}</a></p></div></li>`).join('')}</ol>${launcherHTML()}</div></section>`;
}
function pageFaq() {
  return head({ eyebrow: 'Помощь игрокам', title: 'Частые вопросы', lead: 'Собранные вопросы о сервере, персонажах, классах и ремесле.', bg: 'assets/codex/archive.webp', crumbs: 'Начать' }) + subnav(START_NAV, 'faq') + `
<section class="content"><div class="wrap" style="max-width:860px">${M.faq.map(g => `<div class="faq-group"><h3>${g.group}</h3>${g.items.map(([q, a]) => `<details class="qa"><summary>${q}</summary><div>${a.includes('<ul>') ? a.replace(/<b>(Плюсы|Минусы)<\/b>/g, '<p><b>$1</b></p>') : `<p>${a}</p>`}</div></details>`).join('')}</div>`).join('')}</div></section>`;
}

/* ================= НАРОДЫ ================= */
function pageRaces() {
  const R = M.relations;
  return head({ eyebrow: 'Расы Лимна', title: 'Расы нового города', lead: 'Выбери расу и узнай его историю — а потом реши, какую историю начнёшь ты.', bg: 'assets/codex/peoples.webp', crumbs: 'Народы' }) + subnav(PEOPLE_NAV, 'races') + `
<section class="content"><div class="wrap">
<div class="grid2">${M.peoples.map(p => { const o = p.origins[0]; return `<a class="link-card" href="#people-${p.id}" style="min-height:300px"><div class="bg" style="background-image:url('assets/codex/peoples.webp');opacity:.18"></div><img src="${charImg(o.folder, 'male', 'fighter')}" alt="" style="position:absolute;right:0;bottom:0;height:100%;width:auto;max-width:55%;object-fit:contain;z-index:1;filter:drop-shadow(0 0 20px var(--house-glow))"><div style="max-width:55%"><div class="eyebrow">${p.origins.length > 1 ? p.origins.map(x => x.name).join(' · ') : p.footnote ? 'Для игры: ' + p.origins[0].name.toLowerCase() : 'Один народ'}</div><h3 style="font-size:34px">${p.name}</h3><p>${p.short}</p></div></a>`; }).join('')}</div>
<div class="sec-head" style="margin-top:70px"><div class="eyebrow">Кто кого терпит</div><h2>Отношения народов</h2><p>Как народы относятся друг к другу в Меттенхейме. Нажми на ячейку, чтобы прочитать подробности. Строка — кто относится, столбец — к кому.</p></div>
<div class="legend" style="margin-bottom:12px"><span class="t-ally">● союз</span><span class="t-calm">● терпимость</span><span class="t-tense">● напряжение</span><span class="t-foe">● вражда</span></div>
<div class="panel rel" style="padding:8px 12px"><table><thead><tr><th></th>${R.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${R.rows.map(([who, ...cells], i) => `<tr><td>${who}</td>${cells.map(([t, l, d], j) => `<td>${t === 'self' ? `<span class="t-self mono" style="font-size:12px">${l}</span>` : `<button class="rel-cell t-${t}" data-rel="${i}-${j}" aria-pressed="false">${l}</button>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<div class="note" id="relOut" style="margin-top:14px">Выбери ячейку таблицы.</div>
</div></section>`;
}
function mountRaces() {
  $$('[data-rel]').forEach(b => b.addEventListener('click', () => {
    const [i, j] = b.dataset.rel.split('-').map(Number), row = M.relations.rows[i], cell = row[j + 1];
    $$('[data-rel]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#relOut').innerHTML = `<b>${row[0]} → ${M.relations.cols[j]}: ${cell[1]}.</b> ${cell[2]}`;
  }));
}
function pagePeople(id) {
  const p = M.peoples.find(x => x.id === id) || M.peoples[0];
  const idx = M.peoples.indexOf(p), next = M.peoples[(idx + 1) % M.peoples.length];
  return head({ eyebrow: 'Расы Лимна', title: p.name, lead: p.short, bg: 'assets/codex/peoples.webp', crumbs: '<a href="#races">Расы</a>' }) + subnav(PEOPLE_NAV, 'people-' + p.id) + `
<section class="content"><div class="wrap">
${p.id === 'goblins' ? '<img class="wide-art" src="assets/art/head-goblins.webp" alt="">' : p.id === 'orcs' ? '<img class="wide-art" src="assets/art/head-orcs.webp" alt="Орочья семья после смены в Ржавых кварталах">' : ''}<div class="prose" style="margin-bottom:30px">${p.about.map(t => `<p class="lead" style="font-size:18px">${t}</p>`).join('')}</div>
${p.origins.length > 1 ? `<div class="origin-tabs" id="oTabs" role="tablist">${p.origins.map((o, i) => `<button class="chip" role="tab" data-ot="${o.id}" aria-pressed="${i === 0}"><img src="${o.emblem}" alt="">${o.name}</button>`).join('')}</div>` : ''}
<div id="oView" style="margin-top:20px"></div>
${p.footnote ? `<aside class="note" style="margin-top:34px">${p.footnote.img ? `<img src="${p.footnote.img}" alt="" loading="lazy" style="width:100%;border-radius:6px;margin:0 0 14px;display:block">` : ''}<strong>${p.footnote.title}</strong>${p.footnote.text.map(t => `<p style="margin:8px 0 0">${t}</p>`).join('')}</aside>` : ''}
<p style="margin-top:40px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#anketa">Создать персонажа</a><a class="btn ghost" href="#people-${next.id}">Следующий народ: ${next.name} →</a></p>
</div></section>`;
}
// Подробный лор культуры: одежда, аристократия, дома с девизами, особенностями, хроникой и культом
function loreHTML(L) {
  return `<div class="lore-block">
  <div class="grid2">${L.clothes.map(([t, intro, items]) => `<article class="panel"><span class="ctrl-label">${t}</span><p class="muted" style="font-size:14.5px;margin:4px 0 8px">${intro}</p>${ul(items)}</article>`).join('')}</div>
  <div class="sec-head" style="margin-top:44px"><div class="eyebrow">Аристократия</div><h2>Великие дома</h2><p>${L.nobility}</p></div>
  <div class="lore-houses">${L.houses.map(h => `<article class="panel lore-house${h.crest ? ' has-crest' : ''}">${h.crest ? `<img class="lore-crest" src="${h.crest}" alt="Герб: ${h.name}" loading="lazy">` : ''}<h3>${h.name}</h3>${h.motto ? `<div class="lore-motto">«${h.motto}»</div>` : ''}<p>${h.text}</p>
    <span class="ctrl-label">Особенности</span>${ul(h.features)}
    ${h.chronicle ? `<span class="ctrl-label">Хроника дома</span><ol class="lore-chron">${h.chronicle.map(([y, n, d]) => `<li><b>${y} — ${n}.</b> ${d}</li>`).join('')}</ol>` : ''}
    ${h.cult ? `<a class="lore-cult" href="#faith">Культ дома: <b>${h.cult}</b> — в главе «Вера» →</a>` : ''}</article>`).join('')}</div></div>`;
}
function phrasesHTML(L, sub) {
  if (!L) return '';
  const col = (t, rows) => rows && rows.length ? `<div class="panel"><span class="ctrl-label">${t}</span><dl class="phr-list">${rows.map(([w, m]) => `<div><dt>${w}</dt><dd>${m}</dd></div>`).join('')}</dl></div>` : '';
  return `<section class="phr" style="margin-top:28px"><div class="eyebrow">Разговорник</div><h3 style="font-family:var(--f-display);font-weight:400;font-size:28px;margin:4px 0 6px">${L.lang}</h3><p class="muted" style="margin:0 0 14px">${L.note}</p>
${L.basic ? `<div class="panel phr-basic" style="margin-bottom:18px"><span class="ctrl-label">Самое нужное</span><dl class="phr-list">${L.basic.map(([w, m]) => `<div><dt>${w}</dt><dd>${m}</dd></div>`).join('')}</dl></div>` : ''}<div class="grid3">${col('Слова', L.words)}${col('Обычные фразы', L.phrases)}${col('Ругательства', L.curses)}</div>${sub ? phrasesHTML(sub) : ''}</section>`;
}
function mountPeople(id) {
  const p = M.peoples.find(x => x.id === id) || M.peoples[0];
  let g = 'male', c = 'fighter';
  const show = oid => {
    const o = p.origins.find(x => x.id === oid) || p.origins[0];
    const pics = []; for (const gg of ['male', 'female']) for (const cc of ['fighter', 'rogue', 'mage', 'shooter', 'engineer']) pics.push([gg, cc]);
    const rk = RACE_KEY[p.id + '-' + o.id];
    $('#oView').innerHTML = `${rk ? `<figure class="race-banner"><img src="assets/races/race-${rk}.webp" alt="${p.name} · ${o.name}" loading="lazy"><figcaption><span class="eyebrow">${p.name}</span><b>${o.name}</b></figcaption></figure>` : ''}<div class="people-hero">
      <div class="reveal" style="display:grid;gap:18px">
        <div><div class="eyebrow">${p.name} · ${o.name}</div><h2 style="font-size:clamp(32px,4vw,48px);margin:6px 0 8px">${o.tagline}</h2><p class="lead" style="font-size:18px">${o.culture}</p></div>
        ${o.stats ? `<div><span class="ctrl-label">Расовые бонусы</span><div class="stat-list">${o.stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div></div>` : ''}
        <div class="panel"><span class="ctrl-label">Облик</span>${ul(o.look).replace('<ul>', '<ul style="margin:0;padding-left:18px;color:var(--smoke)">')}</div>
        <div><span class="ctrl-label">Таланты народа · черта, порыв и наследие</span><div class="talents">${o.talents.map(([k, n, d], ti) => `<div class="panel talent${ICO(`talent-${RACE_KEY[p.id + '-' + o.id]}-${ti + 1}`) ? ' has-ic' : ''}">${icoImg(`talent-${RACE_KEY[p.id + '-' + o.id]}-${ti + 1}`, 'tal-ic')}<div class="eyebrow">${k}</div><h4 style="font-family:var(--f-display);font-weight:400;font-size:21px;margin:4px 0">${n}</h4><p class="muted" style="font-size:15px">${d}</p></div>`).join('')}</div></div>
        ${o.houses && !o.lore ? `<div><span class="ctrl-label">${o.houses.length > 1 ? 'Великие дома' : 'Особенность'}</span><div class="${o.houses.length === 4 ? 'grid2' : 'grid3'}">${o.houses.map(([n, d]) => `<div class="panel"><h4 style="font-family:var(--f-display);font-weight:400;font-size:19px;margin-bottom:4px">${n}</h4><p class="muted" style="font-size:14px">${d}</p></div>`).join('')}</div></div>` : ''}
      </div>
      <div><div class="people-stage"><img id="pFig" src="${charImg(o.folder, g, c)}" alt="${o.name}"></div>
        <div class="gallery" style="margin-top:8px">${pics.map(([gg, cc]) => `<button data-pic="${gg}-${cc}" aria-pressed="${gg === g && cc === c}" aria-label="${gg === 'male' ? 'Мужчина' : 'Женщина'}, ${M.classes.find(x => x.id === cc).name}"><img src="${charImg(o.folder, gg, cc)}" alt="" loading="lazy"></button>`).join('')}</div></div>
    </div>${phrasesHTML((M.phrases || {})[p.id], o.id === 'dark' && M.phrases && M.phrases[p.id] ? M.phrases[p.id].dark : null)}${p.infernal ? `<div style="margin-top:28px">${kingLinks(o.id)}</div>` : ''}${o.lore ? loreHTML(o.lore) : ''}`;
    $$('[data-pic]').forEach(b => b.addEventListener('click', () => { [g, c] = b.dataset.pic.split('-'); $('#pFig').src = charImg(o.folder, g, c); $$('[data-pic]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); play('card'); }));
  };
  $$('[data-ot]').forEach(b => b.addEventListener('click', () => { $$('[data-ot]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); show(b.dataset.ot); }));
  show(p.origins[0].id);
}

const ICO = id => (window.MH_ICON && window.MH_ICON(id)) || '';
const icoImg = (id, cls) => ICO(id) ? `<img class="${cls}" src="${ICO(id)}" alt="" loading="lazy">` : '';
const RACE_KEY = { 'humans-west': 'human-west', 'humans-east': 'human-east', 'humans-south': 'human-south', 'humans-mett': 'human-mettenheimer', 'elves-high': 'elf-high', 'elves-wood': 'elf-wood', 'elves-dark': 'elf-drow', 'dwarves-dwarf': 'dwarf', 'goblins-urban': 'goblin-urban', 'orcs-urban': 'orc-urban', 'goblins-tribal': 'goblin-tribal', 'infernals-fire': 'infernal-fire', 'infernals-ice': 'infernal-ice' };
const KIND_ICON = { 'ОСН': 'act-main', 'ДОП': 'act-bonus', 'РЕАКЦИЯ': 'act-reaction', 'ПАС': 'act-passive' };
const RES_ICON = { fighter: 'res-temper', rogue: 'res-cunning', mage: 'res-charge', shooter: 'res-focus', engineer: 'res-parts' };
const STATUS_ICON = { 'Отравление': 'st-poison', 'Кровотечение': 'st-bleed', 'Горение': 'st-burn', 'Обморожение': 'st-frost', 'Без сознания': 'st-unconscious', 'Связан': 'st-bound', 'Оглушение': 'st-stun', 'Очарование': 'st-charm', 'Истощение': 'st-exhaust', 'Сильное истощение': 'st-exhaust', 'Усталость': 'st-fatigue', 'Страх': 'st-fear', 'Паралич': 'st-paralysis', 'Обездвижен': 'st-immobile', 'Сбит с ног': 'st-prone' };
const TURN_ICON = ['act-main', 'act-bonus', 'act-move'];

/* ================= КЛАССЫ / СИСТЕМЫ ================= */
function pageClasses(id) {
  return head({ eyebrow: 'Пять путей', title: 'Классы', lead: 'У каждого класса свои способности и стартовая точка на общем древе развития. Маг развивается по пяти школам.', bg: 'assets/codex/arcane-v2.webp', crumbs: 'Классы' }) + subnav(CLS_NAV, 'classes') + `
<section class="content"><div class="wrap"><div class="class-tabs" role="tablist">${M.classes.map(c => `<button class="class-tab" role="tab" data-cls="${c.id}" aria-selected="${c.id === (id || 'fighter')}"><img src="${c.emblem}" alt="">${c.name}${c.isNew ? ' <span class="tag house">новый</span>' : ''}</button>`).join('')}</div><div id="clsView"></div></div></section>`;
}
function mountClasses(id) {
  let g = 'male';
  const show = cid => {
    const c = M.classes.find(x => x.id === cid) || M.classes[0];
    $$('[data-cls]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.cls === c.id)));
    const sc = (M.classScene || {})[c.id];
    $('#clsView').innerHTML = `${sc ? `<div class="cls-scene reveal"><img src="${sc}" alt="${c.name}"><span>${c.name}</span></div>` : ''}<div class="class-view reveal"><div class="class-art"><img id="cFig" src="${charImg('mettenheimer', g, c.id)}" alt="${c.name}"></div>
    <div class="class-info"><div class="eyebrow">Класс${c.isNew ? ' · новый в этой сессии' : ''}</div><h2>${c.name}</h2>
      <div class="facts"><div><small>Роль</small><b>${c.role}</b></div><div><small>Ресурс</small><b>${c.resource}</b></div><div><small>Дистанция</small><b>${c.range}</b></div></div>
      <p class="lead" style="font-size:18px">${c.text}</p>
      <div><span class="ctrl-label">Кубы класса — их качают малые узлы древа</span><div class="chips">${(c.cubes || []).map(s => `<span class="chip">${s}</span>`).join('')}</div></div>
      <div><span class="ctrl-label">${c.id === 'mage' ? 'Базовые плетения' : 'Способности класса'}</span><div class="abilities">${c.abilities.map(([n, k, d], i) => `<div class="ability${ICO(`ability-${c.id}-${i + 1}`) ? ' has-ic' : ''}">${icoImg(`ability-${c.id}-${i + 1}`, 'ab-ic')}<div><span class="k">${icoImg(k === 'РЕСУРС' ? RES_ICON[c.id] : KIND_ICON[k], 'k-ic')}${String(i + 1).padStart(2, '0')} · ${k}</span><b>${n}</b><p>${d}</p></div></div>`).join('')}</div></div>
      ${c.schools ? `<div><span class="ctrl-label">Школы развития</span><div class="chips">${c.schools.map(s => `<span class="chip">${s}</span>`).join('')}</div></div>` : `<div><span class="ctrl-label">Развитие</span><p class="muted">Класс задаёт стартовую точку на общем древе. Дальше персонаж берёт общие способности и может уйти в ветви других классов.</p></div>`}
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#tree-${c.id}">Древо талантов</a><button class="btn ghost" id="cSwap">Показать ${g === 'male' ? 'женский' : 'мужской'} образ</button></div>
    </div></div>`;
    $('#cSwap').addEventListener('click', () => { g = g === 'male' ? 'female' : 'male'; show(c.id); });
  };
  $$('[data-cls]').forEach(b => b.addEventListener('click', () => { play('card'); history.replaceState(null, '', '#class-' + b.dataset.cls); show(b.dataset.cls); }));
  show(id || 'fighter');
}
function pageTree() { return `<h1 class="sr-only">Древо талантов</h1><div id="treeMount"></div>`; }
function pageHealing() { return head({ eyebrow: 'Системы · лекарь', title: 'Лекари и травмы', lead: 'После боя в Меттенхейме остаются не только шрамы. Травмы бывают лёгкие, средние и тяжёлые, а лекари — трёх тиров: чем выше тир, тем больше коек и тем тяжелее раны, которые он берёт без риска.', bg: 'assets/codex/faith.webp', crumbs: 'Классы и системы' }) + subnav(CLS_NAV, 'healing') + `<section class="content"><div class="wrap" id="healMount"></div></section>`; }
function pageEloquence() { return head({ eyebrow: 'Системы · социальные сцены', title: 'Красноречие', lead: 'Как тебя слушают, зависит от того, как ты выглядишь. Бросок — d20, а одежда задаёт к нему бонус, духи и баня дают временный +1, а украшения — особые умения и бонус за полный комплект.', bg: 'assets/codex/history.webp', crumbs: 'Классы и системы' }) + subnav(CLS_NAV, 'eloquence') + `<section class="content"><div class="wrap" id="eloqMount"></div></section>`; }
/* ---------- Характеристики (кубы) ---------- */
const STATS = [
  ['Боевые навыки', 'Насколько хорошо персонаж сражается.', [
    ['Атака', 'Атака оружием и немагическими навыками.'],
    ['Защита', 'Защита от немагических атак.'],
    ['Магия', 'Атака заклинаниями и магическим оружием.'],
    ['Маг. защита', 'Защита от магии и магического оружия.'],
    ['Инициатива', 'Скорость реакции и очередь хода в бою.']]],
  ['Тело', 'Физическое развитие.', [
    ['Атлетичность', 'Сила рук и ног, захваты, переноска тяжестей, прыжки.'],
    ['Ловкость', 'Лазанье, акробатика, отмычки и взлом замков, карманные кражи.'],
    ['Скрытность', 'Оставаться незамеченным, прятаться, бесшумно двигаться.'],
    ['Стойкость', 'Терпеть боль, держать удар: Оглушение, сбивание с ног, тяжёлые травмы.'],
    ['Иммунитет', 'Сопротивление ядам, болезням, Гнили, смогу, интоксикации и мутагенам.', 1]]],
  ['Разум', 'Знания и умения.', [
    ['Образование', 'История, языки, математика, чертежи, знание мира.'],
    ['Ремесло', 'Создание предметов, ловушек, оружия, брони, еды и зелий.'],
    ['Механика', 'Машины, паровые механизмы, Люмерит, протезы, конструкты, механические замки и ловушки.', 1],
    ['Медицина', 'Лечение, травмы, яды и противоядия.']]],
  ['Воля', 'Сила духа.', [
    ['Собранность', 'Держать бой под ударами и в стрессе — против людей и против чудовищ. Порог 13, если атака врага 16+, помеха на следующую Атаку и Защиту при провале.'],
    ['Самообладание', 'Сопротивление страху, внушению, ментальной магии, голосу проклятия и Гнили.', 1],
    ['Внимательность', 'Заметить важное, найти скрытое, распознать ложь и дурные намерения.']]],
  ['Облик', 'Как тебя видят. Очками не покупается, +1 к Разуму сюда не идёт.', [
    ['Красноречие', 'Убеждение и торговля. Растёт от одежды и украшений, на древе — только узел «Подвешенный язык». Раса может дать минус.'],
    ['Запугивание', 'Напугать, надавить, заставить отступить. Даёт только раса: орки +5, Проклятые +3 и преимущество.']]]
];
const DICE_RULES = [
  ['d20 + куб', 'Любая проверка — d20 плюс бонус нужного куба. Порог назначает мастер: 10 — легко, 13 — обычно, 16 — трудно, 18+ — почти невозможно. 20 — крит, 1 — провал.'],
  ['Попадание', 'Атака — d20 + Атака против d20 + Защита цели. Ничья за защитником. Магия так же: d20 + Магия против d20 + Маг. защита.'],
  ['Урон', 'Урон считается в ЕУ и идёт от оружия. Добавочного урона по умолчанию нет: его дают только особые условия, улучшения оружия и способности (1d4 или 1d6).'],
  ['Крит', '20 на атаке — крит: +1d6 урона. Если у приёма уже есть свой добавочный куб, крит не добавляет второй — бросается один, больший.'],
  ['Удача', 'Отдельный главный атрибут без навыков. Кубик Удачи — d20 + Удача, когда исход решает случай: находка, осечка, повезло или нет.'],
  ['Рулетка', 'Для чистого случая — 1d100: игрок заранее говорит «больше 50» или «меньше 50». Угадал — исход в его пользу.'],
  ['Кап +10', 'Бонус к любому кубу из всех источников вместе — раса, древо, предметы, еда, зелья, протезы — не выше +10. Лишнее сгорает.'],
  ['Ресурсы', 'ОЗ 10, ОВ 10, ОД 4 тайла у всех на старте. Растут от брони, древа и проклятий.']
];
/* ---------- Личная репутация у Домов ---------- */
// Ступень, название, награда у Талбота, награда у Дорна. Общий пул фракции открывает тиры для всего Дома, личная ступень — доступ для тебя.
const REP_STEPS = [
  ['I', 'Чужак', 'Мастерские Талбота принимают тебя как любого заказчика.', 'Заводы Дорна продают тебе только гражданское.'],
  ['II', 'Знакомый', 'Протезы II тира и импланты органов — если общий пул их уже открыл.', 'Оружие II тира со скидкой в лавках Дорна.'],
  ['III', 'Свой', 'Бесплатный ремонт протезов в мастерских Талбота.', 'Военный патент: мушкеты, винтовки и тяжёлая броня без вопросов охраны Домов.'],
  ['IV', 'Доверенный', 'Протезы III тира — если общий пул их уже открыл.', 'Оружие III тира и паровые доспехи — из материалов, открытых пулом.'],
  ['V', 'Голос Дома', 'Место за столом Жёлтых в Совете: твоё слово учитывают при решениях Дома.', 'Место за столом Красных в Совете: твоё слово учитывают при решениях Дома.']
];
const REP_RULES = [
  ['Как растёт', 'Очки репутации дают задания Дома, поставки, защита его людей и сцены в его интересах: мастер начисляет 1–3 за событие. Ступень II — 5 очков, III — 15, IV — 30, V — 50 и решение главы Дома.'],
  ['Цена', 'Каждая новая ступень у одного Дома снимает 3 очка у другого. Встать за обоих можно, но выше III у второго Дома не подняться.'],
  ['Личное и общее', 'Общий пул фракции открывает тиры для всего Дома. Личная ступень решает, пустят ли к ним тебя.']
];
/* ---------- Броня и урон ---------- */
const ARMOR_RULES = [
  ['КБ', 'Класс брони снижает урон от физических атак: оружия, снарядов, ударов и взрывов. КБ вычитается один раз из всего урона атаки — вместе с добавочными 1d4 и 1d6.'],
  ['Минимум 1', 'Попадание всегда наносит минимум 1 урона, какой бы ни была броня.'],
  ['Удар в щель', 'Целиться в сочленения доспеха: −4 к Атаке, но КБ не снижает урон этого удара.'],
  ['Дробящее и бронебойное', 'Булава, кастет, паровой молот и механический арбалет снижают КБ цели на 1 при своём ударе.'],
  ['Крит мимо брони', '20 на атаке пробивает доспех: КБ не снижает урон крита.'],
  ['Мимо брони', 'КБ не снижает урон от заклинаний, Люмерита и статусов — Горения, Кровотечения, Отравления, Обморожения.'],
  ['Защита от магии', 'От заклинаний защищает Маг. защита, от статусов — спасброски: Стойкость, Иммунитет и другие по описанию эффекта. Магический барьер и Мистический заслон поглощают магический урон.'],
  ['Смешанный урон', 'Если в атаке есть и сталь, и магия, урон делится: основной урон оружия идёт под КБ, добавка от Люмерита или магии — мимо КБ.']
];
const COMBAT_COND = [
  ['Со спины или с фланга', '+1 урона, если цель не видит удара или занята другим противником.'],
  ['По беззащитному', '+1 урона по цели, которая сбита с ног или Оглушена.'],
  ['Заточка и закалка', '+1 урона от улучшения оружия (одно на оружие) — см. Оружейную.'],
  ['Не больше +2', 'Особые условия складываются, но вместе дают не больше +2 урона за удар.']
];
const START_RULES = [
  ['10 очков', 'При создании персонажа раздай 10 очков. Навык +1 стоит 1 очко, на старте не выше +3.'],
  ['Атрибут', '+1 к атрибуту (Боевые, Тело, Разум, Воля) стоит 3 очка и даёт +1 ко всем его навыкам. На старте — только один раз.'],
  ['Не покупается', 'Красноречие, Запугивание и Удача очками не берутся: Облик дают раса и одежда, Удачу — только мастер.'],
  ['С расой до +5', 'Вместе с расовыми плюсами навык на старте не выше +5. Лишнее сгорает — мастер проверяет при одобрении анкеты.'],
  ['Класс', 'Стартовый класс бесплатный. Второй класс открывается на древе за 50 опыта.']
];
const XP_RULES = [
  ['Онлайн', '1 опыт за каждые 2 часа на сервере, не больше 3 в день.'],
  ['Социальный ивент', '3 опыта.'],
  ['Боевой ивент', 'Простой — 5 опыта, сложный — 7.'],
  ['Работа', '5 опыта в неделю за работу на предприятии.'],
  ['Темп', 'Активный игрок получает около 30 опыта в неделю: узел древа каждые 3–4 дня, полное древо примерно за сезон.']
];
const DMG_SPLIT = [
  ['Физика — КБ работает', ['Удары холодным оружием', 'Пули, болты, стрелы, картечь', 'Осколки гранат и шрапнель', 'Приёмы оружием: Сокрушение, Рывок, Заряд в упор', 'Добавочные 1d4 и 1d6 от приёмов']],
  ['Магия и статусы — мимо КБ', ['Заклинания школ: Искра, Кипящая кровь и другие', 'Разряд Люмерита инженера', '+1 ЕУ от Люмеритовой жилы и люмеритовых пуль', 'Отголосок печати инферналов', 'Урон от Горения, Кровотечения, Отравления, Обморожения']]
];
const DMG_EXAMPLES = [
  ['Двуручный меч по латнику', '5 ЕУ − КБ 2 = 3 урона.'],
  ['Сокрушение по латнику', '5 ЕУ + 1d6 (выпало 3) − КБ 2 = 6 урона.'],
  ['Кинжал по латнику', '2 ЕУ − КБ 2 = 0 → минимум 1 урона.'],
  ['Булава по латнику', '3 ЕУ − (КБ 2 − 1 дробящее) = 2 урона.'],
  ['Меч в щель лат', 'Атака с −4, но 3 ЕУ проходят целиком — 3 урона.'],
  ['Меч со спины', '3 ЕУ + 1 условие − КБ 0 = 4 урона.'],
  ['Меч с Люмеритовой жилой', '3 ЕУ стали − КБ 2 = 1 урона, плюс 1 ЕУ Люмерита мимо КБ — итого 2.'],
  ['Искра по латнику', '2 ЕУ магией — КБ не учитывается, 2 урона и Горение, если цель не прошла Стойкость.']
];
function statsHTML() {
  return `<div class="st-grid">${STATS.map(([a, d, list]) => `<article class="panel st-card"><div class="eyebrow">Атрибут</div><h3>${a}</h3><p class="muted" style="font-size:14px;margin:0 0 10px">${d}</p>${list.map(([n, t, isNew]) => `<div class="st-row"><b>${n}${isNew ? ' <em class="st-new">новый</em>' : ''}</b><span>${t}</span></div>`).join('')}</article>`).join('')}
    <article class="panel st-card st-luck"><div class="eyebrow">Главный атрибут</div><h3>Удача</h3><p class="muted" style="font-size:14px">Без навыков. Бросается отдельно, когда исход решает случай, а не умение. Очками и древом не поднимается: Удача — только награда мастера.</p></article></div>`;
}
function pageSystem() {
  return head({ eyebrow: 'Справочник сцены', title: 'Ролевая система', lead: 'Кубы, характеристики, ход и состояния. Найди нужное правило прямо во время сцены.', bg: 'assets/codex/deck.webp', crumbs: 'Классы' }) + subnav(CLS_NAV, 'system') + `
<section class="content"><div class="wrap">
<div class="sec-head"><div class="eyebrow">Как бросаем</div><h2>Кубы и проверки</h2><p>Основной кубик один — d20 с плюсами. Сверху — только 1d4 и 1d6 урона, а для случая — Удача и рулетка 1d100. Место травмы бросают на d5.</p></div>
<div class="cards-list">${DICE_RULES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Броня и урон</div><h2>Сталь и магия</h2><p>Броня держит сталь, но не магию. Танка в латах вскрывают заклинания, яды и огонь.</p></div>
<div class="cards-list">${ARMOR_RULES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="grid2" style="margin-top:24px">${DMG_SPLIT.map(([t, list]) => `<article class="panel"><h3 style="font-size:22px;margin:0 0 10px">${t}</h3>${list.map(x => `<p class="muted" style="margin:0;padding:8px 0;border-top:1px solid rgba(214,162,63,.15)">${x}</p>`).join('')}</article>`).join('')}</div>
<h3 style="font-size:20px;color:var(--house-hi);margin:28px 0 10px">Примеры расчёта</h3>
<div class="cards-list">${DMG_EXAMPLES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Тяжело, но быстро</div><h2>Особые условия</h2><p>Бой с равным противником — 4–6 ходов. Лишний урон не берётся из воздуха: его дают позиция, беззащитность цели и хорошее оружие.</p></div>
<div class="cards-list">${COMBAT_COND.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Характеристики</div><h2>Атрибуты и навыки</h2><p>Каждый навык — это куб: бонус, который прибавляется к d20. Бонус к атрибуту целиком (+1 к Телу) добавляется ко всем его навыкам. Облик и Удача очками не покупаются.</p></div>
${statsHTML()}
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Анкета</div><h2>Стартовые кубы</h2><p>Так раздаются очки при создании персонажа. Основной куб на старте — около +4…+5: обычный порог 13 проходится в 60–65% случаев.</p></div>
<div class="cards-list">${START_RULES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Рост</div><h2>Опыт</h2><p>Опыт тратится на узлы древа. Больше всего его дают сцены и ивенты, онлайн — лишь понемногу.</p></div>
<div class="cards-list">${XP_RULES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Структура хода</div><h2>Действия в ходу</h2><p>Каждый игрок в бою получает несколько типов действий. Некоторые способности требуют основное или дополнительное действие.</p></div>
<div class="grid3">${M.turn.map(([t, d], i) => `<div class="panel">${icoImg(TURN_ICON[i], 'turn-ic')}<div class="eyebrow">${i + 1} из 3</div><h3 style="font-size:24px;margin:6px 0 8px">${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Статусы</div><h2>Состояния персонажа</h2><p>На персонаже может находиться не более двух дебаффов одновременно.</p></div>
${M.statuses.map(g => `<h3 style="font-size:20px;color:var(--house-hi);margin:20px 0 10px">${g.group}</h3><div class="cards-list">${g.items.map(([n, d]) => `<div class="cardrow${ICO(STATUS_ICON[n]) ? ' has-ic' : ''}">${icoImg(STATUS_ICON[n], 'st-ic')}<b>${n}</b><p>${d}</p></div>`).join('')}</div>`).join('')}
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Механизм случая</div><h2>Кубики</h2></div>
${diceHTML()}
</div></section>`;
}
function pageForge() { return head({ eyebrow: 'Мастерская · заготовка', title: 'Оружейная', lead: 'Выбери оружие, поставь особые улучшения в слоты и подбери боеприпас. Урон считается в ЕУ, дистанция — в тайлах, способности оружие получает только от улучшений.', bg: 'assets/codex/workshop-v2.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'forge') + `<section class="content"><div class="wrap" id="forgeMount"></div></section>`; }
function pageBody() { return head({ eyebrow: 'Мастерская · протезист', title: 'Протезы и конструкты', lead: 'Меттенхейм чинит людей так же, как машины. Живым ставят протезы и импланты — от простой руки до нейроускорителя, — пока тело выдерживает нагрузку. Конструкты меняют детали целиком: ядро, каркас, оптику, руки.', bg: 'assets/codex/workshop-v2.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'body') + `<section class="content"><div class="wrap" id="bodyMount"></div></section>`; }
// Проклятые в мире: суть, как приходит проклятие, отношение города и облик по ступеням
function pageCursed() {
  const L = M.curseLore;
  return head({ eyebrow: 'Мир · Гниль', title: 'Проклятые', lead: 'Не дар и не раса. Сырая магия мира, которая прижилась в человеке — и медленно его переделывает.', bg: 'assets/codex/deck.webp', crumbs: 'Мир' }) + subnav(LORE, 'cursed') + `
<section class="content"><div class="wrap">
<div class="prose" style="margin-bottom:30px">${L.intro.map(t => `<p class="lead" style="font-size:18px">${t}</p>`).join('')}</div>
<div class="grid2">
<article class="panel"><span class="ctrl-label">Как приходит проклятие</span>${ul(L.ways)}</article>
<article class="panel"><span class="ctrl-label">Внешние признаки</span><p class="muted" style="font-size:15px">${L.signs}</p></article>
</div>
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Меттенхейм и Гниль</div><h2>Как живут проклятые в городе</h2></div>
<div class="grid2">${L.city.map(([n, d]) => `<article class="panel"><h3 style="margin:0 0 6px;font-size:20px">${n}</h3><p class="muted" style="font-size:15px;margin:0">${d}</p></article>`).join('')}</div>
<div class="sec-head" style="margin-top:56px"><div class="eyebrow">Четыре пути Гнили</div><h2>Виды проклятий</h2><p>У каждого проклятия своя суть и своя цена. Облик меняется по ступеням: чем дальше зашло проклятие, тем труднее его прятать.</p></div>
<div class="cursed-list">${M.curses.map(c => { const t = L.types[c.id]; if (!t) return ''; return `<article class="panel cursed-card cursed-${c.id}">${(M.curseArt || {})[c.id] ? `<img class="cursed-art" src="${M.curseArt[c.id]}" alt="${c.name}" loading="lazy">` : ''}
  <header class="cursed-head"><img src="${c.emblem}" alt=""><div><div class="eyebrow">Проклятие</div><h3>${c.name}</h3><p class="muted">${c.text}</p></div></header>
  <div class="cursed-body"><div><span class="ctrl-label">Суть</span><p>${t.essence}</p>
    <span class="ctrl-label">Как его получают</span><p class="muted">${t.gets}</p>
    <span class="ctrl-label">В городе</span><p class="muted">${t.city}</p>
    <span class="ctrl-label">Слабости</span><p class="muted">${t.weak}</p></div>
  <div><span class="ctrl-label">Облик по ступеням</span><ol class="cursed-look">${t.look.map((x, i) => `<li><b>${'I II III IV V'.split(' ')[i]}</b><span>${x}</span></li>`).join('')}</ol>
    <blockquote class="cult-q">«${t.quote}»</blockquote>
    <a class="btn small ghost" href="#curses" style="margin-top:14px">Развитие: ступени и цена →</a></div></div></article>`; }).join('')}</div>
<div class="panel" style="margin-top:30px"><span class="ctrl-label">Правила для игрока</span>${ul(L.rules)}</div>
<p style="margin-top:24px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#curses">Развитие проклятых</a><a class="btn ghost" href="#anketa">Создать персонажа</a></p>
</div></section>`;
}
function pageCurses() { return head({ eyebrow: 'Системы · уникальность', title: 'Развитие Проклятых', lead: 'Проклятие растёт, когда им пользуются. Пять ступеней: каждая даёт силу и берёт свою цену. Сдержать рост можно, повернуть назад — нет.', bg: 'assets/codex/deck.webp', crumbs: 'Классы и системы' }) + subnav(CLS_NAV, 'curses') + `<section class="content"><div class="wrap" id="curseMount"></div></section>`; }
function pageInventions() { return head({ eyebrow: 'Системы · инженер', title: 'Изобретения', lead: 'Помощник, боевая турель и автоматон в кейсе — три чертежа Инженера. Что они умеют и когда открываются.', bg: 'assets/codex/workshop-v2.webp', crumbs: 'Классы и системы' }) + subnav(CLS_NAV, 'inventions') + `<section class="content"><div class="wrap"><div class="sec-head"><div class="eyebrow">Чертежи инженера</div><h2>Три вида механизмов</h2><p>Чем дальше Инженер идёт по древу, тем больше слотов и сложнее чертежи. Ниже — что умеет каждый механизм.</p></div><div id="invMount"></div></div></section>`; }
function pageFactions() { return head({ eyebrow: 'Системы · Дома', title: 'Фракции', lead: 'Игроки приносят Дому очки фракции, и всё идёт в общий пул. Уровни пула открывают то, чем Дом силён: у Талботов — протезы, у Дорна — материалы для оружия.', bg: 'assets/codex/housing.webp', crumbs: 'Меттенхейм' }) + `<section class="content"><div class="wrap"><div id="factionMount"></div>
<div class="sec-head" style="margin-top:60px"><div class="eyebrow">Ступени развития</div><h2>Личная репутация у Домов</h2><p>Город помнит, на чью сторону вы встали. Репутация у Домов открывает одни двери и закрывает другие.</p></div>
<div class="grid2">${['talbot', 'dorn'].map(k => `<article class="panel"><img src="${M.houses[k].flag}" alt="" style="width:100%;height:120px;object-fit:cover;opacity:.6;margin-bottom:14px"><div class="eyebrow">${M.houses[k].side}</div><h3 style="font-size:26px;margin:6px 0 10px">Репутация: ${M.houses[k].name}</h3><div class="cards-list">${REP_STEPS.map(([n, s, t, d]) => `<div class="cardrow"><b>${n} · ${s}</b><p>${k === 'talbot' ? t : d}</p></div>`).join('')}</div></article>`).join('')}</div>
<div class="cards-list" style="margin-top:18px">${REP_RULES.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>
</div></section>`; }
function pageCooking() { return head({ eyebrow: 'Мастерская · повар', title: 'Кулинария', lead: 'Кухня города пара: от заводского кренделя до стола Домов. Брось в котелок продукты и заготовки — еда снимает Голод и даёт бафы на несколько часов.', bg: 'assets/codex/housing.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'cooking') + `<section class="content"><div class="wrap" id="cookMount"></div></section>`; }
function pageAlchemy() { return head({ eyebrow: 'Мастерская · алхимик', title: 'Алхимия', lead: 'Ремесленник куёт металл, алхимик варит то, что меняет тело и разум. Положи в колбу два-три компонента и свари зелье.', bg: 'assets/codex/arcane-v2.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'alchemy') + `<section class="content"><div class="wrap" id="alchMount"></div></section>`; }
function pageGathering() { return head({ eyebrow: 'Мастерская · добыча', title: 'Инструменты добычи', lead: 'Чем рубить, копать, срезать и разделывать. Простой инструмент на каждое дело, улучшенный — вдвое больше и доступ к редкому, а паровой бур перерабатывает руду прямо в забое.', bg: 'assets/codex/workshop.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'gathering') + `<section class="content"><div class="wrap" id="gatherMount"></div></section>`; }
function pageBlueprints() { return head({ eyebrow: 'Мастерская · знания', title: 'Чертежи ремёсел', lead: 'Станция и материалы — ещё не всё. Каждая вещь тратит чертёж своего ремесла и тира: один чертёж — одно изделие. Шесть ремёсел, три тира. Чертежи покупают, добывают, копируют и выбивают при разборке.', bg: 'assets/codex/workshop.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'blueprints') + `<section class="content"><div class="wrap" id="bpMount"></div></section>`; }
function pageRecycle() { return head({ eyebrow: 'Мастерская · ресурсы', title: 'Переработчик', lead: 'Брось сырьё в бункер — машина разберёт его на материалы. Полученное можно перерабатывать дальше. Шансы и выходы черновые.', bg: 'assets/codex/workshop-v2.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'recycle') + `<section class="content"><div class="wrap" id="recycleMount"></div></section>`; }
function pageCraft() { return head({ eyebrow: 'Мастерская · каталог', title: 'Крафт-станция', lead: 'Всё оружие, броня, улучшения и боеприпасы в одном месте — и на какой станции их делают. Рецепты появятся вместе с каталогом материалов.', bg: 'assets/codex/workshop.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'craft') + `<section class="content"><div class="wrap" id="craftMount"></div></section>`; }
function pageArmor() { return head({ eyebrow: 'Мастерская · заготовка', title: 'Бронник', lead: 'Выбери корпус — лёгкий, средний или тяжёлый — и навесь на него детали: наручи, наплечники, нагрудную пластину, поножи и накладки. У каждого корпуса своя особенность и своя уникальная деталь.', bg: 'assets/codex/workshop.webp', crumbs: 'Мастерская' }) + subnav(WORK_NAV, 'armor') + `<section class="content"><div class="wrap" id="armorMount"></div></section>`; }

/* ================= РОУТЕР ================= */
// Дома Королей на странице инферналов: каждая ссылка открывает карточку своего Дома
function kingLinks(only) {
  const row = (c, t) => `${t ? `<h3 class="inf-sub ${c}">${t}</h3>` : ''}<div class="kl-grid">${M.kings.filter(k => k.chaos === c).map(k => `<a class="kl k-${c}" href="#inferno-${k.id}"><img src="assets/seals/${k.id}.webp?v=2" alt="" width="52" height="52"><span><b>Дом ${k.gen}</b><small>${k.sin}</small></span></a>`).join('')}</div>`;
  return `<section class="panel kl-box" aria-labelledby="klTitle"><h2 id="klTitle">${only === 'ice' ? 'Ледяные Дома Инферно' : only === 'fire' ? 'Огненные Дома Инферно' : 'Дома Королей Инферно'}</h2><p class="muted">${only ? `Каждый ${only === 'ice' ? 'ледяной' : 'огненный'} инфернал принадлежит одному из этих пяти Домов.` : 'Каждый инфернал принадлежит одному из десяти Домов.'} Нажми на Дом, чтобы прочитать о его Короле, даре, клейме и голоде.</p>${only ? row(only, '') : row('fire', 'Огненные Дома') + row('ice', 'Ледяные Дома')}<a class="btn" href="#inferno">Всё об Инферно и голоде</a></section>`;
}
function pageInferno() { return head({ eyebrow: 'Расы · инферналы', title: 'Инферно и Короли', lead: 'Мир под миром. Десять великих Домов, десять грехов — и голод, который инфернал приносит с собой в Меттенхейм.', bg: 'assets/codex/peoples.webp', crumbs: 'Народы' }) + subnav(PEOPLE_NAV, 'inferno') + `<section class="content"><div class="wrap">${window.Inferno.pageHTML()}</div></section>`; }
function pageNews() { return head({ eyebrow: 'Город · на связи', title: 'Новости и события', lead: 'Анонсы из нашего Discord и календарь событий сервера. Записаться на событие можно одним нажатием.', bg: 'assets/codex/city-v2.webp', crumbs: 'Начало' }) + `<section class="content"><div class="wrap">${(M.updates || []).map(u => `<article class="panel prose" style="margin-bottom:28px"><div class="eyebrow">Обновление сайта · ${u.date}</div><h2 style="margin:6px 0 14px">${u.title}</h2><div class="cards-list">${u.items.map(([n, t]) => `<div class="cardrow"><b>${n}</b><p>${t}</p></div>`).join('')}</div></article>`).join('')}<div id="newsMount"></div></div></section>`; }
function pageHero() { return head({ eyebrow: 'Перепись Меттенхейма', title: 'Личное дело', lead: 'Открытая карточка жителя города. Квента и данные игрока остаются у мастеров.', bg: 'assets/codex/city-v2.webp', crumbs: 'Жители' }) + `<section class="content"><div class="wrap" id="heroMount"></div></section>`; }
function pageGlossary() {
  return head({ eyebrow: 'Справочник', title: 'Словарь терминов', lead: 'Короткие объяснения слов, которые встречаются в лоре и правилах Меттенхейма.', bg: 'assets/codex/archive.webp', crumbs: 'Начало' }) + `
<section class="content"><div class="wrap" style="max-width:980px"><div class="panel gl-tools"><input type="search" id="glQ" placeholder="Найти термин…" aria-label="Поиск по словарю"><span class="muted" id="glN"></span></div>
<div class="gl-list" id="glList">${M.glossary.map(([t, cat, d, link]) => `<article class="panel gl-item" data-gl="${esc((t + ' ' + d).toLowerCase())}"><div class="eyebrow">${cat}</div><h3>${t}</h3><p>${d}</p>${link ? `<a href="#${link}">Подробнее →</a>` : ''}</article>`).join('')}</div></div></section>`;
}
function mountGlossary() {
  const inp = $('#glQ'), items = $$('[data-gl]'), n = $('#glN');
  const f = () => { const v = inp.value.trim().toLowerCase(); let k = 0; items.forEach(i => { const ok = !v || i.dataset.gl.includes(v); i.hidden = !ok; k += ok; }); n.textContent = `${k} из ${items.length}`; };
  inp.addEventListener('input', f); f();
}
function pageChronicle() {
  return head({ eyebrow: 'Летопись игроков', title: 'Хроника сессии', lead: 'Что уже произошло в мире: сюжетные ветки, которые вели игроки и мастера. Читай, чтобы догнать историю.', bg: 'assets/codex/history.webp', crumbs: 'Мир' }) + subnav(CITY_NAV, 'chronicle') + `
<section class="content"><div class="wrap">${M.chronicle.length ? '' : '<article class="panel cab-empty"><h3>Летопись собирается</h3><p class="muted">Скоро здесь появятся сюжетные ветки игроков и мастеров.</p></article>'}${M.chronicle.map(b => `<article class="panel chr-branch" id="chr-${b.id}"><div class="eyebrow">${b.tag}</div><h2>${b.title}</h2><p class="lead">${b.lead}</p>${b.parts.map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('')}${b.open ? `<p class="note">${b.open}</p>` : ''}</article>`).join('')}</div></section>`;
}
function pagePrivacy() {
  return head({ eyebrow: 'Документы', title: 'Политика конфиденциальности', lead: `Какие данные собирает сайт «Хроники Меттенхейма», зачем и как ими управлять. Обновлено: ${M.privacyUpdated}.`, bg: 'assets/codex/archive.webp', crumbs: 'Документы' }) + `
<section class="content"><div class="wrap" style="max-width:860px"><div class="prose pv">${M.privacy.map(([h, ps]) => `<h2>${h}</h2>${ps.length > 1 ? `<ul>${ps.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p>${ps[0]}</p>`}`).join('')}</div></div></section>`;
}
function pageChat() { return head({ eyebrow: 'Город · на связи', title: 'Общий чат', lead: 'Один чат на сайт и Discord: пиши отсюда — сообщение увидят на сервере, ответы с сервера появятся здесь.', bg: 'assets/codex/city-v2.webp', crumbs: 'Начало' }) + `<section class="content"><div class="wrap" id="chatMount"></div></section>`; }
function pageGallery() { return head({ eyebrow: 'Город · мастерская художников', title: 'Витрина артов', lead: 'Портреты персонажей, сцены с ивентов, скетчи города. Выкладывай свои арты, ставь сердечки и пиши авторам.', bg: 'assets/codex/housing.webp' }) + `<section class="content"><div class="wrap" id="galMount"></div></section>`; }
function pageResidents() { return head({ eyebrow: 'Город · перепись', title: 'Жители Меттенхейма', lead: 'Все персонажи, чьи квенты приняли мастера. Ищи соседей, союзников и врагов для своей истории.', bg: 'assets/codex/city-v2.webp', crumbs: 'Начало' }) + `<section class="content"><div class="wrap" id="rsMount"></div></section>`; }
/* ---------- Новые страницы разделов ---------- */
function pageLauncher() {
  const help = [['Mod Mismatch', 'У клиента и сервера должны совпадать одни и те же моды, в том же порядке и тех же версиях. Это самая частая причина ошибки.'], ['Моды не докачались', 'Большие моды могут скачиваться долго. Дождитесь окончания загрузки в Steam Workshop и перезапустите Steam.'], ['Старый кэш модов', 'Отпишитесь от коллекции, перезапустите Steam, подпишитесь заново и дайте модам скачаться начисто.'], ['modlist.txt', 'Если игра зациклилась на ошибке, удаление или пересоздание локального modlist.txt помогает получить актуальный список сервера.'], ['Сервер не виден', 'Из-за провайдера или маршрутизации сервер может не отображаться. Используйте VPN или WARP.'], ['Проверка файлов', 'Если ничего не помогает, проверьте целостность файлов игры в Steam и убедитесь, что Workshop обновился.']];
  return head({ eyebrow: 'Важное · подготовка к игре', title: 'Лаунчер и моды', lead: 'Скачай, установи и заходи на сервер: моды лаунчер поставит сам.', bg: 'assets/codex/workshop.webp', crumbs: 'Важное' }) + `
<section class="content"><div class="wrap">
<div class="note" style="margin-bottom:22px"><strong>Когда можно играть.</strong> Зайти на сервер и создать персонажа можно сразу, ещё до проверки квенты. Выйти за пределы начальной локации можно только после того, как мастера одобрят квенту. Пока квента на проверке, можно освоиться в игре и подготовить персонажа.</div>
${launcherHTML()}
<p class="muted" style="margin-top:22px">Адрес сервера: <b>145.239.130.3:7790</b>.</p>
<div class="sec-head" style="margin-top:50px"><div class="eyebrow">Сборка Меттенхейма</div><h2>Список модов</h2><p>Лаунчер сам подписывает на эти моды в Steam Workshop и следит, чтобы порядок совпадал с сервером. Ставить их вручную не нужно.</p></div>
<div class="panel"><ol id="lnMods" class="ln-mods" style="columns:2;column-gap:28px;margin:0;padding-left:22px"><li class="muted">Загружаю список…</li></ol></div>
<div class="sec-head" style="margin-top:50px"><div class="eyebrow">Если что-то пошло не так</div><h2>Частые проблемы</h2><p>Обычно лаунчер решает всё сам. Если игра всё же ругается на моды, проверь пункты ниже.</p></div>
<div class="grid3">${help.map(([t, d]) => `<div class="panel"><h4 style="font-family:var(--f-display);font-size:20px;font-weight:400;margin-bottom:6px">${t}</h4><p class="muted" style="font-size:15px">${d}</p></div>`).join('')}</div>
</div></section>`;
}
function mountLauncher() {
  const ol = $('#lnMods'); if (!ol) return;
  fetch('launcher/config.json', { cache: 'no-cache' }).then(r => r.json()).then(c => {
    ol.innerHTML = (c.mods || []).map(m => `<li><a href="https://steamcommunity.com/sharedfiles/filedetails/?id=${encodeURIComponent(m.id)}" target="_blank" rel="noopener">${esc(m.name)}</a></li>`).join('');
  }).catch(() => { ol.innerHTML = '<li class="muted">Список не загрузился. Лаунчер всё равно поставит моды сам.</li>'; });
}
function pageLaws() {
  const C = M.council || { houses: [] };
  const block = (h, rows, lead) => `<h2>${h}</h2>${lead ? `<p>${lead}</p>` : ''}<div class="cards-list">${rows.map(([n, d]) => `<div class="cardrow"><b>${n}</b><p>${d}</p></div>`).join('')}</div>`;
  const seats = C.houses.map(h => [`${h.name} · <span class="muted">${h.role}</span>`, `${h.person}. ${h.sum}`]);
  return head({ eyebrow: 'Меттенхейм · власть', title: 'Городская власть и законы', lead: 'Кто правит городом, кто держит в нём оружие и за что здесь наказывают. Меттенхейм — вольный город: им правит Совет пяти Домов, а не Корона и не дом Гриммар.', bg: 'assets/codex/history.webp', crumbs: 'Меттенхейм' }) + `
<section class="content"><div class="wrap"><div class="prose">
${block('Вольный город', [
  ['Ничьё владение', 'Меттенхейм не подчиняется ни Западной Короне, ни дому Гриммар. Законы здесь пишет Совет, а спорные дела разбирает городской суд Хальтенбаумов.'],
  ['Промышленная хартия', 'Договор города с Западной Короной, а не грамота о подданстве. Корона первой получает металл, машины и оружие, а взамен признаёт вольности города и не вмешивается в его дела.']
])}
${block('Совет Меттенхейма', seats, 'Совет вырос из собрания владельцев плавилен. Сегодня за его столом сидят пять Домов. Совет пишет законы города, утверждает расходы, распределяет заказы и следит за шахтами Люмерита. Председательствует Адельхейда Хальтенбаум.')}
<p class="note">Промышленное ядро Совета — Дорны и Талботы: без их заводов город встанет. Хальтенбаумы держат казну и суд, а их охраняет Гвардия Хартии из Верхнего квартала, Мириндали — транспорт и связи с Западом, Гунты — людей Нижнего города. Подробно о каждом Доме и их отношениях — в разделе <a href="#houses">«Дома Меттенхейма»</a>.</p>
${block('Кто держит оружие', [
  ['Единой армии нет', 'У Меттенхейма нет общей городской армии. Город поделён между Красными и Жёлтыми, и на своей стороне каждый из них держит порядок сам. Третья сила — Гвардия Хартии — стоит в Верхнем квартале.'],
  ['Стальной караул · Дорны', 'Армия Дома Дорн — небольшая, но настоящая, из военных: отставные солдаты, заводская охрана, экипажи машин. Виктор учился военному делу на Западе и держит её как полк: караулы у ворот и шахт, конвой грузов, ответ за каждый пост. Сторожит Заводскую сторону и разработки Красных.'],
  ['Цифры · Талботы', 'Личная гвардия Табиты Талбот, в простонародье Сотня. Набрана из нанятых военных — ровно сто бойцов, ни одним больше: так записано в договоре. Каждый числится в реестре под своим номером, и номер — это чин: чем он меньше, тем выше боец. <b>Первый</b> командует Сотней. <b>Со второго по десятый</b> — десятники, у каждого свой десяток. <b>С одиннадцатого по сотый</b> — рядовые, и меньший номер старше большего. Повышение — это переход на освободившийся номер повыше. Если боец погибает или уходит, его номер получает следующий по старшинству, а сотый номер — новобранец. Служит по договору и уставу: охраняет завод Талботов, библиотеку с реестром и разведочные шахты Жёлтых. Каждый пост, приказ и задержание записывают в книгу.'],
  ['Гвардия Хартии · Верхний квартал', 'Третья сторона: армия, которая стоит в Верхнем квартале и защищает Хальтенбаумов: казну, городской суд и зал Совета. Ни Красным, ни Жёлтым она не служит, и поэтому за столом Совета у председателя есть сила, с которой обоим заводам приходится считаться.'],
  ['Люди Гунтов', 'Вооружённые люди Аберамы в Ржавых кварталах и Нижнем городе. Армией их не назовёшь, но за ними может выйти на площадь весь Нижний город.'],
  ['Инквизиция', 'Власти в Меттенхейме у неё нет: ни суда, ни ареста, ни казни. Инквизиторы Коллегии приезжают как гости Запада — их принимают, кормят и стараются не злить, но приказывать в городе они не могут.']
])}
${block('Законы города', [
  ['Старая вера', 'Запрещена Советом после того, как староверы срывали работу шахт Люмерита. Публичные обряды, рощи-святилища и костяные талисманы на виду — штраф, конфискация, изгнание из города.'],
  ['Магия и Люмерит', 'Плести Люмерит без разрешения Совета нельзя. Кражи и перепродажа кристаллов в обход Домов — тяжёлое преступление.'],
  ['Проклятые', 'Официально проклятых в городе «нет». Неофициально Совет ведёт их списки, а проявленное проклятие поднимает на ноги людей того Дома, на чьей стороне оно случилось.'],
  ['Оружие на улицах', 'Вооружённые отряды есть только у Домов. Чужой отряд на чужой стороне города — уже повод для разговора в Совете, а иногда и для стрельбы.']
])}
<p class="note">Наказания и порядок суда Совета будут дописаны отдельно.</p>
</div></div></section>`;
}
function pageNoctorn() {
  const N = M.limn || {};
  return head({ eyebrow: 'Мировой кодекс · проклятые земли', title: 'Нокторн', lead: 'Бывший Великий Лес, ныне Вечное проклятие. После 702 года Нокторн расширяется, а пятна Гнили появляются далеко от старой границы.', bg: 'assets/codex/archive.webp', crumbs: 'Мировой кодекс' }) + `
<section class="content"><div class="wrap"><div class="prose">
<h2>Вечное проклятие</h2>${(N.noctorn || []).map(x => `<p>${x}</p>`).join('')}
<h2>Что рождает Нокторн</h2>
<div class="grid3">
  <a class="panel link-card" href="#cursed"><div class="eyebrow">Вкладка</div><h3>Проклятые</h3><p>Доплеры, бисты, вракхиры и одержимые: кто они и как ими становятся.</p></a>
  <a class="panel link-card" href="#curses"><div class="eyebrow">Механики</div><h3>Система Проклятых</h3><p>Пять ступеней проклятия, очки и цена каждой ступени.</p></a>
  <a class="panel link-card" href="#deck"><div class="eyebrow">Вкладка</div><h3>Безделицы</h3><p>Тихие и гнилые вещицы, карты Аурица и Варна.</p></a>
</div></div></div></section>`;
}
function pageSpecial() {
  const cards = [['inferno', 'Голод и сделки инферналов', 'Эссенция, Голод, связь с Королём и дневник инфернала.'], ['deck', 'Безделицы и колоды', 'Одноразовые вещицы и карты: что дают и какую берут плату.'], ['curses', 'Ступени проклятия', 'Как растёт проклятие и как его сдерживать.'], ['system', 'Кубики и рулетка', 'Броски d4, d6, d20, d100 и рулетка удачи.'], ['factions', 'Счёт Домов и ступени', 'Общий пул фракции и личная репутация.'], ['start', 'Ограниченные места', 'Сколько инферналов, проклятых и гоблинов может быть на сервере.']];
  return head({ eyebrow: 'Мануал системы', title: 'Особые механики', lead: 'Механики, которые нужны не всем: для особых народов, проклятых и редких предметов. Собраны здесь, чтобы не искать их по разделам.', bg: 'assets/codex/arcane-v2.webp', crumbs: 'Мануал системы' }) + `
<section class="content"><div class="wrap"><div class="grid3">${cards.map(([r, t, d]) => `<a class="panel link-card" href="#${r}"><div class="eyebrow">Механика</div><h3>${t}</h3><p>${d}</p></a>`).join('')}</div></div></section>`;
}
function pageGuilds() { return head({ eyebrow: 'Город · цеха и общества', title: 'Гильдии и цеха', lead: 'Цеха, артели, ордена, службы и тайные общества Меттенхейма. Их ведут сами игроки: цели, устав, состав, объявления и летопись. Основать свою может любой, чей персонаж принят.', bg: 'assets/codex/city-v2.webp', crumbs: 'Сообщество' }) + `<section class="content"><div class="wrap" id="gdMount"></div></section>`; }
function pageGuild() { return head({ eyebrow: 'Город · гильдия', title: 'Гильдия', lead: 'Цели, устав, состав и летопись — всё, что гильдия сделала в игре.', bg: 'assets/codex/city-v2.webp', crumbs: 'Сообщество' }) + `<section class="content"><div class="wrap" id="gdMount"></div></section>`; }
function pageCabinet(mode) { const adm = mode === 'admin'; return head({ eyebrow: adm ? 'Для мастеров' : 'Для игроков', title: adm ? 'Кабинет мастера' : 'Личный кабинет', lead: adm ? 'Очередь отправленных квент. Прочитай, оставь комментарий и вынеси решение — игрок увидит его у себя в кабинете.' : 'Твои персонажи и квенты в одном месте. Пиши черновик, отправляй на проверку и получай ответ мастеров прямо здесь.', bg: 'assets/codex/history.webp', crumbs: adm ? 'Кабинет мастера' : 'Кабинет' }) + `<section class="content"><div class="wrap" id="cabMount"></div></section>`; }
const ROUTES = {
  home: [pageHome, mountHome], anketa: [pageAnketa, mountAnketa],
  chat: [pageChat, () => window.Cabinet.chat($('#chatMount'))],
  news: [pageNews, () => window.Cabinet.news($('#newsMount'))],
  hero: [pageHero, n => window.Cabinet.hero($('#heroMount'), n)],
  glossary: [pageGlossary, mountGlossary], chronicle: [pageChronicle], privacy: [pagePrivacy],
  gallery: [pageGallery, arg => window.Cabinet.gallery($('#galMount'), arg)],
  residents: [pageResidents, () => window.Cabinet.residentsPage($('#rsMount'))],
  guilds: [pageGuilds, () => window.Guilds.list($('#gdMount'))],
  rivalry: [pageRivalry], launcher: [pageLauncher, mountLauncher], laws: [pageLaws], noctorn: [pageNoctorn], special: [pageSpecial],
  guild: [pageGuild, arg => window.Guilds.page($('#gdMount'), arg)],
  inferno: [pageInferno],
  cabinet: [() => pageCabinet('player'), () => window.Cabinet.mount($('#cabMount'), 'player')], admin: [() => pageCabinet('admin'), () => window.Cabinet.mount($('#cabMount'), 'admin')],
  city: [pageCity], history: [pageHistory, mountChrono], houses: [pageHouses, () => { $$('[data-goto]').forEach(b => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.goto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); })); $$('[data-pick]').forEach(b => b.addEventListener('click', () => { if (b.dataset.pick !== house) applyHouse(b.dataset.pick, true); })); setVars(); MH.onHouse(hcards); }],
  lumerite: [pageLumerite], faith: [pageFaith], magic: [pageMagic], limn: [pageLimn], map: [pageMap, mountMap], world: [pageWorld], deck: [pageDeck, mountDeck],
  rules: [pageRules, mountRuleSearch], discord: [pageDiscord, mountRuleSearch], start: [pageStart], faq: [pageFaq], modlist: [pageLauncher, mountLauncher],
  races: [pageRaces, mountRaces], classes: [pageClasses, mountClasses], system: [pageSystem, () => mountDice($('[data-dice]').parentElement)], eloquence: [pageEloquence, () => window.Eloquence.mount($('#eloqMount'))], healing: [pageHealing, () => window.Healing.mount($('#healMount'))],
  tree: [pageTree], forge: [pageForge, () => window.Forge.mount($('#forgeMount'))], armor: [pageArmor, () => window.Armor.mount($('#armorMount'))], craft: [pageCraft, () => window.Craft.mount($('#craftMount'))], gathering: [pageGathering, () => window.Gathering.mount($('#gatherMount'))], blueprints: [pageBlueprints, () => window.Blueprints.mount($('#bpMount'))], recycle: [pageRecycle, () => window.Recycler.mount($('#recycleMount'))], alchemy: [pageAlchemy, () => window.Alchemy.mount($('#alchMount'))], cooking: [pageCooking, () => window.Cooking.mount($('#cookMount'))], body: [pageBody, () => window.BodyLab.mount($('#bodyMount'))], curses: [pageCurses, () => window.CurseLab.mount($('#curseMount'))], cursed: [pageCursed], factions: [pageFactions, () => window.Factions.mount($('#factionMount'))], inventions: [pageInventions, () => window.Inventor.mount($('#invMount'))]
};
function resolve(raw) {
  let key = raw, arg = null;
  const m = raw.match(/^(rules|people|class|tree|hero|chat|gallery|guild|inferno)-(.+)$/);
  if (m) { key = m[1] === 'class' ? 'classes' : m[1]; arg = m[2]; }
  if (key === 'rules' && arg === 'discord') { key = 'discord'; arg = null; }
  const chapter = key === 'people' ? 'people-' + arg : key;
  return { key, arg, chapter };
}
function renderChapter(id) {
  const { key, arg } = resolve(id);
  if (key === 'people') return pagePeople(arg);
  return (ROUTES[key] || ROUTES.home)[0](arg);
}
/* оборачивает главу в книжный разворот: оглавление слева, текст, «на странице» справа, листание внизу */
function bookify(view, chapter) {
  const content = $('section.content', view); if (!content) return;
  $$('.subnav', view).forEach(n => n.remove());
  const inner = content.firstElementChild; inner.classList.remove('wrap');
  const k = CHAPTERS.findIndex(c => c.id === chapter), prev = CHAPTERS[k - 1], next = CHAPTERS[k + 1];
  const doc = document.createElement('div'); doc.className = 'doc wrap';
  doc.innerHTML = `<aside class="rail" aria-label="Оглавление раздела">${partTOC(chapter)}</aside><article class="doc-main"></article><aside class="doc-toc" aria-label="На странице"></aside>`;
  const main = $('.doc-main', doc); main.append(inner);
  const pager = document.createElement('nav'); pager.className = 'pager';
  pager.innerHTML = `${prev ? `<a href="#${prev.id}"><small>‹ Назад · ${prev.part}</small><b>${prev.t}</b></a>` : '<span></span>'}${next ? `<a class="nx" href="#${next.id}"><small>${next.part} · Дальше ›</small><b>${next.t}</b></a>` : `<a class="nx" href="#anketa"><small>Готов? ›</small><b>Анкета персонажа</b></a>`}`;
  main.append(pager);
  content.replaceChildren(doc);
  // «На странице»
  const hs = $$('h2', main).filter(h => !h.closest('.pager'));
  const toc = $('.doc-toc', doc);
  if (hs.length > 1) {
    hs.forEach((h, i) => h.id = h.id || `${chapter}-s${i}`);
    toc.innerHTML = `<div class="k">На странице</div>` + hs.map(h => `<a href="#${chapter}" data-to="${h.id}">${esc(h.textContent.replace(/^§\s*\d*/, ''))}</a>`).join('');
    $$('a', toc).forEach(a => a.addEventListener('click', e => { e.preventDefault(); $('#' + a.dataset.to).scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('a', toc).forEach(a => a.classList.toggle('on', a.dataset.to === e.target.id)); }), { rootMargin: '-20% 0px -70% 0px' });
    hs.forEach(h => io.observe(h));
  } else doc.classList.add('no-toc');
  // текущая глава видна в оглавлении
  const curA = $('.rail [aria-current]', doc); if (curA) setTimeout(() => curA.scrollIntoView({ block: 'nearest' }), 0);
}
let lastRoute = null;
/* тяжёлые арты (предметы ~5 МБ, иконки ~2 МБ) грузятся только для страниц, где они нужны */
const LIGHT = new Set(['home', 'anketa', 'cabinet', 'admin', 'residents', 'guilds', 'guild', 'launcher', 'laws', 'noctorn', 'special', 'chat', 'news', 'gallery', 'hero', 'glossary', 'chronicle', 'privacy', 'city', 'history', 'limn', 'map', 'houses', 'rivalry', 'lumerite', 'faith', 'world', 'rules', 'discord', 'start', 'faq', 'modlist', 'inferno', 'races']);
const ART_V = ((document.querySelector('script[src*="app.js"]') || {}).src || '').split('?')[1] || '';
let artP = null;
const loadArt = () => artP || (artP = Promise.all(['items-art.js', 'icons-art.js'].map(f => new Promise((res, rej) => {
  const sc = document.createElement('script'); sc.src = f + (ART_V ? '?' + ART_V : ''); sc.onload = res; sc.onerror = () => { artP = null; rej(); }; document.head.appendChild(sc);
}))));
MH.loadArt = loadArt;
/* ---------- заставка главной: сначала логотип и две стороны, навигация появляется при прокрутке ---------- */
function introSync() {
  const on = document.body.classList.contains('home-mode') && innerWidth > 760;
  const hero = on && $('.hero');
  document.body.classList.toggle('intro', !!hero && scrollY < hero.offsetHeight * 0.45);
}
addEventListener('scroll', () => requestAnimationFrame(introSync), { passive: true });
addEventListener('resize', introSync);
function homeReveal() {
  const btn = $('#heroScroll'); if (btn) btn.onclick = () => { const h = $('.hero'); scrollTo({ top: h.offsetTop + h.offsetHeight - 64, behavior: 'smooth' }); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const secs = $$('#view > section:not(.hero), #view > .pipe-run');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  secs.forEach(s => { s.classList.add('rv'); io.observe(s); });
}
function route() {
  const raw = (location.hash || '#home').slice(1) || 'home';
  const { key, arg, chapter } = resolve(raw);
  if (!LIGHT.has(key) && !window.ICON_ART_DATA) {
    $('#view').innerHTML = '<div class="art-loading"><img src="assets/gear-md.webp" alt=""><p>Механизм прогревается…</p></div>';
    loadArt().then(route, () => { $('#view').innerHTML = '<div class="art-loading"><p>Не удалось загрузить страницу. Проверь интернет и обнови.</p></div>'; });
    return;
  }
  if (key === 'people') ROUTES.people = [() => pagePeople(arg), () => mountPeople(arg)];
  const r = ROUTES[key] || ROUTES.home;
  houseHooks = []; currentRoute = chapter;
  const view = $('#view');
  view.innerHTML = r[0](arg);
  if (CHAPTERS.some(c => c.id === chapter) && key !== 'tree' && key !== 'map') bookify(view, chapter);
  r[1] && r[1](arg);
  { const subs = groupSubs(groupOf(chapter)); const at = $('.doc-main', view) || $('section.content .wrap', view);
    if (subs && subs.length > 1 && at) at.insertAdjacentHTML('afterbegin', `<nav class="grp-tabs" aria-label="Вкладки раздела">${subs.map(([sid, st]) => `<a href="#${sid}"${sid === chapter ? ' aria-current="page"' : ''}>${st}</a>`).join('')}</nav>`); }
  if (chapter === 'people-infernals') { const m = $('.doc-main', view) || $('section.content .wrap', view); const tabs = m && $('.grp-tabs', m), h = '<div class="slot-box" data-slot="infernal"></div>'; if (tabs) tabs.insertAdjacentHTML('afterend', h); else if (m) m.insertAdjacentHTML('afterbegin', h); }
  if (chapter === 'people-orcs') { const m = $('.doc-main', view) || $('section.content .wrap', view); if (m) m.insertAdjacentHTML('afterbegin', '<div class="slot-box" data-slot="orc"></div>'); }
  if (chapter === 'people-goblins') { const m = $('.doc-main', view) || $('section.content .wrap', view); if (m) m.insertAdjacentHTML('afterbegin', '<div class="slot-box" data-slot="goblin"></div>'); }
  if (chapter === 'curses') { const m = $('.doc-main', view); if (m) m.insertAdjacentHTML('afterbegin', '<div class="slot-box" data-slot="curse"></div>'); }
  window.Cabinet && window.Cabinet.fillSlots(view);
  if ((key === 'home' || key === 'anketa') && window.Cabinet) window.Cabinet.anketaStatus($('#bStatus'));
  if (key === 'home' && window.Cabinet) { window.Cabinet.community($('#commMount')); window.Cabinet.live($('#liveMount')); }
  const cb = $('#cabBtn'); if (cb) { if (key === 'cabinet' || key === 'admin') cb.setAttribute('aria-current', 'page'); else cb.removeAttribute('aria-current'); }
  document.body.classList.toggle('tree-mode', key === 'tree');
  document.body.classList.toggle('map-mode', key === 'map');
  document.body.classList.toggle('home-mode', key === 'home'); introSync(); if (key === 'home') homeReveal();
  if (key === 'tree') window.Tree.mount($('#treeMount'), arg || 'fighter');
  if (!(lastRoute === 'tree' && key === 'tree')) scrollTo({ top: 0, behavior: 'instant' });
  if (key === 'inferno' && arg) { const k = document.getElementById('king-' + arg); if (k) { k.classList.add('king-hit'); k.scrollIntoView({ block: 'center', behavior: 'instant' }); } }
  markNav(key === 'inferno' ? key : raw);
  document.title = key === 'home' ? 'Хроники Меттенхейма' : ($('h1', view)?.textContent || '') + ' · Хроники Меттенхейма';
  $('#drawer').hidden = true; $('.pal')?.remove();
  lastRoute = key;
}
addEventListener('hashchange', route);
route();
/* подсветка навигации за курсором: соседние пункты ловят отблеск */
const RV = '.nav-btn, .rail a, .subnav a, .link-card, .cab-tabs button';
let rvRaf = 0, rvEv = null;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  rvEv = e; if (rvRaf) return;
  rvRaf = requestAnimationFrame(() => {
    rvRaf = 0; const ev = rvEv;
    const box = ev.target.closest && ev.target.closest('.nav, .rail, .subnav, .grid3, .cab-tabs');
    if (!box) return;
    box.querySelectorAll(RV).forEach(el => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); el.style.setProperty('--my', (ev.clientY - r.top) + 'px'); });
  });
}, { passive: true });
})();
