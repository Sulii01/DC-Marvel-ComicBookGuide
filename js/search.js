// Globální hledání v horní liště: postavy, týmy, místa, události, filmy a seriály, spisovatelé a ilustrátoři.
// Data se načtou až při prvním otevření. Zkratka: „/“ nebo Ctrl+K.
import { el, loadAll, nameOf, setImage, initials } from './data.js';
import { t } from './i18n.js';

const fold = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const json = f => fetch(f).then(r => r.ok ? r.json() : []).catch(() => []);

async function loadIndex(u) {
  const [chars, events, groups, media, writers, pencilers] = await Promise.all([
    loadAll(u).catch(() => []), json(`data/events/${u}.json`), json(`data/groups/${u}.json`),
    json(`data/media/${u}.json`), json(`data/creators/writer-${u}.json`), json(`data/creators/penciler-${u}.json`)]);
  const items = [];
  const add = (group, name, href, keys, weight, extra = {}) => items.push({ group, name, href, keys: keys.map(fold).filter(Boolean), weight, ...extra });
  for (const c of chars) add('characters', nameOf(c), `character.html?u=${u}&id=${c.id}`,
    [c.name, c.alias, c.realName, c.nameCs, ...(c.aliases || [])], c.apps || 0, { char: c, sub: c.realName && c.realName !== c.name ? c.realName : c.earth });
  for (const g of groups) add(g.kind, g.name, `group.html?u=${u}&k=${g.kind}&id=${g.id}`, [g.name, g.page], g.apps * 2, { img: g.img });
  for (const e of events) add('events', e.title.en, `event.html?u=${u}&id=${e.id}`, [e.title.en, e.title.cs], 5000, { img: e.img, sub: String(e.year) });
  for (const m of media) add('media', m.name, `work.html?u=${u}&w=${encodeURIComponent(m.w)}`, [m.name, m.nameCs], (m.c?.length || 0) * 20,
    { img: m.img, sub: [m.y, t(m.k === 'tv' ? 'md.tvOne' : 'md.film')].filter(Boolean).join(' · ') });
  for (const [role, list] of [['writer', writers], ['penciler', pencilers]])
    for (const x of list) add(role === 'writer' ? 'writers' : 'pencilers', x.name,
      `creator.html?${new URLSearchParams({ u, r: role, p: x.cat.slice(0, x.cat.lastIndexOf('/')) })}`, [x.name], x.n, { img: x.img, sub: t('cr.works', { n: x.n }) });
  return items;
}

const GROUPS = [['characters', 'nav.characters', 8], ['teams', 'nav.teams', 5], ['places', 'nav.places', 5], ['realities', 'nav.realities', 4], ['events', 'nav.events', 5],
  ['media', 'nav.media', 6], ['writers', 'nav.writers', 5], ['pencilers', 'nav.pencilers', 5]];

function score(it, q) {
  let best = 0;
  for (const k of it.keys) {
    if (k === q) best = Math.max(best, 4);
    else if (k.startsWith(q)) best = Math.max(best, 3);
    else if (k.includes(` ${q}`) || k.includes(`-${q}`)) best = Math.max(best, 2);
    else if (q.length > 2 && k.includes(q)) best = Math.max(best, 1);
  }
  return best;
}

export function setupSearch(bar, u) {
  const btn = el('button', { type: 'button', class: 'search-btn', 'aria-label': t('q.open'), title: `${t('q.open')} (/)` });
  btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  bar.insertBefore(btn, bar.querySelector('.lang-switch'));

  const input = el('input', { type: 'search', class: 'search-input', placeholder: t('q.ph'), autocomplete: 'off', 'aria-label': t('q.open') });
  const close = el('button', { type: 'button', class: 'search-close', 'aria-label': t('q.close'), text: '×' });
  const results = el('div', { class: 'search-results', role: 'listbox' });
  const hint = el('p', { class: 'search-hint', text: t('q.hint') });
  const dlg = el('dialog', { class: 'search-dlg' }, el('div', { class: 'search-head' }, input, close), results, hint);
  document.body.append(dlg);

  let items = null;
  let loading = null;
  const run = () => {
    const q = fold(input.value.trim());
    if (!q || !items) { results.replaceChildren(); hint.hidden = false; return; }
    hint.hidden = true;
    const out = [];
    for (const [g, label, max] of GROUPS) {
      const hits = items.filter(it => it.group === g).map(it => [it, score(it, q)]).filter(x => x[1] > 0)
        .sort((a, b) => b[1] - a[1] || b[0].weight - a[0].weight).slice(0, max);
      if (!hits.length) continue;
      out.push(el('h3', { text: t(label) }));
      for (const [it] of hits) {
        const thumb = el('span', { class: 'search-thumb' });
        if (it.char) {
          const img = el('img', { alt: '', loading: 'lazy' });
          thumb.append(img);
          setImage(img, it.char, () => img.replaceWith(initials(it.name)));
        } else if (it.img) {
          const img = el('img', { alt: '', loading: 'lazy', src: it.img });
          img.onerror = () => img.replaceWith(initials(it.name));
          thumb.append(img);
        } else thumb.append(initials(it.name));
        out.push(el('a', { class: 'search-hit', href: it.href, role: 'option' }, thumb,
          el('span', { class: 'search-text' }, el('strong', { text: it.name }), it.sub ? el('small', { text: it.sub }) : null)));
      }
    }
    results.replaceChildren(...(out.length ? out : [el('p', { class: 'state', text: t('q.none') })]));
  };
  const open = async () => {
    if (!dlg.open) dlg.showModal();
    input.focus();
    input.select();
    if (!items) {
      results.replaceChildren(el('p', { class: 'state', text: t('gr.loading') }));
      items = await (loading ??= loadIndex(u));
      run();
    }
  };
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const a = results.querySelector('a'); if (a) location.href = a.href; }
    if (e.key === 'ArrowDown') { e.preventDefault(); results.querySelector('a')?.focus(); }
  });
  results.addEventListener('keydown', e => {
    const links = [...results.querySelectorAll('a')];
    const i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); links[Math.min(i + 1, links.length - 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? input : links[i - 1]).focus(); }
  });
  btn.onclick = open;
  close.onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  addEventListener('keydown', e => {
    const typing = /^(input|textarea|select)$/i.test(document.activeElement?.tagName || '');
    if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); open(); }
  });
}
