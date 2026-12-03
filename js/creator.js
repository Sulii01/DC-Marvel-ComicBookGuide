// Detail tvůrce (spisovatel): fotka, údaje a životopis z Fandomu, seznam komiksů s obálkami a řazením.
import { getUniverse, el, initials } from './data.js';
import { charGrid, comicList } from './cards.js';
import { loadPeople, creatorUrl } from './people.js';
import { textFor, csDate } from './texts.js';
import { t, lang, translateEnglish, translateBox } from './i18n.js';
import { loadFandomPage, loadCreatorWorks, fandomUrl, splitSections, toSafe } from './fandom.js';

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
  const pre = await textFor(u.key, 'creators', person);
  if (pre) showBio(pre.parts, fandomUrl(u.key, pre.rec.src), pre.rec.src, false);
  else renderBio(fd);
}

// Druhá role (spisovatel i ilustrátor) a postavy, které tvůrce vytvořil
async function renderPeople(key) {
  const people = await loadPeople(u.key);
  for (const [r, n] of people.r[key] || []) {
    if (r === role) continue;
    $('badges').append(el('a', { class: 'badge role other-role', href: creatorUrl(u.key, key, r) },
      `${t('cr.alsoRole')}: ${t(`cr.${r}.role`).toLowerCase()} · ${t('cr.works', { n })}`));
  }
  if (await charGrid(u.key, $('created'), people.c[key])) $('created-panel').hidden = false;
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
    if (lang === 'cs') for (const dd of tr) dd.textContent = csDate(dd.textContent).replace(/\bUnited States of America\b/g, 'USA');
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
  showBio(text, fd.url, fd.title, lang === 'cs');
}

function showBio(text, url, title, live) {
  const box = $('bio');
  box.replaceChildren(...text);
  if (text.length > 6) {
    box.classList.add('collapsed');
    const btn = el('button', { class: 'btn', type: 'button', text: t('c.showMore') });
    btn.onclick = () => { box.classList.remove('collapsed'); btn.remove(); };
    box.after(btn);
  }
  box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
    el('a', { href: url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom – ${title}` }), ' (CC BY-SA 4.0)'));
  if (live) translateBox(box);
}

/* ---------------- Komiksy ---------------- */

async function loadComics(entry) {
  const list = await loadCreatorWorks(u.key, entry.cat, entry.n).catch(() => null);
  if (!list?.length) {
    $('comics-state').textContent = t('cr.noComics');
    return;
  }
  $('comics-state').hidden = true;
  comicList(u.key, list, $('comics'), $('sort'));
  $('comics-source').append(t('ev.comicsCount', { n: list.length }), ` · ${t('c.source')}: `,
    el('a', { href: fandomUrl(u.key, `Category:${entry.cat}`), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

main().catch(() => { $('state').textContent = t('cr.error'); });
