// Franšízy filmů a seriálů – sjednocení názvů z Wikidat (série / franšíza) do přehledných skupin.
const RULES = {
  marvel: [
    ['Marvel Cinematic Universe', /Marvel Cinematic Universe|Infinity Saga|Multiverse Saga|Marvel One-Shots/],
    ['X-Men (20th Century Fox)', /X-Men|Wolverine|Deadpool/],
    ['Spider-Man', /Spider-Man|Spider-Verse/],
    ["Sony's Spider-Man Universe", /Sony's Spider-Man Universe/],
    ['Blade', /^Blade/],
    ['Fantastic Four', /Fantastic Four/],
    ['Hulk', /Hulk/],
    ['Punisher', /Punisher/],
  ],
  dc: [
    ['DC Extended Universe', /DC Extended Universe/],
    ['DC Universe (DCU)', /^DC Universe$|DC Studios/],
    ['Arrowverse', /Arrowverse/],
    ['DC Universe Animated Original Movies', /DC Universe Animated Original Movies|DC Animated Movie Universe|Tomorrowverse/],
    ['The Dark Knight Trilogy', /Dark Knight trilogy/i],
    ['Batman', /Batman/],
    ['Superman', /Superman/],
    ['Justice League', /Justice League/],
    ['Teen Titans', /Teen Titans/],
    ['DC Super Hero Girls', /DC Super Hero Girls/],
  ],
};

/** Názvy franšíz, do kterých dílo patří (podle údajů z Wikidat). */
export function franchisesOf(u, m) {
  const out = [];
  for (const [name, re] of RULES[u] || []) if ((m.f || []).some(f => re.test(f))) out.push(name);
  return out;
}
