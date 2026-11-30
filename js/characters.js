import { getUniverse, loadAll, ALIGNMENT, el, setImage, initials, nameOf } from './data.js';
import { t, lang } from './i18n.js';

const u = getUniverse();
if (!u) location.replace('index.html');

document.body.classList.add(u.key);
document.title = `${t('u.characters', { u: u.label })} – Comic Book Guide`;
document.getElementById('title').textContent = t('u.characters', { u: u.label });

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
$('q').value = params.get('q') || '';
$('sort').value = params.get('sort') || 'az';
$('align').value = params.get('align') || '';

let characters = [];

// Výška horní lišty (nastavuje js/nav.js) – filtr se ukotví těsně pod ni
const topbarH = () => document.querySelector('.topbar')?.offsetHeight || 0;
const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });

function sorted(list, mode) {
  // jména začínající číslem nebo znakem („3-D Man“, „"Doom-Head"“) až za písmeny
  const key = c => c.sortKey ??= c.display.replace(/^[^\p{L}\d]+/u, '');
  const byName = (a, b) => (/^\d/.test(key(a)) - /^\d/.test(key(b))) || collator.compare(key(a), key(b));
  // Postavy bez známého roku jdou vždy na konec
  const byYear = dir => (a, b) => {
    if (a.year == null && b.year == null) return byName(a, b);
    if (a.year == null) return 1;
    if (b.year == null) return -1;
    return dir * (a.year - b.year) || byName(a, b);
  };
  const cmp = { az: byName, za: (a, b) => -byName(a, b), new: byYear(-1), old: byYear(1) }[mode] || byName;
  return [...list].sort(cmp);
}

function render() {
  const q = $('q').value.trim().toLowerCase();
  const align = $('align').value;
  const mode = $('sort').value;

  const p = new URLSearchParams({ u: u.key });
  if (params.get('lang')) p.set('lang', params.get('lang'));
  if (q) p.set('q', q);
  if (mode !== 'az') p.set('sort', mode);
  if (align) p.set('align', align);
  history.replaceState(null, '', `?${p}`);

  const list = sorted(characters.filter(c =>
    (!align || c.align === align) &&
    (!q || c.search.includes(q))
  ), mode);

  $('count').textContent = t('u.count', { n: list.length, total: characters.length });
  $('state').textContent = list.length ? '' : t('u.none');
  $('state').hidden = list.length > 0;

  // karty se vykreslují po dávkách při posouvání – tisíce postav najednou by stránku zpomalily
  shown = list;
  drawn = 0;
  $('grid').replaceChildren();
  drawMore();
}

const PAGE = 96;
let shown = [];
let drawn = 0;

function card(c) {
  const a = ALIGNMENT[c.align];
  const avatar = el('div', { class: 'avatar backdrop' });
  const img = el('img', { alt: c.display, loading: 'lazy', decoding: 'async', width: 320, height: 320 });
  avatar.append(img);
  setImage(img, c, () => img.replaceWith(el('span', { class: 'initials', text: initials(c.display) })));
  return el('a', { class: 'card', href: `character.html?u=${u.key}&id=${c.id}` },
    el('div', { class: 'name', text: c.display }),
    avatar,
    el('div', { class: 'meta' },
      a ? el('span', { class: `badge ${a.cls}`, text: a.label }) : null,
      c.year ? ` · ${c.year}` : ''),
    c.earth ? el('div', { class: 'earth', text: c.earth, title: t('s.universe') }) : null);
}

function drawMore() {
  const frag = document.createDocumentFragment();
  for (const c of shown.slice(drawn, drawn + PAGE)) frag.append(card(c));
  drawn = Math.min(drawn + PAGE, shown.length);
  $('grid').append(frag);
}

// jakmile se uživatel přiblíží ke konci seznamu, dokreslí se další dávka
const sentinel = el('div', { class: 'sentinel', 'aria-hidden': 'true' });
$('grid').after(sentinel);
new IntersectionObserver(entries => {
  if (entries.some(e => e.isIntersecting) && drawn < shown.length) drawMore();
}, { rootMargin: '1200px 0px' }).observe(sentinel);

try {
  characters = await loadAll(u.key);
  for (const c of characters) {
    c.display = nameOf(c);
    c.search = [c.name, c.nameCs, c.realName, c.alias, ...(c.aliases || [])].filter(Boolean).join(' | ').toLowerCase();
  }
  // Při změně filtru odscrollovat na začátek výsledků (filtr zůstává ukotvený nahoře)
  const toResults = () => {
    const top = $('grid').getBoundingClientRect().top + scrollY - $('toolbar').offsetHeight - topbarH() - 16;
    if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
  };
  let timer;
  const update = () => { render(); toResults(); };
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 160); });
  for (const id of ['sort', 'align']) $(id).addEventListener('input', update);
  render();
} catch (e) {
  $('state').textContent = e.message;
  $('state').classList.add('error');
}
