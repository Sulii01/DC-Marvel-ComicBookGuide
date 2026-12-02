// Horní navigační lišta (podle původní verze webu): jméno vlevo, odkazy vpravo, přepínač jazyka.
// Každá stránka má <header class="topbar navbar"></header> a načte tento modul.
import { t } from './i18n.js';

const LABELS = { marvel: 'Marvel', dc: 'DC' };
const params = new URLSearchParams(location.search);
const u = LABELS[params.get('u')] ? params.get('u') : null;
const page = location.pathname.split('/').pop() || 'index.html';
// stránka detailu patří pod svůj seznam
const section = { 'character.html': 'characters.html', 'event.html': 'events.html', 'creator.html': 'creators.html' }[page] || page;

function link(href, content, { cls, title } = {}) {
  const a = document.createElement('a');
  a.href = href;
  if (cls) a.className = cls;
  if (title) a.title = title;
  const r = params.get('r');
  if (href.split('?')[0] === section && (!u || href.includes(`u=${u}`)) && (!r || !href.includes('r=') || href.includes(`r=${r}`))) a.setAttribute('aria-current', 'page');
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
      link(`events.html?u=${u}`, t('nav.events')),
      link(`creators.html?u=${u}&r=writer`, t('nav.writers')),
      link(`creators.html?u=${u}&r=penciler`, t('nav.pencilers')),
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
  bar.querySelectorAll(':scope > .home, :scope > .crumbs, :scope > .switch').forEach(n => n.remove());
  const setH = () => document.documentElement.style.setProperty('--topbar-h', `${bar.offsetHeight}px`);
  setH();
  addEventListener('resize', setH);
}
