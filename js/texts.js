// Předem připravené (a přeložené) texty z data/text/<u>/ – události, týmy a místa, tvůrci, filmy.
// Vytváří scripts/build_texts.py --other. Na stránce se nic nepřekládá živě.
import { el } from './data.js';
import { lang } from './i18n.js';

const cache = {};
export function loadTexts(u, kind) {
  return cache[`${u}/${kind}`] ??= fetch(`data/text/${u}/${kind}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
}

/** Záznam {en, cs, src, cut} -> prvky stránky v aktuálním jazyce (nebo null). */
export async function textFor(u, kind, id) {
  const rec = (await loadTexts(u, kind))[id];
  const blocks = rec?.[lang === 'cs' ? 'cs' : 'en'];
  return blocks?.length ? { parts: toEls(blocks), rec } : null;
}

export function toEls(blocks) {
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
}

const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** „September 3, 1972“ -> „3. září 1972“ (bez živého překladu). */
export function csDate(v) {
  if (lang !== 'cs' || !v) return v;
  return String(v).replace(/\b([A-Z][a-z]+)\s+(\d{1,2}),?\s+(\d{4})\b/g, (m, mon, d, y) => {
    const i = EN_MONTHS.indexOf(mon.toLowerCase());
    return i < 0 ? m : `${d}. ${MONTHS[i]} ${y}`;
  }).replace(/\b([A-Z][a-z]+)\s+(\d{4})\b/g, (m, mon, y) => {
    const i = EN_MONTHS.indexOf(mon.toLowerCase());
    return i < 0 ? m : `${['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'][i]} ${y}`;
  });
}
