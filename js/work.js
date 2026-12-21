// Detail filmu nebo seriálu: plakát, rok, franšíza, popis z Wikipedie a postavy z webu, které v díle vystupují.
import { getUniverse, el, loadAll } from './data.js';
import { loadPeople, creatorLinks } from './people.js';
import { t, lang, translateBox } from './i18n.js';
import { charGrid } from './cards.js';
import { franchisesOf } from './franchise.js';
import { textFor } from './texts.js';

const u = getUniverse();
const params = new URLSearchParams(location.search);
const w = params.get('w');
if (!u || !w) location.replace('index.html');
document.body.classList.add(u.key);
const $ = x => document.getElementById(x);
const wikiUrl = title => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function main() {
  const list = await fetch(`data/media/${u.key}.json`).then(r => r.json());
  const m = list.find(x => x.w === w);
  if (!m) throw new Error('not found');
  const name = m.name;
  document.title = `${name} – ${u.label} – Comic Book Guide`;
  $('kicker').append(el('a', { href: `media.html?u=${u.key}`, text: t('md.title', { u: u.label }) }));
  $('name').textContent = name;
  if (lang === 'cs' && m.nameCs && m.nameCs !== name) $('sub').textContent = m.nameCs;
  $('badges').append(el('span', { class: 'badge role', text: t(m.k === 'tv' ? 'md.tvOne' : 'md.film') }),
    m.y ? el('span', { class: 'badge count', text: String(m.y) }) : null,
    ...franchisesOf(u.key, m).map(f => el('a', { class: 'badge count other-role', href: `media.html?u=${u.key}&fr=${encodeURIComponent(f)}`, text: f })));
  $('state').hidden = true;
  $('content').hidden = false;

  const img = $('full');
  img.alt = `${t('c.poster')} – ${name}`;
  if (m.img) {
    img.src = m.img;
    img.onload = () => { $('hero-bg').style.backgroundImage = `url("${m.img}")`; };
    img.onerror = () => img.closest('figure').hidden = true;
    $('credit').append(`${t('c.poster')}: `, el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: t('md.wiki') }));
  } else img.closest('figure').hidden = true;

  charGrid(u.key, $('chars'), m.c, 24).then(n => { if (n) $('chars-panel').hidden = false; });
  loadAbout(m);
  showSource(m).catch(() => {});
}

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Komiksová předloha (data/media – pole b, generuje scripts/build_sources.py) s odkazy na postavy, události a tvůrce webu. */
async function showSource(m) {
  const b = m.b;
  if (!b) return;
  const [chars, events, people] = await Promise.all([
    b.o ? loadAll(u.key).catch(() => []) : [],
    b.s ? fetch(`data/events/${u.key}.json`).then(r => r.json()).catch(() => []) : [],
    b.by ? loadPeople(u.key) : null]);
  // postava z předlohy: nejdřív mezi postavami díla, pak podle jména v celé databázi
  const inWork = new Set(m.c);
  const byName = new Map();
  for (const c of chars) {
    const k = norm(c.name);
    const prev = byName.get(k);
    if (!prev || (inWork.has(c.id) && !inWork.has(prev.id)) || (inWork.has(c.id) === inWork.has(prev.id) && (c.apps || 0) > (prev.apps || 0))) byName.set(k, c);
  }
  const evByName = new Map(events.flatMap(e => [[norm(e.title.en), e], [norm(e.page || ''), e]]));
  const wiki = (label, page) => page ? el('a', { href: wikiUrl(page), target: '_blank', rel: 'noopener', text: label }) : label;
  const join = items => items.flatMap((x, i) => i ? [', ', x] : [x]);
  const rows = [];
  if (b.o?.length) rows.push(['md.basedOn', join(b.o.map(([label, page]) => {
    const c = byName.get(norm(label)) || byName.get(norm((page || '').replace(/\s*\(.*\)$/, '')));
    return c ? el('a', { class: 'person-link', href: `character.html?u=${u.key}&id=${c.id}`, text: label }) : wiki(label, page);
  }))]);
  if (b.chars && !b.o?.length) rows.push(['md.basedOn', [t('md.charsOf', { u: u.label })]]);
  if (b.by?.length) rows.push(['md.basedBy', creatorLinks(u.key, people, b.by)]);
  if (b.s?.length) rows.push(['md.stories', join(b.s.map(([label, page, year]) => {
    const e = evByName.get(norm(label)) || evByName.get(norm(page));
    const a = e ? el('a', { class: 'person-link', href: `event.html?u=${u.key}&id=${e.id}`, text: label }) : wiki(label, page);
    return year ? el('span', {}, a, ` (${year})`) : a;
  }))]);
  if (!rows.length) return;
  $('source').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { text: t(k) }), el('dd', {}, ...v)]));
  $('source-panel').hidden = false;
}

async function loadAbout(m) {
  const box = $('bio');
  const pre = await textFor(u.key, 'media', m.w);
  if (pre) {
    box.replaceChildren(...pre.parts);
    box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
      el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: `${t('md.wiki')} – ${m.w}` }), ' (CC BY-SA 4.0)'));
    return;
  }
  try {
    const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', prop: 'extracts',
      exintro: '1', explaintext: '1', redirects: '1', titles: m.w });
    const d = await fetch(`https://en.wikipedia.org/w/api.php?${p}`).then(r => r.json());
    const text = d.query?.pages?.[0]?.extract || '';
    const paras = text.split(/\n+/).map(s => s.trim()).filter(s => s.length > 40);
    if (!paras.length) throw new Error('empty');
    box.replaceChildren(...paras.map(s => el('p', { text: s })));
    box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
      el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: `${t('md.wiki')} – ${m.w}` }), ' (CC BY-SA 4.0)'));
    if (lang === 'cs') translateBox(box);
  } catch {
    box.replaceChildren(el('p', { class: 'state', text: t('md.noAbout') }));
  }
}

main().catch(() => { $('state').textContent = t('gr.error'); });
