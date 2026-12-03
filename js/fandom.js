import { el, shardOf } from './data.js';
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
export async function loadFandomPage(u, title, fieldNames = FIELDS) {
  const d = await api(u, { action: 'parse', page: title, prop: 'text', redirects: '1', disableeditsection: '1' });
  const doc = new DOMParser().parseFromString(d.parse.text, 'text/html');
  const box = doc.querySelector('aside.portable-infobox');
  const fields = {};
  for (const f of fieldNames) {
    const n = box?.querySelector(`[data-source="${f}"] .pi-data-value`);
    if (!n) continue;
    n.querySelectorAll('sup, .reference, style, script').forEach(x => x.remove());
    n.querySelectorAll('br').forEach(br => br.replaceWith('; '));
    const v = n.textContent.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').replace(/(;\s*)+/g, '; ').replace(/^[;\s]+|[;\s]+$/g, '').trim();
    if (v && !fields[f]) fields[f] = v;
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
      // DC: „… A[ 2006-10-18“, Marvel: „ 1963-09  19630702 Avengers Vol …“ (měsíc obálky, datum vydání)
      const k = m.sortkeyprefix || '';
      const d = k.match(/(\d{4})-(\d{2})-(\d{2})/) || k.match(/\b(\d{4})(\d{2})(\d{2})\b/) || k.match(/(\d{4})-(\d{2})()/);
      const date = d ? `${d[1]}-${d[2]}-${d[3] || '01'}` : null;
      all.push({ title: m.title, date, year: d ? Number(d[1]) : null });
    }
    cont = d.continue?.cmcontinue ? { cmcontinue: d.continue.cmcontinue } : null;
  } while (cont && all.length < max);
  all.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title));
  return { list: all, complete: !cont };
}

/** Obálky pro zadaná čísla komiksů (po 50). */
// Obálky uložené na webu (data/covers/<u>/NN.json, scripts/build_static.py) – adresa bez „https://static.wikia.nocookie.net/“
const coverShards = {};
async function staticCovers(u, titles) {
  const out = new Map();
  const groups = new Map();
  for (const t of titles) {
    const n = String(shardOf(t)).padStart(2, '0');
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n).push(t);
  }
  await Promise.all([...groups].map(async ([n, ts]) => {
    const d = await (coverShards[`${u}/${n}`] ??= fetch(`data/covers/${u}/${n}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({})));
    for (const t of ts) if (d[t]) out.set(t, `https://static.wikia.nocookie.net/${d[t]}`);
  }));
  return out;
}

export async function loadIssueCovers(u, titles) {
  const out = await staticCovers(u, titles);
  const rest = titles.filter(t => !out.has(t));
  for (let i = 0; i < rest.length; i += 50) {
    try {
      const d = await api(u, { action: 'query', titles: rest.slice(i, i + 50).join('|'),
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
 * Další obrázky postavy z Fandomu – obálky bez textu („Textless“), na kterých je postava sama,
 * ne komiksové panely. Zdroj: stránka „<postava>/Gallery“ (jinak obrázky hlavní stránky).
 * Přednost mají obálky sérií se jménem postavy („Thanos Vol 1 1 Textless“). Vrací [{ src, title }].
 */
export async function loadGallery(u, title, names = [], max = 14) {
  const files = async page => {
    let out = [];
    let cont = {};
    for (let k = 0; k < 3; k++) {      // velké galerie mají přes 500 souborů
      const d = await api(u, { action: 'query', generator: 'images', titles: page, gimlimit: '500',
        prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '800', ...cont }).catch(() => null);
      out = out.concat((d?.query?.pages || []).filter(p => p.imageinfo?.[0]));
      if (!d?.continue?.gimcontinue) break;
      cont = { gimcontinue: d.continue.gimcontinue };
    }
    return out;
  };
  // 1) obálky vlastních sérií postavy („Wolverine Vol 2 154 Textless.jpg“) – rovnoměrně z různých období
  const own = [];
  for (const n of [...new Set(names.filter(Boolean).map(n => n.replace(/\s*\(.*\)$/, '').trim()))].filter(n => n.length > 2).slice(0, 2)) {
    const d = await api(u, { action: 'query', list: 'allimages', aiprefix: `${n} Vol`, ailimit: '500', aiprop: 'url|size' }).catch(() => null);
    const hits = (d?.query?.allimages || []).filter(x => /Textless/i.test(x.name) && !/B&W|sketch|blank|virgin/i.test(x.name) &&
      x.width >= 400 && x.height >= x.width);
    hits.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    const step = Math.max(1, hits.length / 10);
    for (let k = 0; k < hits.length && own.length < 10; k += step) {
      const x = hits[Math.floor(k)];
      own.push({ src: x.width > 900 ? sized(x.url, 800) : x.url, title: x.name.replace(/_/g, ' ').replace(/\.\w+$/, '') });
    }
  }
  if (own.length >= max) return own.slice(0, max);

  // 2) obálky z galerie postavy
  let list = await files(`${title}/Gallery`);
  if (list.length < 3) list = list.concat(await files(title));
  const base = title.toLowerCase();
  const keys = [...new Set(names.filter(Boolean).map(n => n.toLowerCase().replace(/\s*\(.*\)$/, '')))].filter(n => n.length > 2);
  const fname = p => p.title.replace(/^File:/, '').toLowerCase();
  const cover = p => /textless|\bcover\b/.test(fname(p));
  const score = p => {
    const n = fname(p);
    if (!cover(p)) return 9;                                          // panel z komiksu – nechceme
    if (keys.some(k => n.startsWith(k + ' vol') || n.startsWith(k + ':'))) return /variant/.test(n) ? 1 : 0;   // vlastní série postavy
    if (n.startsWith(base)) return 2;                                 // „<postava> from … cover“
    return /variant/.test(n) ? 4 : 3;                                 // obálky týmových sérií
  };
  const good = p => {
    const i = p.imageinfo[0];
    return i.height >= 400 && i.height >= i.width * 0.9 && /\.(jpe?g|png|webp)$/i.test(p.title);  // na výšku – celá postava
  };
  const seen = new Set(own.map(x => x.src));
  return own.concat(list.filter(good).map(p => ({ p, s: score(p) })).filter(x => x.s < 9)
    .sort((a, b) => a.s - b.s || fname(a.p).localeCompare(fname(b.p), 'en', { numeric: true }))
    .map(({ p }) => ({ src: p.imageinfo[0].thumburl || p.imageinfo[0].url, title: p.title.replace(/^File:|\.\w+$/g, '') }))
    .filter(x => !seen.has(x.src) && seen.add(x.src)))
    .slice(0, max);
}


/** Varianty postavy z jiných realit: stránky se stejným jménem a jiným určením reality
 *  („James Howlett (Earth-10005)“, „Bruce Wayne (Earth-Two)“). Vrací [{ title, reality, img, url }]. */
export async function loadVariants(u, title, max = 24) {
  const base = title.replace(/\s*\([^()]*\)$/, '');
  const d = await api(u, { action: 'query', generator: 'allpages', gapprefix: `${base} (`, gaplimit: '200',
    gapfilterredir: 'nonredirects', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '300' }).catch(() => null);
  return (d?.query?.pages || [])
    .filter(p => p.title !== title && !p.title.includes('/') && /\)$/.test(p.title))
    .map(p => ({ title: p.title, reality: (p.title.match(/\(([^()]*)\)$/) || [])[1] || '', img: p.thumbnail?.source || null, url: fandomUrl(u, p.title) }))
    .filter(v => v.img)            // jen varianty s obrázkem
    .slice(0, max);
}

/**
 * Komiksy tvůrce (kategorie „<jméno>/Writer“ apod.) s datem vydání – jen jednotlivá čísla, bez souborných vydání.
 * Marvel Database má datum v řadicím klíči kategorie; DC Database ne, tam se datum čte z infoboxu
 * přes DynamicPageList (po 500 položkách). Vrací [{ title, date: 'YYYY-MM-DD' | null, year }].
 */
const ISSUE_TITLE = / Vol \d+ [^ ]+$/;
export async function loadCreatorWorks(u, cat, total = 0) {
  const out = [];
  if (u === 'dc') {
    const pages = Math.max(1, Math.ceil((total || 500) / 500));
    const one = async offset => {
      const text = `{{#dpl:category=${cat}|namespace=|include={DC Database:Comic Template}:Year:Month:Day|table=,t,y,m,d|count=500|offset=${offset}|ordermethod=title}}`;
      const d = await api(u, { action: 'parse', text, prop: 'text', contentmodel: 'wikitext', disablelimitreport: '1' });
      const doc = new DOMParser().parseFromString(d.parse.text, 'text/html');
      return [...doc.querySelectorAll('tr')].slice(1).map(tr => {
        const td = [...tr.querySelectorAll('td')].map(x => x.textContent.trim());
        const title = tr.querySelector('a')?.getAttribute('title') || td[0];
        const y = +td[1], m = +td[2] || 1, day = +td[3] || 1;
        const date = y > 1900 ? `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;
        return { title, date, year: date ? y : null };
      });
    };
    const res = await Promise.all(Array.from({ length: pages }, (_, i) => one(i * 500)));
    out.push(...res.flat());
  } else {
    let cont = {};
    do {
      const d = await api(u, { action: 'query', list: 'categorymembers', cmtitle: `Category:${cat}`,
        cmlimit: '500', cmprop: 'title|sortkeyprefix', cmtype: 'page', ...cont });
      for (const m of d.query?.categorymembers || []) {
        const date = (m.sortkeyprefix || '').match(/(\d{4})(\d{2})(\d{2})\b/) || (m.sortkeyprefix || '').match(/(\d{4})-(\d{2})/);
        const ds = date ? `${date[1]}-${date[2]}-${date[3] || '01'}` : null;
        out.push({ title: m.title, date: ds, year: date ? Number(date[1]) : null });
      }
      cont = d.continue?.cmcontinue ? { cmcontinue: d.continue.cmcontinue } : null;
    } while (cont);
  }
  const seen = new Set();
  return out.filter(x => ISSUE_TITLE.test(x.title) && !seen.has(x.title) && seen.add(x.title));
}
