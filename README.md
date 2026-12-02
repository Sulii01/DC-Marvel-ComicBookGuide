# DC-Marvel-ComicBookGuide

Neoficiální fanouškovský průvodce postavami Marvelu a DC. Čistě statický web (HTML + CSS + JS), bez buildu.

## Stránky
Všechny stránky mají stejnou horní lištu (`js/nav.js`) převzatou z původní verze webu: jméno vlevo, vpravo logo univerza, Postavy, Hlavní události, přepnutí na druhé univerzum a CZ/EN.

- `index.html` – výběr univerza kliknutím na logo Marvel / DC
- `universe.html?u=marvel|dc` – co je Marvel / DC: historie vydavatelství (`data/about.json`), základní fakta a rozcestník na postavy a hlavní události
- `characters.html?u=…` – mřížka „hlav“ postav se jménem nad obrázkem; hledání, řazení A→Z, Z→A, od nejnovějších, od nejstarších a filtr hrdina / záporák / antihrdina
- `character.html?u=…&id=…` – detail postavy: obrázek celé postavy, příběh, specifikace, schopnosti, vzhled, komiksy, seriály a filmy
- `events.html?u=…` – hlavní události (crossovery) univerza
- `event.html?u=…&id=…` – detail události: vlastní shrnutí příběhu, podrobný děj z Fandomu a seznam komiksů s obálkami (hlavní série / navazující sešity)
- `creators.html?u=…&r=writer|penciler` – spisovatelé / ilustrátoři (fotka, počet napsaných komiksů, hledání a řazení)
- `creator.html?u=…&r=writer&p=…` – detail spisovatele: údaje a životopis z Fandomu, napsané komiksy s obálkami (abecedně / od nejnovějšího / od nejstaršího)
- `groups.html?u=…&k=teams|places` – týmy a místa; `group.html?u=…&k=…&id=…` – detail: údaje, popis z Fandomu, vůdci, členové / obyvatelé, výskyty v komiksech
- `media.html?u=…` – filmy a seriály (druh, franšíza, řazení); `work.html?u=…&w=…` – detail díla: plakát, popis z Wikipedie, postavy
- hledání v horní liště (zkratka / nebo Ctrl+K) – postavy, týmy, místa, události, filmy, tvůrci

## Zdroje dat
Data se vytváří skripty (v tomto pořadí):

```bash
python3 scripts/build_data.py        # Wikidata + filmy/seriály + čeština -> data/base/
python3 scripts/fetch_official.py    # oficiální ikony hlav z dc.com -> data/official/dc.json
python3 scripts/build_fandom.py      # všechny postavy z Fandomu s aspoň 10 výskyty -> data/<u>.json + data/<u>/NN.json
python3 scripts/build_events.py      # hlavní události podle scripts/events.json -> data/events/<u>.json
python3 scripts/link_fandom.py       # postavám bez stránky na Fandomu ji dohledá i mimo hlavní realitu (např. Earth -22)
python3 scripts/build_groups.py      # týmy a místa (scripts/groups.json + týmy z údajů postav) -> data/groups/<u>.json, postavám doplní pole groups
python3 scripts/build_media.py       # filmy a seriály ze všech postav (+ franšízy z Wikidat, plakáty) -> data/media/<u>.json
python3 scripts/build_creators.py writer penciler links   # spisovatelé a ilustrátoři z Fandomu -> data/creators/<role>-<u>.json, propojení s postavami a událostmi -> people-<u>.json (až po build_fandom a build_events)
```

- **Marvel Database a DC Database (Fandom, CC BY-SA)**: postavy hlavních realit, údaje z infoboxů, obrázky, komiksy a podrobný děj (načítá se živě, vždy s odkazem na zdroj).
- **dc.com**: oficiální čtvercové ikony hlav postav DC (stejné jako v původní verzi webu). marvel.com automatické stahování blokuje, Marvel proto používá obrázky z Fandomu.
- **Wikidata** (CC0) a **Wikipedie**: základ databáze, filmy a seriály, plakáty.
- **Superhero API** (akabab): statistiky schopností, kde existují.
- Shrnutí událostí a texty o historii Marvelu a DC jsou vlastní (`scripts/events.json`, `data/about.json`).

## Vlastní obrázky postav
Ulož obrázek do `assets/characters/` a přidej řádek do `IMAGE_OVERRIDES` v `js/data.js` (klíč je Wikidata ID postavy, je vidět v URL stránky postavy). Batman už je připravený, stačí nahrát `assets/characters/batman.jpg`.

## Loga
Oficiální loga do repa nejsou přiložená. Ulož je jako `assets/marvel-logo.png` a `assets/dc-logo.png` a úvodní stránka je automaticky použije (jinak se zobrazí textová náhrada).

## Spuštění
```bash
python3 -m http.server 8000
```
a otevři https://sulii01.github.io/DC-Marvel-ComicBookGuide/
