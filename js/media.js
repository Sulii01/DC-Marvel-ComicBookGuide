// Filmy a seriály univerza (data/media/<u>.json, generuje scripts/build_media.py)
import { getUniverse, el } from './data.js';
import { t, lang } from './i18n.js';
import { comicCard } from './fandom.js';
import { franchisesOf } from './franchise.js';

const u = getUniverse();
if (!u) location.replace('index.html');
document.body.classList.add(u.key);
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const title = t('md.title', { u: u.label });
document.title = `${title} – Comic Book Guide`;
$('title').textContent = title;
$('lead').textContent = t('md.lead', { u: u.label });

const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let all = [];
let shown = [];
let drawn = 0;
const PAGE = 60;

function card(m) {
  const name = (lang === 'cs' && m.nameCs) || m.name;
  const c = comicCard({ title: name, note: [m.y, t(m.k === 'tv' ? 'md.tvOne' : 'md.film')].filter(Boolean).join(' · ') });
  const a = el('a', { href: `work.html?u=${u.key}&w=${encodeURIComponent(m.w)}`, class: 'comic-link' });
  a.append(...c.li.childNodes);
  c.li.append(a);
  if (m.img) {
    const img = el('img', { src: m.img, alt: `${t('c.poster')} – ${name}`, loading: 'lazy' });
    img.onerror = () => { img.remove(); c.cover.classList.remove('has-img'); };
    c.cover.append(img);
    c.cover.classList.add('has-img');
  }
  return c.li;
}

function drawMore() {
  $('grid').append(...shown.slice(drawn, drawn + PAGE).map(card));
  drawn = Math.min(drawn + PAGE, shown.length);
}

function render() {
  const q = fold($('q').value.trim());
  const kind = $('kind').value;
  const fr = $('fr').value;
  const mode = $('sort').value;
  const p = new URLSearchParams({ u: u.key });
  if (params.get('lang')) p.set('lang', params.get('lang'));
  for (const [k, v, d] of [['q', q, ''], ['kind', kind, ''], ['fr', fr, ''], ['sort', mode, 'new']]) if (v && v !== d) p.set(k, v);
  history.replaceState(null, '', `?${p}`);
  const byName = (a, b) => collator.compare(a.name, b.name);
  // stejný rok: podle data vydání (díla bez data až za ostatní z daného roku)
  const byYear = dir => (a, b) => (a.y == null) - (b.y == null) || dir * ((a.y || 0) - (b.y || 0))
    || (!a.d) - (!b.d) || dir * (a.d || '').localeCompare(b.d || '') || byName(a, b);
  shown = all.filter(m => (!kind || m.k === kind) && (!fr || m.fr.includes(fr)) && (!q || m.search.includes(q)))
    .sort(mode === 'az' ? byName : byYear(mode === 'old' ? 1 : -1));
  $('count').textContent = t('md.count', { n: shown.length });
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
  const r = await fetch(`data/media/${u.key}.json`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  all = await r.json();
  const counts = new Map();
  for (const m of all) {
    m.fr = franchisesOf(u.key, m);
    m.fr.forEach(f => counts.set(f, (counts.get(f) || 0) + 1));
    m.search = fold(`${m.name} ${m.nameCs || ''} ${m.y || ''}`);
  }
  for (const [f, n] of [...counts].sort((a, b) => b[1] - a[1])) $('fr').append(el('option', { value: f, text: `${f} (${n})` }));
  $('q').value = params.get('q') || '';
  $('kind').value = params.get('kind') || '';
  $('fr').value = params.get('fr') || '';
  $('sort').value = params.get('sort') || 'new';
  let timer;
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 160); });
  for (const id of ['kind', 'fr', 'sort']) $(id).addEventListener('input', render);
  render();
} catch {
  $('state').textContent = t('gr.error');
  $('state').classList.add('error');
}
