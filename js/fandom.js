import { el } from './data.js';
// Načítání dat z Fandom wiki (dc.fandom.com = DC Database, marvel.fandom.com = Marvel Database).
// Texty se načítají živě, vždy s odkazem na zdroj (licence CC BY-SA).

const SUB = { dc: 'dc', marvel: 'marvel' };

export const fandomUrl = (u, title) =>
  `https://${SUB[u]}.fandom.com/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function api(u, params) {
  const p = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  const res = await fetch(`https://${SUB[u]}.fandom.com/api.php?${p}`);
  if (!res.ok) throw new Error(`Fandom HTTP ${res.status}`);
  return res.json();
}

// Obrázky na Fandomu mají tvar .../images/a/ab/Soubor.jpg/revision/latest?cb=… – zmenšenina přes scale-to-width-down
function sized(src, w) {
  if (!src) return null;
  src = src.replace(/\/revision\/latest\/scale-to-width-down\/\d+/, '/revision/latest');
  return src.includes('/revision/latest') ? src.replace('/revision/latest', `/revision/latest/scale-to-width-down/${w}`) : src;
}

const FIELDS = ['RealName', 'CurrentAlias', 'Aliases', 'Affiliation', 'Relatives', 'Universe', 'BaseOfOperations',
  'Gender', 'Height', 'Weight', 'Eyes', 'Hair', 'Citizenship', 'MaritalStatus', 'Occupation', 'Education',
  'Origin', 'PlaceOfBirth', 'Creators', 'First'];

/** Stáhne stránku postavy: obrázek z infoboxu, údaje z infoboxu a HTML dokument (pro historii). */
export async function loadFandomPage(u, title) {
  const d = await api(u, { action: 'parse', page: title, prop: 'text', redirects: '1', disableeditsection: '1' });
  const doc = new DOMParser().parseFromString(d.parse.text, 'text/html');
  const box = doc.querySelector('aside.portable-infobox');
  const fields = {};
  for (const f of FIELDS) {
    const n = box?.querySelector(`[data-source="${f}"] .pi-data-value`);
    if (!n) continue;
    n.querySelectorAll('sup, .reference, style, script').forEach(x => x.remove());
    n.querySelectorAll('br').forEach(br => br.replaceWith('; '));
    const v = n.textContent.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').replace(/(;\s*)+/g, '; ').replace(/^[;\s]+|[;\s]+$/g, '').trim();
    if (v) fields[f] = v;
  }
  const imgEl = box?.querySelector('.pi-image img, figure img, img');
  const raw = imgEl && (imgEl.closest('a')?.getAttribute('href') || imgEl.getAttribute('data-src') || imgEl.getAttribute('src'));
  return {
    title: d.parse.title,
    url: fandomUrl(u, d.parse.title),
    doc,
    fields,
    // originál (vlastní šířky typu 700 px server někdy odmítne)
    image: raw && /^https?:\/\//.test(raw) ? raw.replace(/\/scale-to-width-down\/\d+/, '') : null,
  };
}

/**
 * Seznam čísel komiksů, ve kterých se postava objevila (kategorie „<stránka>/Appearances“),
 * seřazený podle data vydání. Datum je v řadicím klíči kategorie („… A[ 2006-10-18“).
 * U velmi známých postav se načte nejvýše `max` položek.
 */
export async function loadAppearances(u, title, max = 2000) {
  const all = [];
  let cont = {};
  do {
    const d = await api(u, { action: 'query', list: 'categorymembers', cmtitle: `Category:${title}/Appearances`,
      cmlimit: '500', cmprop: 'title|sortkeyprefix', cmtype: 'page', ...cont });
    for (const m of d.query?.categorymembers || []) {
      const date = (m.sortkeyprefix || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      all.push({ title: m.title, date: date ? date[0] : null, year: date ? Number(date[1]) : null });
    }
    cont = d.continue?.cmcontinue ? { cmcontinue: d.continue.cmcontinue } : null;
  } while (cont && all.length < max);
  all.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title));
  return { list: all, complete: !cont };
}

/** Obálky pro zadaná čísla komiksů (po 50). */
export async function loadIssueCovers(u, titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    try {
      const d = await api(u, { action: 'query', titles: titles.slice(i, i + 50).join('|'),
        prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '400' });
      for (const p of d.query?.pages || []) if (p.thumbnail) out.set(p.title, sized(p.thumbnail.source, 400));
    } catch { /* bez obálek */ }
  }
  return out;
}

// „Detective Comics Vol 1 27“ -> „Detective Comics #27“ (u Vol 1), jinak „Batman Vol 3 #1“
export function issueLabel(title) {
  const m = title.match(/^(.*) Vol (\d+) (.+)$/);
  if (!m) return title;
  return m[2] === '1' ? `${m[1]} #${m[3]}` : `${m[1]} Vol ${m[2]} #${m[3]}`;
}

/* ---------------- Společné pro postavy a události ---------------- */

// Rozdělí HTML článku na sekce podle nadpisů h2
export function splitSections(doc) {
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  const sections = [];
  let cur = { title: '__intro', nodes: [] };
  for (const node of [...root.children]) {
    const h2 = node.matches('h2') ? node : node.querySelector(':scope > h2');
    if (h2 && (node.matches('h2') || node.classList.contains('mw-heading2'))) {
      sections.push(cur);
      cur = { title: h2.textContent.trim(), nodes: [] };
    } else cur.nodes.push(node);
  }
  sections.push(cur);
  return sections;
}

// Převod HTML z Wikipedie na bezpečný čistý text (bez odkazů, tabulek, poznámek)
export function toSafe(nodes) {
  const out = [];
  for (const n of nodes) {
    if (n.matches('.mw-heading3, .mw-heading4, h3, h4')) {
      const lvl = n.matches('.mw-heading4, h4') ? 'h4' : 'h3';
      out.push(el(lvl, { text: n.textContent.replace(/\[(edit|editovat)[^\]]*\]/g, '').trim() }));
    } else if (n.matches('p')) {
      const txt = n.textContent.replace(/\[\d+\]|\[[a-z]\]|\[citation needed\]|\[zdroj\?\]|\[pozn\. \d+\]/g, '').trim();
      if (txt) out.push(el('p', { text: txt }));
    } else if (n.matches('ul, ol')) {
      const list = el(n.tagName.toLowerCase());
      for (const li of n.querySelectorAll(':scope > li'))
        list.append(el('li', { text: li.textContent.replace(/\[\d+\]/g, '').trim() }));
      out.push(list);
    } else if (n.matches('div, section') && !n.matches(SKIP_BLOCK)) {
      // Marvel Database obaluje text sekce do <div class="marvel_database_section">
      out.push(...toSafe([...n.children]));
    }
  }
  return out;
}
// bloky, které nejsou souvislý text (infobox, obsah, navigace, galerie, citáty…)
const SKIP_BLOCK = '.toc, .portable-infobox, aside, .navbox, .gallery, .wikia-gallery, .quote, .references, .reflist, .thumb, figure, .noprint, .hatnote, .dablink';


export function comicCard(x) {
  const cover = el('div', { class: 'cover' }, el('span', { class: 'cover-ph', text: baseTitle(x.title) }));
  const li = el('li', { class: x.first ? 'first' : null }, cover,
    el('div', { class: 'comic-info' }, el('small', { text: x.note }), el('span', { class: 'comic-title', text: x.title })));
  return { li, cover };
}

// "Showcase #22 (October, 1959)" -> "Showcase"; "Iron Man vol. 2" -> "Iron Man"
export function baseTitle(t) {
  return t.replace(/\s*#.*$/, '').replace(/\s*\([^)]*\)\s*$/, '')
          .replace(/,?\s+vol(ume|\.)?\s*\d+.*$/i, '').replace(/[,:;\s]+$/, '').trim() || t;
}


/**
 * Další obrázky postavy z Fandomu (stránka „<postava>/Gallery“, jinak obrázky z hlavní stránky).
 * Přednost mají obrázky, na kterých je postava sama („<stránka> from …“). Vrací [{ src, thumb, title }].
 */
export async function loadGallery(u, title, max = 14) {
  const files = async page => {
    const d = await api(u, { action: 'query', generator: 'images', titles: page, gimlimit: '200',
      prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '800' }).catch(() => null);
    return (d?.query?.pages || []).filter(p => p.imageinfo?.[0]);
  };
  let list = await files(`${title}/Gallery`);
  if (list.length < 3) list = list.concat(await files(title));
  const base = title.toLowerCase();
  const good = p => {
    const i = p.imageinfo[0];
    return i.width >= 300 && i.height >= 300 && /\.(jpe?g|png|webp)$/i.test(p.title) &&
      !/\b(logo|icon|symbol|signature|textless.*variant|blank)\b/i.test(p.title);
  };
  const name = p => p.title.replace(/^File:/, '').toLowerCase();
  const score = p => (name(p).startsWith(`${base} from`) ? 0 : name(p).startsWith(base) ? 1 : name(p).includes(base) ? 2 : 3);
  const seen = new Set();
  return list.filter(good).sort((a, b) => score(a) - score(b))
    .filter(p => score(p) < 3)
    .map(p => ({ src: p.imageinfo[0].thumburl || p.imageinfo[0].url, title: p.title.replace(/^File:|\.\w+$/g, '') }))
    .filter(x => !seen.has(x.src) && seen.add(x.src))
    .slice(0, max);
}
