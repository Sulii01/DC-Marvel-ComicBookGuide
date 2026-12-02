// Seznam tvůrců (spisovatelé, později ilustrátoři) – data/creators/<role>-<u>.json, generuje scripts/build_creators.py
import { getUniverse, el, initials } from './data.js';
import { t, lang } from './i18n.js';

export const ROLES = ['writer', 'penciler'];
const u = getUniverse();
const params = new URLSearchParams(location.search);
const role = ROLES.includes(params.get('r')) ? params.get('r') : 'writer';
if (!u) location.replace('index.html');
document.body.classList.add(u.key);

const $ = id => document.getElementById(id);
const title = t(`cr.${role}.title`, { u: u.label });
document.title = `${title} – Comic Book Guide`;
$('title').textContent = title;
for (const a of $('roles').querySelectorAll('a')) {
  a.href = `creators.html?u=${u.key}&r=${a.dataset.r}${params.get('lang') ? `&lang=${params.get('lang')}` : ''}`;
  a.setAttribute('aria-pressed', String(a.dataset.r === role));
}
$('q').value = params.get('q') || '';
$('sort').value = params.get('sort') || 'works';

const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
// řadí se podle příjmení („Jonathan Hickman“ -> „Hickman Jonathan“)
const surname = n => { const p = n.replace(/\s*\(.*\)$/, '').split(' '); return p.length > 1 ? `${p.at(-1)} ${p.slice(0, -1).join(' ')}` : n; };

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
  const p = new URLSearchParams({ u: u.key, r: role, p: x.cat.slice(0, x.cat.lastIndexOf('/')) });
  return el('a', { class: 'card', href: `creator.html?${p}` },
    el('div', { class: 'name', text: x.name }),
    avatar,
    el('div', { class: 'meta', text: t('cr.works', { n: x.n }) }));
}

function drawMore() {
  const frag = document.createDocumentFragment();
  for (const x of shown.slice(drawn, drawn + PAGE)) frag.append(card(x));
  drawn = Math.min(drawn + PAGE, shown.length);
  $('grid').append(frag);
}

function render() {
  const q = $('q').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const mode = $('sort').value;
  const p = new URLSearchParams({ u: u.key, r: role });
  if (params.get('lang')) p.set('lang', params.get('lang'));
  if (q) p.set('q', q);
  if (mode !== 'works') p.set('sort', mode);
  history.replaceState(null, '', `?${p}`);

  const byName = (a, b) => collator.compare(a.key, b.key);
  const cmp = { works: (a, b) => b.n - a.n || byName(a, b), az: byName, za: (a, b) => -byName(a, b) }[mode];
  shown = all.filter(x => !q || x.search.includes(q)).sort(cmp);
  $('count').textContent = t('u.count', { n: shown.length, total: all.length });
  $('state').textContent = shown.length ? '' : t('cr.none');
  $('state').hidden = shown.length > 0;
  drawn = 0;
  $('grid').replaceChildren();
  drawMore();
}

const sentinel = el('div', { class: 'sentinel', 'aria-hidden': 'true' });
$('grid').after(sentinel);
new IntersectionObserver(entries => {
  if (entries.some(e => e.isIntersecting) && drawn < shown.length) drawMore();
}, { rootMargin: '1200px 0px' }).observe(sentinel);

try {
  const r = await fetch(`data/creators/${role}-${u.key}.json`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  all = await r.json();
  for (const x of all) {
    x.key = surname(x.name);
    x.search = x.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  let timer;
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 160); });
  $('sort').addEventListener('input', render);
  render();
} catch (e) {
  $('state').textContent = t('cr.error');
  $('state').classList.add('error');
}
