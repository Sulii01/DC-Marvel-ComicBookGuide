import { getUniverse, loadOne, shardOf, ALIGNMENT, overrideFor, galleryFor, galleryOnly, clean, el, setImage, nameOf, descOf } from './data.js';
import { t, tv, lang, loadDictionary, translateEnglish, translateBox } from './i18n.js';
import { loadPeople, creatorLinks } from './people.js';
import { loadValues, csValue, csNote, isFemale } from './values.js';
import { loadFandomPage, loadAppearances, loadIssueCovers, issueLabel, fandomUrl, splitSections, toSafe, comicCard, loadGallery, loadVariants } from './fandom.js';

const u = getUniverse();
const id = new URLSearchParams(location.search).get('id');
if (!u || !id) location.replace('index.html');
document.body.classList.add(u.key);

const $ = x => document.getElementById(x);
// Wikipedie se používá už jen pro plakáty filmů a seriálů
const WIKI = 'https://en.wikipedia.org/w/api.php';
const uniLink = () => `characters.html?u=${u.key}`;

function specRows(target, rows) {
  for (const [label, value, tr] of rows) {
    const v = clean(value);
    if (!v) continue;
    // tr = volný text, který se v češtině strojově přeloží, pokud zůstal anglicky
    target.append(el('dt', { text: label }), el('dd', { text: v, class: tr ? 'tr' : null }));
  }
}

function chipRow(target, label, list, tr = false) {
  if (!list?.length) return;
  target.append(el('dt', { text: label }),
    el('dd', {}, el('div', { class: 'chips' }, list.map(x => el('span', { text: x, class: tr ? 'tr' : null })))));
}

// Týmy postavy -> stránky týmů (podle názvu, např. „Avengers“, „X-Men“)
async function linkTeams(c) {
  // Týmy postavy: současné / bývalé / ostatní (data/groups + pole „groups“ z build_groups.py) jako odkazy,
  // týmy bez vlastní stránky šedě. Roky podle společných výskytů postavy a týmu v komiksech (Fandom).
  const groups = (await fetch(`data/groups/${u.key}.json`).then(r => r.json()).catch(() => [])).filter(g => g.kind === 'teams');
  const byId = new Map(groups.map(g => [g.id, g]));
  const mine = (c.groups || []).map(([id, st]) => [byId.get(id), st]).filter(([g]) => g);
  const norm = x => String(x).toLowerCase().replace(/formerly:?/gi, '').replace(/\s*\([^)]*\)/g, '').split(' / ').pop()
    .replace(/^the /, '').replace(/[\s;,.]+$/, '').trim();
  const linkedNames = new Set(mine.flatMap(([g]) => [norm(g.name), norm(g.page)]));
  // ostatní názvy z údajů postavy (bez stránky na webu) – rozdělené podle „Formerly:“
  const rest = { c: [], f: [], u: [] };
  let st = 'c';
  for (const raw of c.affiliation || []) {
    if (/^\s*formerly/i.test(raw)) st = 'f';
    const n = String(raw).replace(/^\s*formerly:?\s*|\s*formerly:?\s*$/gi, '').trim();
    if (n && !/^(partner|ally|member|leader|agent|student) of\b/i.test(n) && !linkedNames.has(norm(n)) && tv(n)) rest[st].push(tv(n));
    if (/formerly:?\s*$/i.test(raw)) st = 'f';
  }
  if (!c.affiliation?.length) for (const n of c.teams || []) if (!linkedNames.has(norm(n)) && tv(n)) rest.u.push(tv(n));

  const rows = [['c', 'c.teamsNow'], ['f', 'c.teamsFormer'], ['u', 'c.teamsOther']];
  const chipsOf = {};
  for (const [key, label] of rows) {
    const teams = mine.filter(([, s]) => (key === 'c' ? s === 'c' || s === 'l' : s === key));
    const plain = [...new Set(rest[key])];
    if (!teams.length && !plain.length) continue;
    const chips = el('div', { class: 'chips' });
    for (const [g] of teams) {
      const a = el('a', { class: 'chip-link', href: `group.html?u=${u.key}&k=teams&id=${g.id}`, title: t('c.openTeam') },
        el('span', { class: 'chip-name', text: g.name }), el('span', { class: 'chip-years' }));
      a.dataset.page = g.page;
      a.dataset.st = key;
      chips.append(a);
    }
    chips.append(...plain.map(n => el('span', { text: n })));
    chipsOf[key] = chips;
    $('specs').append(el('dt', { text: t(label) }), el('dd', {}, chips));
  }
  if (c.fandom) teamYears(c, Object.values(chipsOf).flatMap(ch => [...ch.querySelectorAll('a.chip-link')]));
}

// Roky a počet společných výskytů v komiksech (průnik kategorií přes DynamicPageList na Fandomu)
async function teamYears(c, links) {
  const tpl = u.key === 'dc' ? 'DC Database:Comic Template' : 'Marvel Database:Comic Template';
  const one = async a => {
    const years = [];
    for (let off = 0; off < 3000; off += 500) {
      const text = `{{#dpl:category=${a.dataset.page}/Appearances&${c.fandom}/Appearances|namespace=|include={${tpl}}:Year|table=,t,y|count=500|offset=${off}}}`;
      const p = new URLSearchParams({ action: 'parse', text, prop: 'text', contentmodel: 'wikitext', disablelimitreport: '1', format: 'json', formatversion: '2', origin: '*' });
      const d = await fetch(`https://${u.key}.fandom.com/api.php?${p}`).then(r => r.json());
      const html = d.parse?.text || '';
      const rows = html.match(/<tr>/g)?.length || 0;
      for (const m of html.matchAll(/<td>\s*(\d{4})\s*<\/td>/g)) years.push(+m[1]);
      if (rows - 1 < 500) break;
    }
    if (!years.length) return;
    const from = Math.min(...years), to = Math.max(...years);
    const now = new Date().getFullYear();
    const span = a.dataset.st === 'c' && to >= now - 2 ? t('c.since', { y: from }) : from === to ? String(from) : `${from}–${to}`;
    a.querySelector('.chip-years').textContent = span;
    a.title = `${t('c.openTeam')} · ${t('c.teamApps', { n: years.length })} (${from}–${to})`;
  };
  // po čtyřech souběžně
  let i = 0;
  const worker = async () => { while (i < links.length) { const a = links[i++]; try { await one(a); } catch { /* bez roků */ } } };
  await Promise.all(Array.from({ length: Math.min(4, links.length) }, worker));
}

// Tvůrci postavy: Wikidata + Fandom (bez duplicit), odkazy na stránky spisovatelů a ilustrátorů
async function linkCreators(c) {
  const dt = [...$('specs').querySelectorAll('dt')].find(x => x.textContent === t('s.creators'));
  if (!dt) return;
  const names = [...(c.creators || [])];
  for (const n of c.creatorsF || []) {
    // „John Romita“ (Fandom) je stejný člověk jako „John Romita Sr.“ (Wikidata)
    if (!names.some(m => m === n || m.startsWith(n + ' ') || n.startsWith(m + ' '))) names.push(n);
  }
  const people = await loadPeople(u.key);
  dt.nextElementSibling.replaceChildren(...creatorLinks(u.key, people, names));
}

function renderBase(c) {
  const name = nameOf(c);
  document.title = `${name} – ${u.label} – Comic Book Guide`;
  $('crumbs')?.append(' / ', el('a', { href: uniLink(), text: t('u.characters', { u: u.label }) }), ` / ${name}`);
  $('name').textContent = name;
  $('real').textContent = c.realName && c.realName !== name ? fandomWords(c.realName) : '';
  // obecné popisy z Wikidat („fiktivní postava“) nic neříkají – nezobrazovat
  const GENERIC = /^(fiktivní|komiksová)? ?postava$|^fictional (character|human)$|^comic(s)? character$/i;
  const desc = GENERIC.test((descOf(c) || '').trim()) ? null : descOf(c);
  if (desc) $('real').after(el('p', { class: 'desc', text: desc }));
  else if (lang === 'cs' && c.desc && !GENERIC.test(c.desc.trim()) && !/^fictional/i.test(c.desc)) {
    // český popis z Wikidat chybí – předem přeložený (cs-auto), jinak nezobrazovat
    const d = csValue('desc', c.desc);
    if (d && d !== c.desc) $('real').after(el('p', { class: 'desc', text: d }));
  }

  const a = ALIGNMENT[c.align];
  if (a) $('badges').append(el('span', { class: `badge ${a.cls}`, text: a.label }));

  // Obrázek z databáze / vlastní obrázek; Wikipedie ho případně nahradí větším
  $('full').alt = name;
  if (overrideFor(c, 'full') || !c.fandom) {
    setImage($('full'), c, () => $('full').closest('figure').hidden = true, 'full');
  } else {
    // obrázek z Fandomu se načítá zvlášť – do té doby jen animovaný rámeček (žádné problikávání)
    $('full').closest('.frame').classList.add('loading');
  }

  // údaje z Wikidat mají přednost, chybějící doplní pole z infoboxu Fandomu (klíče s „F“)
  const fx = v => Array.isArray(v) ? v.map(fx).filter(Boolean) : (v ? fandomWords(tv(v) || '') : v);
  const fem = isFemale(c);
  const cv = (field, v) => csValue(field, v, fem);
  const first = c.firstApp || c.firstF;
  specRows($('specs'), [
    [t('s.realName'), fandomWords(c.realName || '')],
    [t('s.currentAlias'), c.alias && c.alias !== name ? c.alias : ''],
    [t('s.identity'), cv('identity', c.identity)],
    [t('s.birthplace'), c.birthplace ? fx(c.birthplace) : cv('place', c.birthplaceF)],
    [t('s.citizenship'), cv('citizenship', c.citizenship)],
    [t('s.universe'), c.universe],
    [t('s.origin'), cv('origin', c.origin)],
    [t('s.firstApp'), first ? `${first}${c.year && !String(first).includes(c.year) ? ` (${c.year})` : ''}` : (c.year ? String(c.year) : '')],
    [t('s.publisher'), u.publisher],
    [t('s.creators'), c.creators?.length ? c.creators : c.creatorsF],
    [t('s.occupation'), cv('occupation', c.occupation?.length ? c.occupation : c.occupationF)],
    [t('s.education'), cv('education', c.education)],
    [t('s.base'), cv('base', c.base)],
    [t('s.marital'), cv('marital', c.marital)],
  ]);
  linkCreators(c);
  chipRow($('specs'), t('s.aliases'), [...new Set([...(c.aliases || []), ...(c.aliasesF || []), ...(c.nicknames || [])])].slice(0, 30));
  linkTeams(c);
  chipRow($('specs'), t('s.abilities'), tv(c.abilities));
  chipRow($('specs'), t('s.relatives'), tv(c.relatives?.length ? c.relatives : c.relativesF));
  chipRow($('specs'), t('s.enemies'), tv(c.enemies));

  specRows($('appearance'), [
    [t('s.gender'), c.gender ? fx(c.gender) : cv('gender', c.genderF)],
    [t('s.species'), tv(c.species)],
    [t('s.height'), csNote(fandomWords(metric(c.height)))],
    [t('s.weight'), csNote(fandomWords(metric(c.weight)))],
    [t('s.eyes'), cv('eyes', c.eyesF || String(c.eyes || '').replace(/\s*eyes?$/i, ''))],
    [t('s.hair'), cv('hair', c.hairF || String(c.hair || '').replace(/\s*hair$/i, ''))],
    [t('s.skin'), cv('skin', c.skin)],
    [t('s.features'), cv('features', c.features)],
  ]);
  if (!$('appearance').children.length) $('appearance').closest('.panel').hidden = true;

  if (c.powerstats) {
    for (const k of ['intelligence', 'strength', 'speed', 'durability', 'power', 'combat']) {
      const label = t(`st.${k}`);
      const v = Number(c.powerstats[k]) || 0;
      $('stats').append(el('div', { class: 'stat' },
        el('span', { text: label }),
        el('div', { class: 'bar' }, el('span', { style: `width:${Math.min(v, 100)}%` })),
        el('span', { class: 'val', text: String(v) })));
    }
  } else $('stats').closest('.panel').hidden = true;

  $('state').hidden = true;
  $('content').hidden = false;

}

/* ---------------- Wikipedie ---------------- */

async function wiki(params, api = WIKI) {
  const p = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  const res = await fetch(`${api}?${p}`);
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  return res.json();
}

async function loadWiki(c) {
  const origin = $('origin');
  const comics = $('comics');

  // Předem připravené texty (data/text, scripts/build_texts.py) – česky i anglicky, bez živého překladu
  const txt = c.fandom ? await loadText(c.id) : null;
  // Údaje z Fandomu uložené na webu (data/fandom, scripts/build_static.py); jinak živě z Fandomu
  const st = c.fandom ? await loadStatic(c.id) : null;
  staticData = st;
  const fd = st ? { title: c.fandom, url: fandomUrl(u.key, c.fandom), doc: document.implementation.createHTMLDocument(''), fields: st.fields || {}, image: st.img, st }
    : c.fandom ? await loadFandomPage(u.key, c.fandom).catch(() => null) : null;
  const searchUrl = `${u.fandom}/wiki/Special:Search?query=${encodeURIComponent(c.baseName || c.name)}`;

  // ---- Obrázek celé postavy: vlastní > Fandom
  const custom = overrideFor(c, 'full');
  const usingCustom = custom && $('full').src.endsWith(custom);
  if (!usingCustom && c.fandom) {
    const frame = $('full').closest('.frame');
    let done = false;
    const fallback = () => {          // Fandom obrázek není / nenačetl se → náhradní obrázek z databáze
      if (done) return;
      done = true;
      frame.classList.remove('loading');
      setImage($('full'), c, () => $('full').closest('figure').hidden = true, 'full');
    };
    if (fd?.image) {
      const pre = new Image();
      pre.referrerPolicy = 'no-referrer';
      pre.onload = () => {
        if (done) return;
        done = true;
        const img = $('full');
        img.onerror = null;
        img.classList.remove('custom');
        img.src = fd.image;
        frame.classList.remove('loading');
        img.closest('figure').hidden = false;
        $('credit').replaceChildren(`${t('c.image')}: `, el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
        setupGallery(c, fd.image, false);
      };
      pre.onerror = fallback;
      pre.src = fd.image;
      setTimeout(fallback, 10000);   // pojistka při velmi pomalém načítání
    } else {
      fallback();
    }
  }

  if (usingCustom) setupGallery(c, custom, true);

  // ---- Doplňující údaje z infoboxu Fandomu (jen co v databázi chybí)
  if (fd) addFandomSpecs(c, fd.fields);

  // ---- Příběh postavy (sekce „History“ na Fandomu), česky strojový překlad
  let story = null;
  const pre = txt?.[lang === 'cs' ? 'cs' : 'en'];
  if (pre?.story?.length) {
    story = { parts: toEls(pre.story), url: fandomUrl(u.key, txt.src), title: txt.src, site: `${u.label} Fandom`, static: true,
      cut: txt.cut?.includes('story') };
  } else if (fd) {
    const secs = splitSections(fd.doc);
    const hist = secs.filter(s => /^(history|biography|origin)/i.test(s.title));
    const parts = [];
    for (const s of hist) parts.push(...toSafe(s.nodes));
    if (!parts.some(p => p.tagName === 'P')) {   // bez sekce History: úvod stránky
      parts.push(...toSafe(secs.find(s => s.title === '__intro')?.nodes || []));
    }
    if (parts.some(p => p.tagName === 'P')) story = { parts, url: fd.url, title: fd.title, site: `${u.label} Fandom`, en: true };
  }
  if (story) {
    showStory(origin, story, c);
    if (!story.static) translateStory(origin, story);
  } else {
    origin.replaceChildren(el('p', { class: 'state', text: t('c.noStory') }),
      el('a', { class: 'btn', href: searchUrl, target: '_blank', rel: 'noopener', text: t('c.searchFandom') }));
  }

  // ---- Další sekce z Fandomu: schopnosti a slabiny, vybavení, zajímavosti; varianty z jiných realit
  if (fd) renderFandomExtras(fd, c, pre, txt?.cut);

  // ---- Komiksy: konkrétní čísla s obálkami z Fandomu
  if (fd && await renderFandomComics(c, fd).catch(() => false)) return;
  const first = clean(c.firstApp);
  if (first) {
    const card = comicCard({ title: first, note: t('c.firstApp'), first: true });
    comics.replaceChildren(card.li);
  } else {
    comics.replaceChildren(el('li', { text: t('c.noComics') }));
  }
  $('comics-source').append(el('a', { href: searchUrl, target: '_blank', rel: 'noopener', text: t('c.searchFandom') }));
}

// Údaje z infoboxu Fandomu, které v databázi chybí
// slova z Fandomu, která se v hodnotách často opakují
function fandomWords(x) {
  return lang === 'cs' ? String(x).replace(/\bFormerly\b/gi, 'dříve').replace(/\bUnknown\b/gi, 'neznámé')
    .replace(/\bNone\b/g, 'žádné').replace(/\bPublic\b/g, 'veřejná').replace(/\bSecret\b/g, 'tajná')
    .replace(/\bDeceased\b/gi, 'zesnulý').replace(/\bSingle\b/g, 'svobodný/á').replace(/\bMarried\b/g, 'ženatý / vdaná')
    .replace(/\bWidowed\b/g, 'ovdovělý/á').replace(/\bDivorced\b/g, 'rozvedený/á')
    .replace(/\(Birth Name\)/gi, '(rodné jméno)').replace(/\(Legal Name\)/gi, '(občanské jméno)')
    .replace(/\(in armor\)/gi, '(v brnění)') : x;
}

// Výška a váha z Fandomu jsou ve stopách a librách – doplnit centimetry a kilogramy
function metric(v) {
  if (!v || /\bcm\b|\bkg\b/.test(v)) return v;
  return String(v)
    .replace(/(\d+)\s*'\s*(?:(\d+(?:\.\d+)?)\s*(?:"|''|”)?)?/g, (m, ft, inch) =>
      `${m.trim()} (${Math.round((+ft * 12 + (+inch || 0)) * 2.54)} cm)`)
    .replace(/(\d+(?:[.,]\d+)?)\s*(lbs?|pounds)\.?/gi, (m, n) => `${m.trim()} (${Math.round(parseFloat(n.replace(',', '')) * 0.4536)} kg)`)
    .replace(/\(\s*\(/g, '(');
}

// Údaje z infoboxu Fandomu načtené živě – jen pro postavy, které je v datech ještě nemají
function addFandomSpecs(c, f) {
  const specs = $('specs'), look = $('appearance');
  const add = (target, label, value) => {
    if (!value) return;
    target.append(el('dt', { text: label }), el('dd', { text: value.split('; ').map(x => fandomWords(tv(x) || '')).filter(Boolean).join(', ') }));
    target.closest('.panel').hidden = false;
  };
  if (!c.realName && f.RealName) add(specs, t('s.realName'), f.RealName);
  if (!c.base && f.BaseOfOperations) add(specs, t('s.base'), f.BaseOfOperations);
  if (!c.universe && f.Universe) add(specs, t('s.universe'), f.Universe);
  if (!c.citizenship && f.Citizenship) add(specs, t('s.citizenship'), f.Citizenship);
  if (!c.birthplace && !c.birthplaceF && f.PlaceOfBirth) add(specs, t('s.birthplace'), f.PlaceOfBirth);
  if (!c.origin && f.Origin) add(specs, t('s.origin'), f.Origin);
  if (!c.height && f.Height) add(look, t('s.height'), f.Height);
  if (!c.weight && f.Weight) add(look, t('s.weight'), f.Weight);
  if (!c.eyes && !c.eyesF && f.Eyes) add(look, t('s.eyes'), f.Eyes);
  if (!c.hair && !c.hairF && f.Hair) add(look, t('s.hair'), f.Hair);
}

// Strojový překlad anglického příběhu do češtiny (vestavěný překladač prohlížeče)
async function translateStory(origin) {
  if (lang !== 'cs') return;
  translateBox(origin);
}

// Seznam čísel komiksů z Fandomu – chronologicky, s obálkami, po 48 kusech
async function renderFandomComics(c, fd) {
  const comics = $('comics');
  const { list, complete } = fd.st
    ? { list: (fd.st.apps || []).map(([title, date]) => ({ title, date, year: date ? +date.slice(0, 4) : null })), complete: !fd.st.more }
    : await loadAppearances(u.key, fd.title);
  if (fd.st) list.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title));
  if (!list.length) return false;
  const PAGE = 48;
  let shown = 0;
  const more = el('button', { class: 'btn', type: 'button', text: t('c.loadMore') });
  const showNext = async () => {
    const slice = list.slice(shown, shown + PAGE);
    shown += slice.length;
    const cards = slice.map((x, i) => {
      const card = comicCard({ title: issueLabel(x.title), note: x.year ? String(x.year) : t('c.comic'),
        first: shown === slice.length && i === 0 });
      const a = el('a', { href: fandomUrl(u.key, x.title), target: '_blank', rel: 'noopener', class: 'comic-link' });
      a.append(...card.li.childNodes);
      card.li.append(a);
      return card;
    });
    if (shown === slice.length) cards[0].li.querySelector('small').textContent = `${t('c.firstApp')} · ${slice[0].year || ''}`;
    comics.append(...cards.map(x => x.li));
    const covers = await loadIssueCovers(u.key, slice.map(x => x.title));
    slice.forEach((x, i) => {
      const src = covers.get(x.title);
      if (!src) return;
      const img = el('img', { src, alt: `${t('c.cover')} – ${issueLabel(x.title)}`, loading: 'lazy' });
      img.onerror = () => img.remove();
      cards[i].cover.append(img);
      cards[i].cover.classList.add('has-img');
    });
    if (shown >= list.length) more.remove();
  };
  comics.replaceChildren();
  await showNext();
  if (shown < list.length) {
    comics.after(more);
    more.onclick = async () => { more.disabled = true; await showNext(); more.disabled = false; };
  }
  const total = c.apps && c.apps > list.length ? c.apps : list.length;
  const src = $('comics-source');
  src.append(t('c.appsCount', { n: total }), ' ', complete ? '' : t('c.appsPartial', { n: list.length }), ' ',
    `${t('c.source')}: `, el('a', { href: `${fandomUrl(u.key, 'Category:' + fd.title + '/Appearances')}`, target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
  return true;
}


// Údaje z Fandomu uložené na webu (data/fandom/<u>/NN.json)
let staticData = null;
async function loadStatic(id) {
  const n = String(shardOf(id)).padStart(2, '0');
  const d = await fetch(`data/fandom/${u.key}/${n}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  return d[id] || null;
}

// Předem připravené texty postavy (data/text/<u>/NN.json)
async function loadText(id) {
  const n = String(shardOf(id)).padStart(2, '0');
  const [d, idx] = await Promise.all([
    fetch(`data/text/${u.key}/${n}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({})),
    lang === 'cs' ? fetch('data/manual/index.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})) : {},
  ]);
  const rec = d[id] || null;
  // ruční český překlad (data/manual/<u>/<id>.json) má přednost před strojovým
  if (rec && idx[u.key]?.includes(id)) {
    const man = await fetch(`data/manual/${u.key}/${id}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
    for (const [k, v] of Object.entries(man)) if (!k.startsWith('_') && Array.isArray(v)) rec.cs[k] = v;
    rec.manual = true;
  }
  return rec;
}
const toEls = blocks => {
  const out = [];
  let list = null;
  for (const [tag, text] of blocks) {
    if (tag === 'li') {
      if (!list) out.push(list = el('ul'));
      list.append(el('li', { text }));
    } else {
      list = null;
      out.push(el(tag, { text }));
    }
  }
  return out;
};

function showStory(origin, story, c) {
  origin.replaceChildren(...story.parts);
  if (story.cut) origin.append(el('p', { class: 'state', text: t('c.storyCut') }));
  if (story.parts.length > 6) {
    origin.classList.add('collapsed');
    const btn = el('button', { class: 'btn', type: 'button', text: t('c.showAll') });
    btn.onclick = () => { origin.classList.remove('collapsed'); btn.remove(); };
    origin.after(btn);
  }
  origin.parentElement.append(el('p', { class: 'source' },
    `${t('c.source')}: `, el('a', { href: story.url, target: '_blank', rel: 'noopener', text: `${story.site} – ${story.title}` }),
    ` (CC BY-SA 4.0) · ${t('c.more')} `,
    el('a', { href: `${u.fandom}/wiki/Special:Search?query=${encodeURIComponent(c.name)}`, target: '_blank', rel: 'noopener', text: `${u.label} Fandom wiki` })));
}

/* ---------------- Obálky komiksů ---------------- */

/* ---------------- Filmy a seriály ---------------- */

function mediaCard(m, label) {
  const title = m.name;   // názvy filmů a seriálů v originále
  const cover = el('div', { class: 'cover' }, el('span', { class: 'cover-ph', text: title }));
  const info = el('div', { class: 'comic-info' },
    el('small', { text: m.year ? `${label} · ${m.year}` : label }), el('span', { class: 'comic-title', text: title }));
  const li = el('li', {});
  if (m.wiki) {
    li.append(el('a', { class: 'comic-link', href: `work.html?u=${u.key}&w=${encodeURIComponent(m.wiki)}` }, cover, info));
  } else li.append(cover, info);
  return { li, cover, title };
}

// Plakáty: obrázek z infoboxu článku o filmu/seriálu (oficiální plakát nebo titulní karta)
async function loadPosters(list, cards) {
  // plakáty uložené na webu (data/media, scripts/build_media.py); Wikipedie jen pro chybějící
  const stored = await fetch(`data/media/${u.key}.json`).then(r => (r.ok ? r.json() : [])).catch(() => []);
  const thumbs = new Map(stored.filter(m => m.img).map(m => [m.w, m.img]));
  const titles = [...new Set(list.filter(m => !m.thumb && !thumbs.has(m.wiki)).map(m => m.wiki).filter(Boolean))];
  for (let i = 0; i < titles.length; i += 50) {
    try {
      const d = await wiki({ action: 'query', titles: titles.slice(i, i + 50).join('|'), redirects: '1',
        prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '400', pilicense: 'any' });
      const q = d.query || {};
      const back = new Map();
      for (const n of [...(q.normalized || []), ...(q.redirects || [])]) back.set(n.to, back.get(n.from) || n.from);
      for (const p of q.pages || []) if (p.thumbnail) thumbs.set(back.get(p.title) || p.title, p.thumbnail.source);
    } catch { /* bez plakátů */ }
  }
  list.forEach((m, i) => {
    const src = m.thumb || (m.wiki && thumbs.get(m.wiki));
    if (!src) return;
    const img = el('img', { src, alt: `${t('c.poster')} – ${cards[i].title}`, loading: 'lazy' });
    img.onerror = () => img.remove();
    cards[i].cover.append(img);
    cards[i].cover.classList.add('has-img');
  });
}


const BAD_MEDIA = /\bXXX\b|porn|parody/i;

function renderMedia(c) {
  let any = false;
  for (const [key, label] of [['tv', t('c.tvShow')], ['films', t('c.film')]]) {
    const list = (c[key] || []).filter(m => !BAD_MEDIA.test(m.name));
    if (!list.length) continue;
    any = true;
    const cards = list.map(m => mediaCard(m, label));
    $(key).replaceChildren(...cards.map(x => x.li));
    $(`${key}-panel`).hidden = false;
    loadPosters(list, cards);
  }
  $('media-source').hidden = !any;
}

// Rozmazaný obrázek postavy v pozadí horní části stránky (jen podle prvního obrázku)
$('full').addEventListener('load', () => {
  const src = $('full').currentSrc || $('full').src;
  if (src && !$('hero-bg').style.backgroundImage) $('hero-bg').style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
}, { once: false });

/* ---------------- Další sekce z Fandomu ---------------- */

function renderFandomExtras(fd, c, pre = null, cut = []) {
  const secs = splitSections(fd.doc);
  // předem přeložené sekce mají přednost před živým načtením a překladem
  const pick = (re, key) => pre ? toEls(pre[key] || []) : secs.filter(s => re.test(s.title)).flatMap(s => toSafe(s.nodes));
  const fill = (id, parts) => {
    if (!parts.some(p => p.tagName === 'P' || p.tagName === 'UL')) return;
    const box = $(id);
    box.replaceChildren(...parts);
    $(`${id}-panel`).hidden = false;
    if (parts.length > 8) {
      box.classList.add('collapsed');
      const btn = el('button', { class: 'btn', type: 'button', text: t('c.showMore') });
      btn.onclick = () => { box.classList.remove('collapsed'); btn.remove(); };
      box.after(btn);
    }
    if (cut?.includes(id)) box.parentElement.append(el('p', { class: 'source' }, `${t('c.moreOnFandom')} `,
      el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom` })));
    if (lang === 'cs' && !pre) translateBox(box);
  };
  fill('persona', pick(/^personality/i, 'persona'));
  fill('abil', pick(/^(attributes|powers|abilities|weakness)/i, 'abil'));
  fill('gear', pick(/^(paraphernalia|equipment|weapons|transportation)/i, 'gear'));
  fill('trivia', pick(/^(trivia|notes)$/i, 'trivia'));

  (fd.st ? Promise.resolve((fd.st.variants || []).map(([title, reality, img]) => ({ title, reality, img, url: fandomUrl(u.key, title) })))
    : loadVariants(u.key, fd.title)).then(list => {
    if (!list.length) return;
    $('variants').replaceChildren(...list.map(v => {
      const cover = el('div', { class: 'v-img backdrop' });
      if (v.img) {
        const im = el('img', { src: v.img, alt: v.title, loading: 'lazy', referrerpolicy: 'no-referrer' });
        im.onerror = () => im.remove();
        cover.append(im);
      }
      return el('li', {}, el('a', { href: v.url, target: '_blank', rel: 'noopener' },
        cover, el('strong', { text: v.reality }), el('span', { text: v.title.replace(/\s*\([^()]*\)$/, '') })));
    }));
    $('variants-panel').hidden = false;
    $('variants-source').replaceChildren(`${t('c.source')}: `, el('a', { href: fd.url, target: '_blank', rel: 'noopener', text: `${u.label} Fandom` }));
  });
}

/* ---------------- Galerie obrázků postavy ---------------- */

// Další obrázky z Fandomu ve velkém rámečku: šipky, náhledy, na mobilu posun prstem
async function setupGallery(c, firstSrc, firstCustom) {
  const more = !c.fandom || galleryOnly(c) ? [] : staticData ? (staticData.gallery || []).map(([src, title]) => ({ src, title })) : await loadGallery(u.key, c.fandom, [c.baseName || c.name, c.alias, ...(c.aliases || []).slice(0, 3)]).catch(() => []);
  const own = galleryFor(c).map(src => ({ src, custom: true }));
  const list = [{ src: firstSrc, custom: firstCustom }, ...own, ...more.filter(x => x.src !== firstSrc)];
  if (list.length < 2) return;
  const img = $('full');
  const fig = img.closest('figure');
  const frame = fig.querySelector('.frame');
  let i = 0;
  const counter = el('span', { class: 'g-count' });
  const thumbs = el('div', { class: 'g-thumbs', role: 'tablist' });
  const show = n => {
    i = (n + list.length) % list.length;
    const x = list[i];
    frame.classList.add('switching');
    const pre = new Image();
    pre.referrerPolicy = 'no-referrer';
    pre.onload = pre.onerror = () => {
      img.classList.toggle('custom', !!x.custom);
      img.src = x.src;
      frame.classList.remove('switching');
    };
    pre.src = x.src;
    counter.textContent = `${i + 1} / ${list.length}`;
    [...thumbs.children].forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
    const th = thumbs.children[i];   // posunout jen pás náhledů, ne celou stránku
    if (th) thumbs.scrollTo({ left: th.offsetLeft - (thumbs.clientWidth - th.offsetWidth) / 2, behavior: 'smooth' });
  };
  list.forEach((x, k) => {
    const b = el('button', { type: 'button', class: 'g-thumb', role: 'tab', 'aria-label': `${t('c.image')} ${k + 1}` },
      el('img', { src: x.src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
    b.querySelector('img').onerror = () => { b.remove(); };
    b.onclick = () => show(k);
    thumbs.append(b);
  });
  const prev = el('button', { type: 'button', class: 'g-nav prev', 'aria-label': t('c.prevImage'), text: '‹' });
  const next = el('button', { type: 'button', class: 'g-nav next', 'aria-label': t('c.nextImage'), text: '›' });
  prev.onclick = () => show(i - 1);
  next.onclick = () => show(i + 1);
  frame.append(prev, next, counter);
  frame.after(thumbs);
  // posun prstem
  let x0 = null;
  frame.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  frame.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  fig.classList.add('has-gallery');
  counter.textContent = `1 / ${list.length}`;
  thumbs.children[0]?.setAttribute('aria-selected', 'true');
}
document.documentElement.style.setProperty('--topbar-h', `${document.querySelector('.topbar')?.offsetHeight || 62}px`);

try {
  await Promise.all([loadDictionary(), loadValues()]);
  const c = await loadOne(u.key, id);
  renderBase(c);
  renderMedia(c);
  loadWiki(c);
} catch (e) {
  $('state').textContent = e.message;
  $('state').classList.add('error');
}
