// Seznam týmů, lokalit nebo paralelních Zemí (data/groups/<u>.json, generuje scripts/build_groups.py)
import { getUniverse, el, initials } from './data.js';
import { t, lang } from './i18n.js';

const KINDS = ['teams', 'places', 'realities'];
const u = getUniverse();
const params = new URLSearchParams(location.search);
const kind = KINDS.includes(params.get('k')) ? params.get('k') : 'teams';
if (!u) location.replace('index.html');
document.body.classList.add(u.key);

const $ = id => document.getElementById(id);
const title = t(`gr.${kind}.title`, { u: u.label });
document.title = `${title} – Comic Book Guide`;
$('title').textContent = title;
// paralelní Země se řadí podle počtu postav, ostatní podle výskytů v komiksech
const DEF_SORT = kind === 'realities' ? 'chars' : 'apps';
if (kind === 'realities') $('sort').querySelector('option[value="apps"]').replaceWith(el('option', { value: 'chars', text: t('gr.sort.chars') }));
$('q').value = params.get('q') || '';
$('sort').value = params.get('sort') || DEF_SORT;

const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const TYPES = ['city', 'country', 'building', 'region', 'planet', 'dimension', 'space', 'other'];
let all = [];
let shown = [];
let drawn = 0;
const PAGE = 96;

function card(x) {
  const avatar = el('div', { class: 'avatar backdrop' });
  if (x.img) {
    const img = el('img', { src: x.img, alt: x.name, loading: 'lazy', decoding: 'async', width: 320, height: 320 });
    img.onerror = () => img.replaceWith(el('span', { class: 'initials', text: initials(x.name) }));
    avatar.append(img);
  } else avatar.append(el('span', { class: 'initials', text: initials(x.name) }));
  const n = new Set([...(x.members || []), ...(x.former || []), ...(x.other || []), ...(x.leaders || [])]).size;
  const title = kind === 'realities' ? (x.facts || []).find(f => f[0] === 'Title')?.[1] : null;
  return el('a', { class: 'card', href: `group.html?u=${u.key}&k=${kind}&id=${x.id}` },
    el('div', { class: 'name', text: x.name }), avatar,
    el('div', { class: 'meta', text: kind === 'realities' ? t('gr.chars', { n: x.chars || 0 }) : t('gr.apps', { n: x.apps }) }),
    kind === 'teams' && n ? el('div', { class: 'earth', text: t('md.charsCount', { n }) }) : null,
    kind === 'places' && x.type ? el('div', { class: 'earth', text: t(`gr.type.${x.type}`) }) : null,
    title && title !== x.name ? el('div', { class: 'earth', text: title }) : null);
}

function drawMore() {
  $('grid').append(...shown.slice(drawn, drawn + PAGE).map(card));
  drawn = Math.min(drawn + PAGE, shown.length);
}

function render() {
  const q = fold($('q').value.trim());
  const mode = $('sort').value;
  const type = $('type').value;
  const p = new URLSearchParams({ u: u.key, k: kind });
  if (params.get('lang')) p.set('lang', params.get('lang'));
  if (q) p.set('q', q);
  if (type) p.set('type', type);
  if (mode !== DEF_SORT) p.set('sort', mode);
  history.replaceState(null, '', `?${p}`);
  const byName = (a, b) => collator.compare(a.name, b.name);
  const cmp = { apps: (a, b) => b.apps - a.apps || byName(a, b), chars: (a, b) => (b.chars || 0) - (a.chars || 0) || byName(a, b),
    az: byName, za: (a, b) => -byName(a, b) }[mode] || byName;
  shown = all.filter(x => (!q || x.search.includes(q)) && (!type || (x.type || 'other') === type)).sort(cmp);
  $('count').textContent = t('u.count', { n: shown.length, total: all.length });
  $('state').textContent = shown.length ? '' : t('gr.none');
  $('state').hidden = shown.length > 0;
  drawn = 0;
  $('grid').replaceChildren();
  drawMore();
}

const sentinel = el('div', { class: 'sentinel', 'aria-hidden': 'true' });
$('grid').after(sentinel);
new IntersectionObserver(e => { if (e.some(x => x.isIntersecting) && drawn < shown.length) drawMore(); }, { rootMargin: '1200px 0px' }).observe(sentinel);

try {
  const r = await fetch(`data/groups/${u.key}.json`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  all = (await r.json()).filter(x => x.kind === kind);
  for (const x of all) x.search = fold(`${x.name} ${x.page} ${(x.facts || []).map(f => f[1]).join(' ')}`);
  if (kind === 'places') {
    const counts = new Map();
    for (const x of all) counts.set(x.type || 'other', (counts.get(x.type || 'other') || 0) + 1);
    for (const ty of TYPES) if (counts.get(ty)) $('type').append(el('option', { value: ty, text: `${t(`gr.type.${ty}`)} (${counts.get(ty)})` }));
    $('type-label').hidden = false;
    $('type').value = params.get('type') || '';
  }
  let timer;
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 160); });
  for (const id of ['sort', 'type']) $(id).addEventListener('input', render);
  render();
} catch {
  $('state').textContent = t('gr.error');
  $('state').classList.add('error');
}
