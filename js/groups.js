// Seznam týmů nebo míst (data/groups/<u>.json, generuje scripts/build_groups.py)
import { getUniverse, el, initials } from './data.js';
import { t, lang } from './i18n.js';

const u = getUniverse();
const params = new URLSearchParams(location.search);
const kind = params.get('k') === 'places' ? 'places' : 'teams';
if (!u) location.replace('index.html');
document.body.classList.add(u.key);

const $ = id => document.getElementById(id);
const title = t(`gr.${kind}.title`, { u: u.label });
document.title = `${title} – Comic Book Guide`;
$('title').textContent = title;
$('q').value = params.get('q') || '';
$('sort').value = params.get('sort') || 'apps';

const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let all = [];

function card(x) {
  const avatar = el('div', { class: 'avatar backdrop' });
  if (x.img) {
    const img = el('img', { src: x.img, alt: x.name, loading: 'lazy', decoding: 'async', width: 320, height: 320 });
    img.onerror = () => img.replaceWith(el('span', { class: 'initials', text: initials(x.name) }));
    avatar.append(img);
  } else avatar.append(el('span', { class: 'initials', text: initials(x.name) }));
  const n = new Set([...(x.members || []), ...(x.former || []), ...(x.other || []), ...(x.leaders || [])]).size;
  return el('a', { class: 'card', href: `group.html?u=${u.key}&k=${kind}&id=${x.id}` },
    el('div', { class: 'name', text: x.name }), avatar,
    el('div', { class: 'meta', text: t('gr.apps', { n: x.apps }) }),
    kind === 'teams' && n ? el('div', { class: 'earth', text: t('md.charsCount', { n }) }) : null);
}

function render() {
  const q = fold($('q').value.trim());
  const mode = $('sort').value;
  const p = new URLSearchParams({ u: u.key, k: kind });
  if (params.get('lang')) p.set('lang', params.get('lang'));
  if (q) p.set('q', q);
  if (mode !== 'apps') p.set('sort', mode);
  history.replaceState(null, '', `?${p}`);
  const byName = (a, b) => collator.compare(a.name, b.name);
  const cmp = { apps: (a, b) => b.apps - a.apps || byName(a, b), az: byName, za: (a, b) => -byName(a, b) }[mode];
  const list = all.filter(x => !q || x.search.includes(q)).sort(cmp);
  $('count').textContent = t('u.count', { n: list.length, total: all.length });
  $('state').textContent = list.length ? '' : t('gr.none');
  $('state').hidden = list.length > 0;
  $('grid').replaceChildren(...list.map(card));
}

try {
  const r = await fetch(`data/groups/${u.key}.json`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  all = (await r.json()).filter(x => x.kind === kind);
  for (const x of all) x.search = fold(`${x.name} ${x.page}`);
  let timer;
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 160); });
  $('sort').addEventListener('input', render);
  render();
} catch {
  $('state').textContent = t('gr.error');
  $('state').classList.add('error');
}
