// Detail hlavní události: vlastní shrnutí příběhu, podrobný děj z Fandomu a seznam komiksů s obálkami.
import { getUniverse, el } from './data.js';
import { t, lang, translateEnglish } from './i18n.js';
import { loadFandomPage, fandomUrl, issueLabel, splitSections, toSafe, comicCard } from './fandom.js';

const u = getUniverse();
const id = new URLSearchParams(location.search).get('id');
if (!u || !id) location.replace('index.html');
document.body.classList.add(u.key);

const $ = x => document.getElementById(x);

async function main() {
  const list = await fetch(`data/events/${u.key}.json`).then(r => r.json());
  const e = list.find(x => x.id === id);
  if (!e) throw new Error('not found');
  const name = e.title[lang] || e.title.en;
  document.title = `${name} – ${u.label} – Comic Book Guide`;
  $('kicker').textContent = `${t('nav.events')} · ${u.label} · ${e.year}`;
  $('name').textContent = name;
  if (e.title.en !== name) $('sub').textContent = e.title.en;
  for (const p of (e.lore[lang] || e.lore.en).split(/\n+/)) $('lore').append(el('p', { text: p }));

  if (e.img) {
    $('cover').src = e.img;
    $('cover').alt = name;
    $('cover').onload = () => { $('hero-bg').style.backgroundImage = `url("${e.img}")`; };
    $('cover').onerror = () => $('cover').closest('figure').hidden = true;
    $('credit').append(`${t('c.image')}: `, el('a', { href: fandomUrl(u.key, e.page), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
  } else $('cover').closest('figure').hidden = true;

  $('state').hidden = true;
  $('content').hidden = false;

  renderComics(e);
  loadDetail(e);
}

function renderComics(e) {
  const ul = $('comics');
  const cards = e.comics.map(x => {
    const card = comicCard({ title: issueLabel(x.t), note: [x.main ? t('ev.mainShort') : null, x.y].filter(Boolean).join(' · ') || t('c.comic') });
    const a = el('a', { href: fandomUrl(u.key, x.t), target: '_blank', rel: 'noopener', class: 'comic-link' });
    a.append(...card.li.childNodes);
    card.li.append(a);
    card.li.dataset.main = x.main ? '1' : '0';
    if (x.main) card.li.classList.add('first');
    if (x.img) {
      const img = el('img', { src: x.img, alt: `${t('c.cover')} – ${issueLabel(x.t)}`, loading: 'lazy' });
      img.onerror = () => { img.remove(); card.cover.classList.remove('has-img'); };
      card.cover.append(img);
      card.cover.classList.add('has-img');
    }
    return card.li;
  });
  ul.replaceChildren(...cards);
  const hasMain = e.comics.some(x => x.main);
  if (!hasMain) $('filter').hidden = true;
  $('filter').onclick = ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    $('filter').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    for (const li of cards) li.hidden = b.dataset.f === 'main' ? li.dataset.main !== '1' : b.dataset.f === 'tie' ? li.dataset.main === '1' : false;
  };
  const note = e.count > e.comics.length ? ` ${t('ev.shown', { n: e.comics.length })}` : '';
  $('comics-source').append(t('ev.comicsCount', { n: e.count }), note, ` · ${t('ev.order')} · ${t('c.source')}: `,
    el('a', { href: fandomUrl(u.key, `Category:${e.page}`), target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
}

// Podrobný děj události z Fandomu (sekce Synopsis / Summary / Plot), česky strojový překlad
async function loadDetail(e) {
  const box = $('detail');
  const fd = await loadFandomPage(u.key, e.page).catch(() => null);
  const parts = [];
  if (fd) {
    const secs = splitSections(fd.doc);
    for (const s of secs.filter(s => /synopsis|summary|plot|story|history|event/i.test(s.title))) parts.push(...toSafe(s.nodes));
    if (!parts.some(p => p.tagName === 'P')) parts.push(...toSafe(secs.find(s => s.title === '__intro')?.nodes || []));
  }
  if (!parts.some(p => p.tagName === 'P')) {
    box.replaceChildren(el('p', { class: 'state', text: t('ev.noDetail') }),
      el('a', { class: 'btn', href: fandomUrl(u.key, e.page), target: '_blank', rel: 'noopener', text: t('ev.openFandom') }));
    return;
  }
  box.replaceChildren(...parts);
  box.classList.add('collapsed');
  const btn = el('button', { class: 'btn', type: 'button', text: t('c.showAll') });
  btn.onclick = () => { box.classList.remove('collapsed'); btn.remove(); };
  box.after(btn);
  btn.after(el('p', { class: 'source' }, `${t('c.source')}: `,
    el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom – ${fd.title}` }), ' (CC BY-SA 4.0)'));
  if (lang !== 'cs') return;
  const els = [...box.querySelectorAll('p, h3, h4, li')];
  const note = el('p', { class: 'source', text: t('c.translating') });
  box.prepend(note);
  const res = await translateEnglish(els);
  if (res === 'done') { note.textContent = t('c.machine'); return; }
  const google = el('a', { class: 'btn', target: '_blank', rel: 'noopener',
    href: `https://translate.google.com/translate?sl=en&tl=cs&u=${encodeURIComponent(fd.url)}`, text: t('c.translateGoogle') });
  if (typeof res === 'function') {
    const b = el('button', { class: 'btn', type: 'button', text: t('c.translate') });
    b.onclick = async () => { b.disabled = true; b.textContent = t('c.translating'); await res().catch(() => {}); note.textContent = t('c.machine'); b.remove(); google.remove(); };
    note.replaceChildren(b, ' ', google);
  } else note.replaceChildren(t('c.untranslated'), ' ', google);
}

main().catch(() => { $('state').textContent = t('ev.error'); });
