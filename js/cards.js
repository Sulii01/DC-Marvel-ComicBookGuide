// Sdílené prvky stránek: karta postavy, mřížka postav podle ID a seznam komiksů s obálkami a řazením.
import { el, initials, setImage, nameOf, ALIGNMENT, loadAll } from './data.js';
import { t } from './i18n.js';
import { loadIssueCovers, issueLabel, fandomUrl, comicCard } from './fandom.js';

/** Karta postavy (stejná jako v seznamu postav). */
export function charCard(u, c) {
  const name = nameOf(c);
  const a = ALIGNMENT[c.align];
  const avatar = el('div', { class: 'avatar backdrop' });
  const img = el('img', { alt: name, loading: 'lazy', decoding: 'async', width: 320, height: 320 });
  avatar.append(img);
  setImage(img, c, () => img.replaceWith(el('span', { class: 'initials', text: initials(name) })));
  return el('a', { class: 'card', href: `character.html?u=${u}&id=${c.id}` },
    el('div', { class: 'name', text: name }), avatar,
    el('div', { class: 'meta' }, a ? el('span', { class: `badge ${a.cls}`, text: a.label }) : null, c.year ? ` · ${c.year}` : ''),
    c.earth ? el('div', { class: 'earth', text: c.earth }) : null);
}

/** Vyplní mřížku kartami postav podle ID; prvních `first`, zbytek po kliknutí. Vrací počet nalezených postav. */
export async function charGrid(u, grid, ids, first = 18) {
  if (!ids?.length) return 0;
  const all = await loadAll(u).catch(() => []);
  const byId = new Map(all.map(c => [c.id, c]));
  const list = ids.map(id => byId.get(id)).filter(Boolean);
  grid.append(...list.slice(0, first).map(c => charCard(u, c)));
  if (list.length > first) {
    const btn = el('button', { class: 'btn', type: 'button', text: t('cr.createdMore', { n: list.length }) });
    btn.onclick = () => { grid.append(...list.slice(first).map(c => charCard(u, c))); btn.remove(); };
    grid.after(btn);
  }
  return list.length;
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const PAGE = 48;

/**
 * Seznam komiksů [{ title, date, year }] jako karty s obálkami, po 48, s řazením podle <select>
 * (az = abecedně, new = od nejnovějšího, old = od nejstaršího).
 */
export function comicList(u, list, ul, sortSel) {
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
      const a = el('a', { href: fandomUrl(u, x.title), target: '_blank', rel: 'noopener', class: 'comic-link' });
      a.append(...card.li.childNodes);
      card.li.append(a);
      return card;
    });
    ul.append(...cards.map(c => c.li));
    if (shown >= sorted.length) more.remove(); else ul.after(more);
    const covers = await loadIssueCovers(u, slice.map(x => x.title));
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
    const mode = sortSel.value;
    sorted = [...list].sort(mode === 'new' ? byDate(-1) : mode === 'old' ? byDate(1) : byTitle);
    shown = 0;
    ul.replaceChildren();
    showNext();
  };
  more.onclick = async () => { more.disabled = true; await showNext(); more.disabled = false; };
  sortSel.addEventListener('input', render);
  render();
}
