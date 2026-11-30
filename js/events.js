// Seznam hlavních událostí univerza (data/events/<u>.json, generuje scripts/build_events.py)
import { getUniverse, el } from './data.js';
import { t, lang } from './i18n.js';

const u = getUniverse();
if (!u) location.replace('index.html');
document.body.classList.add(u.key);

const $ = id => document.getElementById(id);
const title = t('ev.title', { u: u.label });
document.title = `${title} – Comic Book Guide`;
$('title').textContent = title;

const loadEvents = key => fetch(`data/events/${key}.json`).then(r => {
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
});

try {
  const list = await loadEvents(u.key);
  $('state').hidden = true;
  $('count').textContent = t('ev.count', { n: list.length });
  for (const e of list) {
    const name = e.title.en;   // názvy událostí v originále
    const teaser = (e.lore[lang] || e.lore.en).split(/(?<=[.!?])\s/)[0];
    const img = el('img', { alt: name, loading: 'lazy' });
    const cover = el('div', { class: 'event-cover' }, img);
    if (e.img) { img.src = e.img; img.onerror = () => img.remove(); } else img.remove();
    $('grid').append(el('a', { class: 'event-card', href: `event.html?u=${u.key}&id=${e.id}` },
      cover,
      el('div', { class: 'event-body' },
        el('span', { class: 'event-year', text: String(e.year) }),
        el('h2', { text: name }),
        el('p', { text: teaser }),
        el('span', { class: 'event-meta', text: t('ev.comicsCount', { n: e.count }) }))));
  }
} catch {
  $('state').textContent = t('ev.error');
}
