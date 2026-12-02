// Propojení tvůrců (spisovatelé, ilustrátoři) s postavami a událostmi – data/creators/people-<u>.json
// n: jméno -> klíč tvůrce, r: klíč -> [[role, počet komiksů]] (hlavní role první), c: klíč -> ID vytvořených postav
import { el } from './data.js';

const cache = {};
export function loadPeople(u) {
  return cache[u] ??= fetch(`data/creators/people-${u}.json`).then(r => r.ok ? r.json() : { n: {}, r: {}, c: {} })
    .catch(() => ({ n: {}, r: {}, c: {} }));
}

export function creatorUrl(u, key, role) {
  return `creator.html?${new URLSearchParams({ u, r: role, p: key })}`;
}

/** Odkaz na stránku tvůrce podle jména (v hlavní roli), nebo null, když tvůrce na webu nemá stránku. */
export function creatorHref(u, people, name) {
  const key = people.n[name];
  const role = key && people.r[key]?.[0]?.[0];
  return role ? creatorUrl(u, key, role) : null;
}

/** Jména tvůrců jako odkazy oddělené čárkou; duplicity (různé podoby jména) se sloučí. */
export function creatorLinks(u, people, names) {
  const seen = new Set();
  const out = [];
  for (const name of names) {
    const id = people.n[name] || name;
    if (seen.has(id)) continue;
    seen.add(id);
    const href = creatorHref(u, people, name);
    if (out.length) out.push(', ');
    out.push(href ? el('a', { href, class: 'person-link', text: name }) : name);
  }
  return out;
}
