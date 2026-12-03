// Detail týmu nebo místa: obrázek, údaje, popis a historie z Fandomu, členové / obyvatelé a výskyty v komiksech.
import { getUniverse, el, initials } from './data.js';
import { t, lang, translateEnglish, translateBox } from './i18n.js';
import { loadFandomPage, loadAppearances, fandomUrl, issueLabel, splitSections, toSafe } from './fandom.js';
import { charGrid, comicList } from './cards.js';
import { loadPeople, creatorLinks } from './people.js';
import { textFor } from './texts.js';
import { loadValues, csValue } from './values.js';

const u = getUniverse();
const params = new URLSearchParams(location.search);
const kind = ['places', 'realities'].includes(params.get('k')) ? params.get('k') : 'teams';
const id = params.get('id');
if (!u || !id) location.replace('index.html');
document.body.classList.add(u.key);
const $ = x => document.getElementById(x);
// hodnoty, které se v češtině strojově překládají (ostatní jsou vlastní jména)
const TRANSLATE = new Set(['Status', 'Identity', 'Government', 'Language', 'Population']);

async function main() {
  await loadValues();
  const list = await fetch(`data/groups/${u.key}.json`).then(r => r.json());
  const g = list.find(x => x.id === id);
  if (!g) throw new Error('not found');
  document.title = `${g.name} – ${u.label} – Comic Book Guide`;
  $('kicker').append(el('a', { href: `groups.html?u=${u.key}&k=${kind}`, text: t(`gr.${kind}.title`, { u: u.label }) }));
  $('name').textContent = g.name;
  $('badges').append(...[el('span', { class: 'badge role', text: t(`gr.${kind}.kind`) }),
    g.apps ? el('span', { class: 'badge count', text: t('gr.apps', { n: g.apps }) }) : null,
    g.chars ? el('span', { class: 'badge count', text: t('gr.chars', { n: g.chars }) }) : null,
    g.type ? el('a', { class: 'badge count other-role', href: `groups.html?u=${u.key}&k=places&type=${g.type}`, text: t(`gr.type.${g.type}`) }) : null].filter(Boolean));
  $('about-title').textContent = t(`gr.${kind}.about`);
  $('state').hidden = true;
  $('content').hidden = false;

  renderPhoto(g);
  await renderInfo(g);
  if (kind === 'realities') $('related-title').textContent = t('gr.realities.related');
  if (g.residents?.length) {
    $('residents').replaceChildren(...g.residents.map(([title, img, n]) => {
      const cover = el('div', { class: 'v-img backdrop' });
      if (img) {
        const im = el('img', { src: img, alt: title, loading: 'lazy' });
        im.onerror = () => im.remove();
        cover.append(im);
      }
      return el('li', {}, el('a', { href: fandomUrl(u.key, title), target: '_blank', rel: 'noopener' },
        cover, el('strong', { text: title.replace(/\s*\([^()]*\)$/, '') }), el('span', { text: t('gr.apps', { n }) })));
    }));
    $('residents-panel').hidden = false;
  }
  for (const key of ['leaders', 'members', 'former', 'other', 'related']) {
    if (!g[key]?.length) continue;
    if (key !== 'related' && $(`${key}-title`)) $(`${key}-title`).textContent = t(`gr.${kind}.${key}`);
    charGrid(u.key, $(key), g[key]).then(n => { if (n) $(`${key}-panel`).hidden = false; });
  }
  loadComics(g);
  const pre = await textFor(u.key, 'groups', g.id);
  if (pre) return showBio(pre.parts, fandomUrl(u.key, g.page), g.page, false);
  const fd = await loadFandomPage(u.key, g.page, []).catch(() => null);
  if (fd?.image && !g.img) renderPhoto({ ...g, img: fd.image });
  renderBio(fd, g);
}

function renderPhoto(g) {
  const img = $('full');
  img.alt = g.name;
  if (!g.img) {
    img.closest('.frame').replaceChildren(el('span', { class: 'initials big', text: initials(g.name) }));
    return;
  }
  img.src = g.img.replace(/\/scale-to-width-down\/\d+/, '');
  img.onload = () => { $('hero-bg').style.backgroundImage = `url("${img.src}")`; };
  img.onerror = () => img.closest('.frame').replaceChildren(el('span', { class: 'initials big', text: initials(g.name) }));
  $('credit').replaceChildren(`${t('c.image')}: `, el('a', { href: fandomUrl(u.key, g.page), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

async function renderInfo(g) {
  const dl = $('info');
  const tr = [];
  for (const [f, v] of g.facts || []) {
    const dd = el('dd', { text: v });
    if (TRANSLATE.has(f)) tr.push(dd);
    dl.append(el('dt', { text: t(`gr.f.${f}`) }), dd);
  }
  if (g.first) {
    const issue = g.first.replace(/ #/, ' Vol 1 ');
    dl.append(el('dt', { text: t('gr.first') }), el('dd', {}, el('a', { href: fandomUrl(u.key, /Vol \d/.test(g.first) ? g.first : issue), target: '_blank', rel: 'noopener', class: 'person-link', text: issueLabel(g.first) })));
  }
  if (g.creators?.length) {
    const people = await loadPeople(u.key);
    dl.append(el('dt', { text: t('gr.creators') }), el('dd', {}, creatorLinks(u.key, people, g.creators)));
  }
  if (dl.children.length) $('info-panel').hidden = false;
  if (lang === 'cs') for (const dd of tr) dd.textContent = csValue('identity', dd.textContent);
}

function renderBio(fd, g) {
  const box = $('bio');
  const parts = [];
  if (fd) {
    const secs = splitSections(fd.doc);
    const intro = toSafe(secs.find(s => s.title === '__intro')?.nodes || []).filter(n => n.tagName === 'P' && n.textContent.length > 60);
    parts.push(...intro);
    for (const s of secs.filter(s => /overview|history|description|culture|geography|points of interest/i.test(s.title))) {
      const nodes = toSafe(s.nodes);
      if (nodes.some(n => n.tagName === 'P')) parts.push(el('h3', { text: s.title }), ...nodes);
    }
  }
  const text = parts.filter(p => !/^For (fictional|the|other) .*(visit|see)/i.test(p.textContent));
  if (!text.some(p => p.tagName === 'P')) {
    box.replaceChildren(el('p', { class: 'state', text: t('gr.noAbout') }),
      el('a', { class: 'btn', href: fandomUrl(u.key, g.page), target: '_blank', rel: 'noopener', text: t('ev.openFandom') }));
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

async function loadComics(g) {
  const res = await loadAppearances(u.key, g.page, 3000).catch(() => null);
  const list = (res?.list || []).filter(x => / Vol \d+ /.test(x.title));
  if (!list.length) { $('comics-panel').hidden = true; return; }
  $('comics-state').hidden = true;
  comicList(u.key, list, $('comics'), $('sort'));
  $('comics-source').append(t('ev.comicsCount', { n: g.apps > list.length ? g.apps : list.length }), ` · ${t('c.source')}: `,
    el('a', { href: fandomUrl(u.key, `Category:${g.page}/Appearances`), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

main().catch(() => { $('state').textContent = t('gr.error'); });
