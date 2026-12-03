// Krátké údaje postav (povolání, původ, oči, vlasy, stav…) v češtině – bez živého překladu.
// data/cs-values.json = ruční slovník (tvary „muž|žena“), data/cs-auto.json = předem připravený strojový
// překlad vzácných hodnot (vygeneruje scripts/translate_values.py). Pořadí: ruční slovník > Wikidata > strojový.
import { lang, tv } from './i18n.js';

let manual = {};
let auto = {};
export async function loadValues() {
  if (lang !== 'cs') return;
  const get = f => fetch(f).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  [manual, auto] = await Promise.all([get('data/cs-values.json'), get('data/cs-auto.json')]);
}

export const isFemale = c => /^\s*(female|žena)/i.test(String(c.gender || c.genderF || ''));

const pick = (v, female) => (v.includes('|') ? v.split('|')[female ? 1 : 0] : v);

// slovní zásoba pro oči, vlasy a kůži (přídavná jména v množném čísle: „hnědé“ oči, „černé“ vlasy)
const COLORS = {
  black: 'černé', brown: 'hnědé', blond: 'blond', blonde: 'blond', red: 'rudé', white: 'bílé', grey: 'šedé', gray: 'šedé', green: 'zelené',
  blue: 'modré', yellow: 'žluté', orange: 'oranžové', purple: 'fialové', violet: 'fialové', pink: 'růžové', gold: 'zlaté', golden: 'zlaté',
  silver: 'stříbrné', auburn: 'kaštanové', hazel: 'oříškové', amber: 'jantarové', magenta: 'purpurové', platinum: 'platinové', strawberry: 'jahodově',
  light: 'světle', dark: 'tmavě', dyed: 'obarvené', variable: 'proměnlivé', flaming: 'plamenné', glowing: 'zářící', crimson: 'karmínové', copper: 'měděné',
  teal: 'modrozelené', turquoise: 'tyrkysové', cyan: 'azurové', tan: 'opálené', pale: 'bledé', fair: 'světlé', olive: 'olivové', translucent: 'průsvitné',
  metallic: 'kovové', bald: 'pleš', balding: 'řídnoucí vlasy', shaved: 'oholená hlava', 'grey-haired': 'šedivé', 'gray-haired': 'šedivé',
  'no hair': 'bez vlasů', none: 'žádné', no: 'žádné', 'no iris': 'bez duhovek', 'no irises': 'bez duhovek', 'no pupils': 'bez zorniček',
  'no eyes': 'bez očí', photocellular: 'fotocelulární', compound: 'složené (hmyzí)', streak: 'pramen', streaks: 'prameny', fur: 'srst', scales: 'šupiny',
  temples: 'spánky', beard: 'vousy', moustache: 'knír', mustache: 'knír', 'facial hair': 'vousy', tips: 'konečky', markings: 'kresby', circuitry: 'obvody',
  originally: 'původně', currently: 'nyní', usually: 'obvykle', normally: 'obvykle', sometimes: 'někdy', occasionally: 'občas', formerly: 'dříve',
};
const COLOR_RE = new RegExp(`\\b(${Object.keys(COLORS).sort((a, b) => b.length - a.length).map(k => k.replace(/[-]/g, '\\-')).join('|')})\\b`, 'gi');

// doplňky v závorkách („(as human“, „(when using powers“)
const QUAL = [
  [/^as (a )?human$|^human( form)?$|^in human form$|^human form$/i, 'v lidské podobě'],
  [/^(when|while) using (his |her |their )?powers?$|^when powers are activ(e|ated)?$/i, 'při použití schopností'],
  [/^in werewolf form$|^werewolf form$/i, 'v podobě vlkodlaka'], [/^demon form$/i, 'v démonické podobě'],
  [/^true form$/i, 'skutečná podoba'], [/^currently$/i, 'nyní'], [/^originally$/i, 'původně'], [/^usually$|^normally$|^normal$/i, 'obvykle'],
  [/^sometimes$/i, 'někdy'], [/^occasionally$/i, 'občas'], [/^formerly$/i, 'dříve'], [/^presumed$/i, 'předpokládaně'], [/^legally$/i, 'právně'],
  [/^right eye$/i, 'pravé oko'], [/^left eye$/i, 'levé oko'], [/^transformed$/i, 'po proměně'], [/^as (.+)$/i, m => `jako ${m[1]}`],
];
function qualifier(q) {
  q = q.trim().replace(/\)$/, '');
  for (const [re, out] of QUAL) {
    const m = q.match(re);
    if (m) return typeof out === 'function' ? out(m) : out;
  }
  return auto[q.toLowerCase()] || q;
}

const MARITAL = {
  single: ['svobodný', 'svobodná'], married: ['ženatý', 'vdaná'], widowed: ['vdovec', 'vdova'], divorced: ['rozvedený', 'rozvedená'],
  separated: ['žije odloučeně', 'žije odloučeně'], engaged: ['zasnoubený', 'zasnoubená'], remarried: ['znovu ženatý', 'znovu vdaná'],
  unrevealed: ['neodhaleno', 'neodhaleno'], unknown: ['neznámý', 'neznámý'],
};
const GENDER = { male: 'muž', female: 'žena', agender: 'bez pohlaví', genderless: 'bez pohlaví', genderfluid: 'genderfluidní', 'non-binary': 'nebinární' };

function atom(field, a, female) {
  const key = a.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!key) return '';
  if (field === 'marital') {
    const w = key.split(/[\s(]/)[0];
    if (MARITAL[w]) return MARITAL[w][female ? 1 : 0];
  }
  if (field === 'gender' && GENDER[key]) return GENDER[key];
  if (field === 'eyes' || field === 'hair' || field === 'skin') {
    // všechna slova musí být ve slovníku barev, jinak zkusit ruční / strojový slovník
    if (!/[a-z]{2,}/i.test(a.replace(COLOR_RE, ''))) return a.replace(COLOR_RE, m => COLORS[m.toLowerCase()]);
  }
  const dict = manual[field] || {};
  for (const d of [dict, manual.occupation, manual.origin]) if (d?.[key]) return pick(d[key], female);
  const w = tv(a);
  if (w && w !== a) return w;
  if (auto[key]) return pick(auto[key], female);
  return a;
}

/**
 * Hodnota (řetězec nebo pole) z Fandomu / Wikidat -> čeština. `field`: occupation, origin, education, features,
 * citizenship, identity, marital, gender, eyes, hair, skin, base, place. Pole „Formerly:“ -> „dříve:“.
 */
/** Výška / váha: anglické doplňky v závorkách („(without Adamantium skeleton)“) do češtiny. */
export function csNote(v) {
  if (!v || lang !== 'cs') return v;
  return String(v).replace(/\(([^()]*[a-z]{3}[^()]*)\)/gi, (m, q) => `(${qualifier(q)})`);
}

export function csValue(field, value, female = false) {
  if (value == null || value === '') return value;
  if (Array.isArray(value)) return value.map(v => csValue(field, v, female)).filter(Boolean);
  let s = String(value).replace(/Category:[^;)]*/g, '').replace(/\[\d+\]/g, '').trim();
  if (lang !== 'cs') return s;
  if (field === 'base' || field === 'place') {
    return s.replace(/\bFormerly:?/gi, 'dříve:').replace(/\bformerly\b/g, 'dříve').replace(/\b(Mobile)\b/g, 'mobilní')
      .replace(/\bUnknown\b/gi, 'neznámé').replace(/\bUnited States of America\b/g, 'USA').replace(/\bdestroyed\b/gi, 'zničeno');
  }
  // rozdělit na části: „Brown; Formerly Blue (as human)“
  const parts = s.split(/\s*;\s*|\s*\bformerly:?\s*/i);
  const formerAt = s.search(/\bformerly\b/i);
  const out = [];
  let pos = 0;
  let marked = false;
  for (const p of parts) {
    const idx = s.indexOf(p, pos);
    pos = idx >= 0 ? idx + p.length : pos;
    if (!p.trim()) continue;
    const m = p.match(/^(.*?)\s*\(([^)]*)\)?[\s.]*$/);
    let text = m ? atom(field, m[1], female) : atom(field, p, female);
    if (m && m[2]) text += ` (${qualifier(m[2])})`;
    if (formerAt >= 0 && idx > formerAt && !marked) { text = `dříve ${text}`; marked = true; }
    out.push(text);
  }
  return out.join('; ');
}
