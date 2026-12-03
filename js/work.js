// Detail filmu nebo seriálu: plakát, rok, franšíza, popis z Wikipedie a postavy z webu, které v díle vystupují.
import { getUniverse, el } from './data.js';
import { t, lang, translateBox } from './i18n.js';
import { charGrid } from './cards.js';
import { franchisesOf } from './franchise.js';
import { textFor } from './texts.js';

const u = getUniverse();
const params = new URLSearchParams(location.search);
const w = params.get('w');
if (!u || !w) location.replace('index.html');
document.body.classList.add(u.key);
const $ = x => document.getElementById(x);
const wikiUrl = title => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function main() {
  const list = await fetch(`data/media/${u.key}.json`).then(r => r.json());
  const m = list.find(x => x.w === w);
  if (!m) throw new Error('not found');
  const name = m.name;
  document.title = `${name} – ${u.label} – Comic Book Guide`;
  $('kicker').append(el('a', { href: `media.html?u=${u.key}`, text: t('md.title', { u: u.label }) }));
  $('name').textContent = name;
  if (lang === 'cs' && m.nameCs && m.nameCs !== name) $('sub').textContent = m.nameCs;
  $('badges').append(el('span', { class: 'badge role', text: t(m.k === 'tv' ? 'md.tvOne' : 'md.film') }),
    m.y ? el('span', { class: 'badge count', text: String(m.y) }) : null,
    ...franchisesOf(u.key, m).map(f => el('a', { class: 'badge count other-role', href: `media.html?u=${u.key}&fr=${encodeURIComponent(f)}`, text: f })));
  $('state').hidden = true;
  $('content').hidden = false;

  const img = $('full');
  img.alt = `${t('c.poster')} – ${name}`;
  if (m.img) {
    img.src = m.img;
    img.onload = () => { $('hero-bg').style.backgroundImage = `url("${m.img}")`; };
    img.onerror = () => img.closest('figure').hidden = true;
    $('credit').append(`${t('c.poster')}: `, el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: t('md.wiki') }));
  } else img.closest('figure').hidden = true;

  charGrid(u.key, $('chars'), m.c, 24).then(n => { if (n) $('chars-panel').hidden = false; });
  loadAbout(m);
}

async function loadAbout(m) {
  const box = $('bio');
  const pre = await textFor(u.key, 'media', m.w);
  if (pre) {
    box.replaceChildren(...pre.parts);
    box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
      el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: `${t('md.wiki')} – ${m.w}` }), ' (CC BY-SA 4.0)'));
    return;
  }
  try {
    const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', prop: 'extracts',
      exintro: '1', explaintext: '1', redirects: '1', titles: m.w });
    const d = await fetch(`https://en.wikipedia.org/w/api.php?${p}`).then(r => r.json());
    const text = d.query?.pages?.[0]?.extract || '';
    const paras = text.split(/\n+/).map(s => s.trim()).filter(s => s.length > 40);
    if (!paras.length) throw new Error('empty');
    box.replaceChildren(...paras.map(s => el('p', { text: s })));
    box.parentElement.append(el('p', { class: 'source' }, `${t('c.source')}: `,
      el('a', { href: wikiUrl(m.w), target: '_blank', rel: 'noopener', text: `${t('md.wiki')} – ${m.w}` }), ' (CC BY-SA 4.0)'));
    if (lang === 'cs') translateBox(box);
  } catch {
    box.replaceChildren(el('p', { class: 'state', text: t('md.noAbout') }));
  }
}

main().catch(() => { $('state').textContent = t('gr.error'); });
