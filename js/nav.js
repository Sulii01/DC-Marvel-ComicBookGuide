// Horní navigační lišta (podle původní verze webu): jméno vlevo, odkazy vpravo, přepínač jazyka.
// Každá stránka má <header class="topbar navbar"></header> a načte tento modul.
import { t } from './i18n.js';
import { setupSearch } from './search.js';

const LABELS = { marvel: 'Marvel', dc: 'DC' };
const params = new URLSearchParams(location.search);
const u = LABELS[params.get('u')] ? params.get('u') : null;
const page = location.pathname.split('/').pop() || 'index.html';
// stránka detailu patří pod svůj seznam
const section = { 'character.html': 'characters.html', 'event.html': 'events.html', 'creator.html': 'creators.html',
  'group.html': 'groups.html', 'work.html': 'media.html' }[page] || page;

function link(href, content, { cls, title } = {}) {
  const a = document.createElement('a');
  a.href = href;
  if (cls) a.className = cls;
  if (title) a.title = title;
  // týmy a místa sdílejí stránku groups.html – rozliší je parametr k
  const k = params.get('k') || 'teams';
  if (href.split('?')[0] === section && (!u || href.includes(`u=${u}`)) && (!href.includes('k=') || href.includes(`k=${k}`))) a.setAttribute('aria-current', 'page');
  a.append(content);
  return a;
}

function logo(key) {
  const img = document.createElement('img');
  img.src = `assets/${key}-logo.png`;
  img.alt = LABELS[key];
  img.onerror = () => img.replaceWith(LABELS[key]);
  return img;
}

const bar = document.querySelector('.topbar');
if (bar) {
  bar.classList.add('navbar');
  const brand = link('index.html', 'Comic Book Guide', { cls: 'brand', title: t('nav.home') });
  const items = [];
  if (u) {
    const other = u === 'marvel' ? 'dc' : 'marvel';
    items.push(
      link(`universe.html?u=${u}`, logo(u), { cls: 'uni-logo', title: t('nav.about', { u: LABELS[u] }) }),
      link(`characters.html?u=${u}`, t('nav.characters')),
      link(`groups.html?u=${u}&k=teams`, t('nav.teams')),
      link(`groups.html?u=${u}&k=places`, t('nav.places')),
      link(`groups.html?u=${u}&k=realities`, t('nav.realities')),
      link(`events.html?u=${u}`, t('nav.eventsShort'), { title: t('nav.events') }),
      link(`media.html?u=${u}`, t('nav.media')),
      link(`creators.html?u=${u}&r=writer`, t('nav.creators')),
      link(`universe.html?u=${other}`, LABELS[other], { cls: 'other', title: t('nav.switch', { u: LABELS[other] }) }),
    );
  }
  const ul = document.createElement('ul');
  for (const a of items) {
    const li = document.createElement('li');
    li.append(a);
    ul.append(li);
  }
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', t('nav.main'));
  nav.append(ul);
  bar.prepend(brand, nav);
  if (u) setupSearch(bar, u);
  bar.querySelectorAll(':scope > .home, :scope > .crumbs, :scope > .switch').forEach(n => n.remove());
  const setH = () => document.documentElement.style.setProperty('--topbar-h', `${bar.offsetHeight}px`);
  setH();
  addEventListener('resize', setH);
}
