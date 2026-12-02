// Detail tvůrce (spisovatel): fotka, údaje a životopis z Fandomu, seznam komiksů s obálkami a řazením.
import { getUniverse, el, initials, loadAll, setImage, nameOf, ALIGNMENT } from './data.js';
import { loadPeople, creatorUrl } from './people.js';
import { t, lang, translateEnglish, translateBox } from './i18n.js';
import { loadFandomPage, loadCreatorWorks, loadIssueCovers, issueLabel, fandomUrl, splitSections, toSafe, comicCard } from './fandom.js';

const ROLE_CAT = { writer: 'Writer', penciler: 'Penciler' };
const u = getUniverse();
const params = new URLSearchParams(location.search);
const role = ROLE_CAT[params.get('r')] ? params.get('r') : 'writer';
const person = params.get('p');
if (!u || !person) location.replace('index.html');
document.body.classList.add(u.key);

const $ = x => document.getElementById(x);
// pole infoboxu tvůrce (Marvel Database i DC Database); tr = přeložit do češtiny
const FIELDS = [['RealName'], ['Pseudonyms'], ['Gender'], ['DateOfBirth', 1], ['PlaceOfBirth', 1], ['CountryOfBirth', 1],
  ['DateOfDeath', 1], ['PlaceOfDeath', 1], ['Titles'], ['Employers'], ['First'], ['NotableCreations'], ['Creations']];

// pohlaví a profese – pevný slovník (strojový překlad dělal „Mužské“, „Head z X“)
const WORDS_CS = {
  Male: 'muž', Female: 'žena', Writer: 'spisovatel', Writers: 'spisovatel', Penciler: 'kreslíř', Penciller: 'kreslíř',
  Artist: 'výtvarník', Inker: 'inker (tušér)', Colorist: 'kolorista', Colourist: 'kolorista', Letterer: 'letterer',
  Editor: 'editor', 'Editor-in-Chief': 'šéfredaktor', 'Editor in Chief': 'šéfredaktor', 'Cover Artist': 'autor obálek',
  Producer: 'producent', Director: 'režisér', Screenwriter: 'scenárista', Novelist: 'romanopisec', Publisher: 'vydavatel',
  Plotter: 'autor námětu', Scripter: 'autor scénáře', Creator: 'tvůrce', Actor: 'herec', Executive: 'manažer',
};
const csWords = v => lang !== 'cs' ? v : v.split(/\s*([,;·])\s*/).map(w => WORDS_CS[w] ?? w)
  .join('').replace(/([,;·])/g, m => m === '·' ? ' · ' : `${m} `).replace(/^./, c => c.toUpperCase());

async function main() {
  const index = await fetch(`data/creators/${role}-${u.key}.json`).then(r => r.json()).catch(() => []);
  const entry = index.find(x => x.cat === `${person}/${ROLE_CAT[role]}`) || { name: person, cat: `${person}/${ROLE_CAT[role]}`, page: person };
  const name = entry.name;
  document.title = `${name} – ${u.label} – Comic Book Guide`;
  $('name').textContent = name;
  $('badges').append(el('span', { class: 'badge role', text: t(`cr.${role}.role`) }),
    entry.n ? el('span', { class: 'badge count', text: t('cr.works', { n: entry.n }) }) : null);
  $('comics-title').textContent = t(`cr.${role}.comics`);
  $('state').hidden = true;
  $('content').hidden = false;

  loadComics(entry);
  renderPeople(person);
  const fd = entry.page ? await loadFandomPage(u.key, entry.page, FIELDS.map(f => f[0])).catch(() => null) : null;
  renderPhoto(fd, entry, name);
  renderInfo(fd, name);
  renderBio(fd);
}

// Druhá role (spisovatel i ilustrátor) a postavy, které tvůrce vytvořil
async function renderPeople(key) {
  const people = await loadPeople(u.key);
  for (const [r, n] of people.r[key] || []) {
    if (r === role) continue;
    $('badges').append(el('a', { class: 'badge role other-role', href: creatorUrl(u.key, key, r) },
      `${t('cr.alsoRole')}: ${t(`cr.${r}.role`).toLowerCase()} · ${t('cr.works', { n })}`));
  }
  const ids = people.c[key];
  if (!ids?.length) return;
  const all = await loadAll(u.key).catch(() => []);
  const byId = new Map(all.map(c => [c.id, c]));
  const list = ids.map(id => byId.get(id)).filter(Boolean);
  if (!list.length) return;
  const grid = $('created');
  const card = c => {
    const name = nameOf(c);
    const a = ALIGNMENT[c.align];
    const avatar = el('div', { class: 'avatar backdrop' });
    const img = el('img', { alt: name, loading: 'lazy', decoding: 'async', width: 320, height: 320 });
    avatar.append(img);
    setImage(img, c, () => img.replaceWith(el('span', { class: 'initials', text: initials(name) })));
    return el('a', { class: 'card', href: `character.html?u=${u.key}&id=${c.id}` },
      el('div', { class: 'name', text: name }), avatar,
      el('div', { class: 'meta' }, a ? el('span', { class: `badge ${a.cls}`, text: a.label }) : null, c.year ? ` · ${c.year}` : ''),
      c.earth ? el('div', { class: 'earth', text: c.earth }) : null);
  };
  const FIRST = 18;
  grid.append(...list.slice(0, FIRST).map(card));
  if (list.length > FIRST) {
    const btn = el('button', { class: 'btn', type: 'button', text: t('cr.createdMore', { n: list.length }) });
    btn.onclick = () => { grid.append(...list.slice(FIRST).map(card)); btn.remove(); };
    grid.after(btn);
  }
  $('created-panel').hidden = false;
}

function renderPhoto(fd, entry, name) {
  const src = fd?.image || entry.img;
  const img = $('full');
  img.alt = name;
  const none = () => {
    img.closest('.frame').replaceChildren(el('span', { class: 'initials big', text: initials(name) }));
  };
  if (!src) return none();
  img.src = src;
  img.onload = () => { $('hero-bg').style.backgroundImage = `url("${src}")`; };
  img.onerror = none;
  if (fd) $('credit').append(`${t('c.image')}: `, el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

function renderInfo(fd, name) {
  if (!fd) return;
  const dl = $('info');
  const tr = [];
  for (const [f, translate] of FIELDS) {
    let v = fd.fields[f];
    if (!v) continue;
    v = v.replace(/\s+,/g, ',').replace(/[,;\s]+$/, '').replace(/,\s*,/g, ',');
    if (/^unknown$/i.test(v) || (f === 'RealName' && v === name) || (f === 'Pseudonyms' && v === name)) continue;
    if (f === 'Gender' || f === 'Titles') v = csWords(v);
    if (lang === 'cs') v = v.replace(/United States of America/g, 'USA');
    const dd = el('dd', { text: v });
    if (translate) tr.push(dd);
    dl.append(el('dt', { text: t(`cr.f.${f}`) }), dd);
  }
  if (dl.children.length) {
    $('info-panel').hidden = false;
    if (lang === 'cs') translateEnglish(tr);
  }
}

function renderBio(fd) {
  const box = $('bio');
  const parts = [];
  if (fd) {
    const secs = splitSections(fd.doc);
    const intro = toSafe(secs.find(s => s.title === '__intro')?.nodes || []).filter(n => n.tagName === 'P' && n.textContent.length > 60);
    parts.push(...intro);
    for (const s of secs.filter(s => /history|biography|career|life/i.test(s.title) && !/work history/i.test(s.title))) {
      const nodes = toSafe(s.nodes);
      if (nodes.some(n => n.tagName === 'P')) parts.push(el('h3', { text: s.title }), ...nodes);
    }
  }
  // poznámka „For fictional versions…“ z rozcestníku není životopis
  const text = parts.filter(p => !/^For (fictional|the) .*(visit|see)/i.test(p.textContent));
  if (!text.some(p => p.tagName === 'P')) {
    box.replaceChildren(el('p', { class: 'state', text: t('cr.noBio') }));
    if (fd) box.append(el('a', { class: 'btn', href: fd.url, target: '_blank', rel: 'noopener', text: t('ev.openFandom') }));
    return;
  }
  box.replaceChildren(...text);
  if (text.length > 6) {
    box.classList.add('collapsed');
    const btn = el('button', { class: 'btn', type: 'button', text: t('c.showMore') });
    btn.onclick = () => { box.classList.remove('collapsed'); btn.remove(); };
    box.after(btn);
  }
  box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
    el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom – ${fd.title}` }), ' (CC BY-SA 4.0)'));
  if (lang === 'cs') translateBox(box);
}

/* ---------------- Komiksy ---------------- */

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const PAGE = 48;

async function loadComics(entry) {
  let list;
  try {
    list = await loadCreatorWorks(u.key, entry.cat, entry.n);
  } catch {
    list = null;
  }
  if (!list?.length) {
    $('comics-state').textContent = t('cr.noComics');
    return;
  }
  $('comics-state').hidden = true;
  const ul = $('comics');
  const more = el('button', { class: 'btn', type: 'button', text: t('c.loadMore') });
  let sorted = [];
  let shown = 0;
  let gen = 0;   // při změně řazení se rozpracované načítání obálek zahodí

  const byTitle = (a, b) => collator.compare(a.title, b.title);
  const byDate = dir => (a, b) => {
    if (!a.date && !b.date) return byTitle(a, b);
    if (!a.date) return 1;
    if (!b.date) return -1;
    return dir * a.date.localeCompare(b.date) || byTitle(a, b);
  };

  const showNext = async () => {
    const my = gen;
    const slice = sorted.slice(shown, shown + PAGE);
    shown += slice.length;
    const cards = slice.map(x => {
      const card = comicCard({ title: issueLabel(x.title), note: x.year ? String(x.year) : t('cr.noDate') });
      const a = el('a', { href: fandomUrl(u.key, x.title), target: '_blank', rel: 'noopener', class: 'comic-link' });
      a.append(...card.li.childNodes);
      card.li.append(a);
      return card;
    });
    ul.append(...cards.map(c => c.li));
    if (shown >= sorted.length) more.remove(); else ul.after(more);
    const covers = await loadIssueCovers(u.key, slice.map(x => x.title));
    if (my !== gen) return;
    slice.forEach((x, i) => {
      const src = covers.get(x.title);
      if (!src) return;
      const img = el('img', { src, alt: `${t('c.cover')} – ${issueLabel(x.title)}`, loading: 'lazy' });
      img.onerror = () => { img.remove(); cards[i].cover.classList.remove('has-img'); };
      cards[i].cover.append(img);
      cards[i].cover.classList.add('has-img');
    });
  };

  const render = () => {
    gen++;
    const mode = $('sort').value;
    sorted = [...list].sort(mode === 'new' ? byDate(-1) : mode === 'old' ? byDate(1) : byTitle);
    shown = 0;
    ul.replaceChildren();
    showNext();
  };
  more.onclick = async () => { more.disabled = true; await showNext(); more.disabled = false; };
  $('sort').addEventListener('input', render);
  render();

  $('comics-source').append(t('ev.comicsCount', { n: list.length }), ` · ${t('c.source')}: `,
    el('a', { href: fandomUrl(u.key, `Category:${entry.cat}`), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

main().catch(() => { $('state').textContent = t('cr.error'); });
