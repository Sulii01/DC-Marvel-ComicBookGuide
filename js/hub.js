// Stránka univerza: co je Marvel / DC, historie a rozcestník na postavy a hlavní události.
import { getUniverse, el } from './data.js';
import { t, lang } from './i18n.js';

const u = getUniverse();
if (!u) location.replace('index.html');
document.body.classList.add(u.key);

const $ = id => document.getElementById(id);
const LINKS = { characters: 'characters.html?', teams: 'groups.html?k=teams&', places: 'groups.html?k=places&', realities: 'groups.html?k=realities&', events: 'events.html?',
  media: 'media.html?', writers: 'creators.html?r=writer&', pencilers: 'creators.html?r=penciler&' };
for (const [k, href] of Object.entries(LINKS)) $(`tile-${k}`).href = `${href}u=${u.key}`;
// popisky s příklady vlastních týmů a míst daného univerza
for (const k of ['teams', 'places', 'realities']) $(`tile-${k}`).querySelector('.hub-desc').textContent = t(`hub.${k}Desc.${u.key}`);

const logo = el('img', { src: `assets/${u.key}-logo.png`, alt: u.label });
logo.onerror = () => logo.replaceWith(el('span', { class: `logo-text ${u.key}`, text: u.label.toUpperCase() }));
$('logo').append(logo);

const about = await fetch('data/about.json').then(r => r.json()).catch(() => null);
const a = about?.[u.key]?.[lang] || about?.[u.key]?.cs;
if (a) {
  document.title = `${a.title} – Comic Book Guide`;
  $('title').textContent = a.title;
  $('lead').textContent = a.lead;
  for (const s of a.sections) $('about').append(el('h3', { text: s.h }), ...s.p.map(p => el('p', { text: p })));
  for (const [k, v] of a.facts) $('facts').append(el('dt', { text: k }), el('dd', { text: v }));
  $('about').append(el('p', { class: 'source', text: t('hub.source') }));
}

// počty pro dlaždice
fetch(`data/events/${u.key}.json`).then(r => r.json()).then(list => {
  $('tile-events').querySelector('strong').append(el('span', { class: 'hub-count', text: String(list.length) }));
}).catch(() => {});
for (const r of ['writer', 'penciler']) {
  fetch(`data/creators/${r}-${u.key}.json`).then(x => x.json()).then(list => {
    $(`tile-${r}s`).querySelector('strong').append(el('span', { class: 'hub-count', text: String(list.length) }));
  }).catch(() => {});
}
fetch(`data/groups/${u.key}.json`).then(r => r.json()).then(list => {
  for (const k of ['teams', 'places', 'realities'])
    $(`tile-${k}`).querySelector('strong').append(el('span', { class: 'hub-count', text: String(list.filter(x => x.kind === k).length) }));
}).catch(() => {});
fetch(`data/media/${u.key}.json`).then(r => r.json()).then(list => {
  $('tile-media').querySelector('strong').append(el('span', { class: 'hub-count', text: String(list.length) }));
}).catch(() => {});
