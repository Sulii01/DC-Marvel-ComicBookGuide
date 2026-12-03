#!/usr/bin/env python3
"""Týmy a místa Marvelu a DC z Fandom wiki.

Vstup:  scripts/groups.json – ručně vybrané týmy a místa („Zobrazovaný název=Přesný název stránky“,
        jinak se stránka dohledá: Marvel „<název> (Earth-616)“, DC „<název>“ / „(Prime Earth)“ / „(New Earth)“).
Výstup: data/groups/<univerzum>.json

Členové týmu (současní, bývalí, vůdci) a obyvatelé místa se berou z infoboxu stránky a propojí se
s postavami na webu (podle stránky postavy na Fandomu). Popis a historie se načítají živě.
Spouštět až po build_fandom.py (potřebuje data postav).
"""
import html, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B                     # noqa: E402
from build_fandom import api               # noqa: E402
from build_events import wikitexts, images  # noqa: E402
from build_creators import canonical       # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data" / "groups"
SUF = {"marvel": [" (Earth-616)", ""], "dc": ["", " (Prime Earth)", " (New Earth)"]}
LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]")
MEMBER_FIELDS = {"leaders": ("Leaders", "TeamLeaders", "Ruler"), "members": ("CurrentMembers", "Residents"),
                 "former": ("FormerMembers",)}
FACTS = {"realities": ("Title", "EarthNumber", "Status"),
         "teams": ("Status", "Identity", "BaseOfOperations", "PlaceOfFormation", "Universe", "Reality"),
         "places": ("Universe", "Reality", "Galaxy", "Planet", "Country", "Capital", "Government", "Population",
                    "Language", "Demonym")}


def field(text, name):
    # hodnota končí až dalším polem infoboxu (CamelCase) – vnořené šablony mají malá písmena („| body =“)
    m = re.search(r"^\|\s*" + name + r"\s*=(.*?)(?=^\|\s*[A-Z]\w*\s*=|\Z)", text, re.M | re.S)
    return m.group(1).strip() if m else ""


def plain(v):
    """Wikitext -> čistý text (odkazy -> popisky, bez šablon, poznámek a HTML)."""
    v = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", v, flags=re.S)
    v = re.sub(r"\{\{[^{}]*\}\}", "", v)
    v = LINK.sub(lambda m: (m.group(2) or m.group(1)).strip(), v)
    v = re.sub(r"<br\s*/?>", "; ", v)
    v = re.sub(r"<[^>]+>|'''?|\[\w+://[^\s\]]+ ?([^\]]*)\]", lambda m: m.group(1) or "", v)
    v = re.sub(r"^\s*[*#:]+\s*", "", v, flags=re.M)
    v = re.sub(r"\s*\n\s*", "; ", html.unescape(v))
    return re.sub(r"(;\s*)+", "; ", v).strip(" ;,")


def resolve(u, names):
    """Najde stránky na Fandomu pro vybrané názvy (první kandidát, který existuje a není rozcestník)."""
    out = {}
    for disp in names:
        disp, _, exact = disp.partition("=")
        cands = [exact] if exact else [disp + s for s in SUF[u]]
        d = api(u, {"action": "query", "titles": "|".join(cands), "redirects": "1",
                    "prop": "pageprops", "ppprop": "disambiguation"})
        q = d.get("query", {})
        norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        pages = {p["title"]: p for p in q.get("pages", [])}
        for c in cands:
            t = redir.get(norm.get(c, c), norm.get(c, c))
            p = pages.get(t)
            if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}):
                out[disp] = t
                break
        else:
            print(f"  ! {u}: stránka pro „{disp}“ nenalezena", flush=True)
    return out


def affiliations(c):
    """Týmy postavy z Fandomu (pole Affiliation): [(název, „c“ současný | „f“ bývalý)].
    Fandom odděluje bývalé týmy slovem „Formerly:“; týmy z Wikidat nemají stav („u“)."""
    out, status = [], "c"
    for raw in c.get("affiliation") or []:
        raw = str(raw)
        if re.match(r"^\s*formerly:?", raw, re.I):
            status = "f"
        after = bool(re.search(r"formerly:?\s*$", raw, re.I))
        name = re.sub(r"^\s*formerly:?\s*|\s*formerly:?\s*$", "", raw, flags=re.I)
        name = re.sub(r"\s*\([^)]*\)", "", name).split(" / ")[-1].strip(" ;,.")
        name = re.sub(r"^the ", "", name, flags=re.I)
        if 2 < len(name) < 60 and not re.match(r"(partner|ally|member|leader|agent|student) of\b", name, re.I):
            out.append((name, status))
        if after:
            status = "f"
    have = {n.lower() for n, _ in out}
    for n in c.get("teams") or []:
        n = re.sub(r"^the ", "", str(n), flags=re.I).strip()
        if n and n.lower() not in have:
            out.append((n, "u"))
    return out


EARTH_OF = {}


def characters(u):
    """Stránka postavy na Fandomu -> ID postavy na webu (+ počet výskytů pro řazení, místa a týmy postavy)."""
    by_page, apps, where, aff = {}, {}, {}, {}
    EARTH_OF.clear()
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        d = json.loads(f.read_text())
        for c in (d.values() if isinstance(d, dict) else d):
            if isinstance(c, dict) and c.get("fandom"):
                by_page[c["fandom"]] = c["id"]
                apps[c["id"]] = c.get("apps") or 0
                where[c["id"]] = " | ".join(str(c.get(k) or "") for k in ("base", "birthplace", "birthplaceF"))
            if isinstance(c, dict) and c.get("id"):
                aff[c["id"]] = affiliations(c)
                m = re.search(r"\(([^()]*)\)$", c.get("fandom") or "")
                if m:
                    EARTH_OF[c["id"]] = m.group(1)
                apps.setdefault(c["id"], c.get("apps") or 0)
    return by_page, apps, where, aff


TEAM_TEMPLATE = re.compile(r"\{\{\s*(Marvel|DC) Database:Team Template", re.I)


def discover(u, aff, known, min_chars=3):
    """Další týmy: názvy z údajů postav, které uvádí aspoň `min_chars` postav a mají na Fandomu stránku týmu.
    Vrací {zobrazovaný název: stránka} a {název z údajů postavy (malými písmeny): stránka}."""
    count = {}
    for items in aff.values():
        for n in {n for n, _ in items}:
            count[n] = count.get(n, 0) + 1
    names = sorted(n for n, k in count.items() if k >= min_chars and n.lower() not in known)
    cand = {n: [n + s for s in SUF[u]] for n in names}
    titles = sorted({t for c in cand.values() for t in c})
    found = {}
    for part in B.chunks(titles, 50):
        d = api(u, {"action": "query", "titles": "|".join(part), "redirects": "1", "prop": "pageprops", "ppprop": "disambiguation"})
        q = d.get("query", {})
        norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        pages = {p["title"]: p for p in q.get("pages", [])}
        for t in part:
            t2 = redir.get(norm.get(t, t), norm.get(t, t))
            p = pages.get(t2)
            if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}):
                found[t] = t2
    name_page = {}
    for n, cs in cand.items():
        for c in cs:
            if c in found:
                name_page[n.lower()] = found[c]
                break
    texts = wikitexts(u, sorted(set(name_page.values())))
    teams = {p for p in set(name_page.values()) if TEAM_TEMPLATE.search(texts.get(p, "")[:400])}
    name_page = {n: p for n, p in name_page.items() if p in teams}
    disp = {}
    for p in sorted(teams):
        disp.setdefault(re.sub(r"\s*\((Earth-616|Prime Earth|New Earth)\)$", "", p), p)
    print(f"[{u}] nalezeno dalších týmů: {len(disp)} (z {len(names)} názvů)", flush=True)
    return disp, name_page


def app_counts(u, titles):
    out = {}
    for part in B.chunks(titles, 50):
        d = api(u, {"action": "query", "prop": "categoryinfo", "titles": "|".join(f"Category:{t}/Appearances" for t in part)})
        for p in d.get("query", {}).get("pages", []):
            out[p["title"][9:-12]] = p.get("categoryinfo", {}).get("pages", 0)
    return out


# ---------------- automatické doplnění lokalit a paralelních Zemí ----------------

LOC_CATS = {"marvel": ["Category:Earth-616/Locations"], "dc": ["Category:Prime Earth Locations", "Category:New Earth Locations"]}
MIN_PLACE_APPS = 10
# typ lokality podle kategorií na Fandomu (první shoda vyhrává)
PLACE_TYPES = [
    ("dimension", r"Dimensions|Realms|Pocket Dimensions|Planes of Existence|Afterlife"),
    ("planet", r"^Planets$|Moons|Asteroids|Homeworlds"),
    ("country", r"^Countries$|Fictional Countries|Nations|Kingdoms|Empires"),
    ("city", r"^Cities$|Towns|Villages|Fictional Cities|Capitals|Neighborhoods|Boroughs|Districts|^Locales$|Streets"),
    ("building", r"Bases|Headquarters|Buildings|Prisons|Schools|Laboratories|Mansions|Towers|Hospitals|Asylums|Castles|Temples|Businesses|Restaurants|Bars|Hotels|Churches|Museums|Universities|Facilities|Penitentiar|^Landmarks$|^Companies$|Newspapers|^Parks$|Stadiums|Bridges"),
    ("region", r"^(Islands|Continents|Regions|Mountains|Forests|Deserts|Oceans|Seas|Rivers|Lakes|Valleys|States|Provinces|Counties|Jungles|Caves|Swamps|Bodies of Water)$"),
    ("space", r"Galaxies|Star Systems|Space Stations|Spacecraft|Starships"),
]


def category_pages(u, cat):
    out, cont = [], {}
    while True:
        d = api(u, {"action": "query", "list": "categorymembers", "cmtitle": cat, "cmlimit": "500", "cmtype": "page", "cmprop": "title", **cont})
        out += [m["title"] for m in d.get("query", {}).get("categorymembers", [])]
        if "continue" not in d:
            return out
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}


def page_types(u, pages):
    out = {}
    for part in B.chunks(pages, 50):
        cont = {}
        cats = {}
        while True:
            d = api(u, {"action": "query", "titles": "|".join(part), "prop": "categories", "cllimit": "max", "clshow": "!hidden", **cont})
            for p in d.get("query", {}).get("pages", []):
                cats.setdefault(p["title"], []).extend(c["title"][9:] for c in p.get("categories", []))
            if "continue" not in d:
                break
            cont = {k: v for k, v in d["continue"].items()}
        for t, cs in cats.items():
            for typ, rx in PLACE_TYPES:
                if any(re.search(rx, c) for c in cs):
                    out[t] = typ
                    break
    return out


def discover_places(u, have):
    """Všechny lokality hlavní reality s aspoň MIN_PLACE_APPS výskyty: {zobrazovaný název: stránka}."""
    pages = sorted({p for cat in LOC_CATS[u] for p in category_pages(u, cat)} - set(have))
    cnt = app_counts(u, pages)
    keep = [p for p in pages if cnt.get(p, 0) >= MIN_PLACE_APPS]
    disp = {}
    for p in sorted(keep, key=lambda p: -cnt.get(p, 0)):
        d = re.sub(r"\s*\((Earth-616|Prime Earth|New Earth)\)$", "", p)
        if d not in disp:
            disp[d] = p
    print(f"[{u}] lokalit na Fandomu: {len(pages)}, s aspoň {MIN_PLACE_APPS} výskyty: {len(disp)}", flush=True)
    return disp


REALITY_CHARS = {"marvel": "Category:{}/Characters", "dc": "Category:{} Characters"}


def discover_realities(u, earth_of, limit=80):
    """Paralelní Země: reality s nejvíce postavami na Fandomu + všechny, ze kterých pochází postava na webu."""
    pages = [p for p in category_pages(u, "Category:Realities") if not re.search(r"/|Listing|Defunct|Beta$", p)]
    size = {}
    for part in B.chunks(pages, 50):
        d = api(u, {"action": "query", "prop": "categoryinfo", "titles": "|".join(REALITY_CHARS[u].format(p) for p in part)})
        for x in d.get("query", {}).get("pages", []):
            size[x["title"]] = x.get("categoryinfo", {}).get("pages", 0)
    chars = {p: size.get(REALITY_CHARS[u].format(p), 0) for p in pages}
    on_site = set(earth_of.values())
    top = sorted(pages, key=lambda p: -chars[p])[:limit]
    keep = [p for p in pages if p in top or (p in on_site and chars[p] >= 5)]
    print(f"[{u}] realit: {len(pages)}, vybráno: {len(keep)}", flush=True)
    return {p: p for p in sorted(keep, key=lambda p: -chars[p])}, chars


def residents(u, page, n=36):
    """Nejznámější postavy reality na Fandomu (pro reality, ze kterých na webu skoro nikdo není)."""
    d = api(u, {"action": "query", "list": "categorymembers", "cmtitle": REALITY_CHARS[u].format(page), "cmlimit": "300", "cmtype": "page", "cmprop": "title"})
    titles = [m["title"] for m in d.get("query", {}).get("categorymembers", [])]
    cnt = app_counts(u, titles)
    best = sorted(titles, key=lambda t: -cnt.get(t, 0))[:n]
    img = images(u, best, 300)
    return [[t, img.get(t), cnt.get(t, 0)] for t in best if cnt.get(t, 0) > 0]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", B.unidecode(s).lower() if hasattr(B, "unidecode") else s.lower()).strip("-")


def build(u, kinds):
    by_page, apps, where, aff = characters(u)
    out = []
    name_page = {}   # název týmu z údajů postavy -> stránka týmu
    kinds = {"realities": [], **kinds}
    for kind, names in kinds.items():
        pages = resolve(u, names)
        ptype = {}
        rchars = {}
        if kind == "places":
            pages.update({d: p for d, p in discover_places(u, pages.values()).items() if d not in pages})
            ptype = page_types(u, list(pages.values()))
        if kind == "realities":
            pages, rchars = discover_realities(u, EARTH_OF)
        if kind == "teams":
            for disp, title in pages.items():
                name_page[disp.lower()] = title
                name_page[re.sub(r"\s*\(.*\)$", "", title).lower()] = title
            more, by_name = discover(u, aff, set(name_page))
            name_page.update(by_name)
            have = set(pages.values())
            pages.update({d: p for d, p in more.items() if p not in have and d not in pages})
        texts = wikitexts(u, list(pages.values()))
        # podstránky se seznamem bývalých členů („See a list of members“)
        sub = {}
        for disp, title in pages.items():
            for m in LINK.finditer(field(texts.get(title, ""), "FormerMembers")):
                if m.group(1).startswith(title + "/") or re.match(r"List of .*members", m.group(1)):
                    sub[title] = m.group(1)
        subtexts = wikitexts(u, list(set(sub.values()))) if sub else {}
        # odkazy na členy -> přesměrování na skutečné stránky postav
        links = set()
        for t in list(texts.values()) + list(subtexts.values()):
            links |= {m.group(1).strip() for m in LINK.finditer(t)}
        canon = canonical(u, sorted(l for l in links if l not in by_page))
        cid = lambda link: by_page.get(link) or by_page.get(canon.get(link, ""))
        curated = {n.partition("=")[0] for n in names}
        cnt = app_counts(u, list(pages.values()))
        imgs = images(u, list(pages.values()), 600)
        for disp, title in pages.items():
            text = texts.get(title, "")
            item = {"id": slug(disp), "kind": kind, "name": disp, "page": title, "apps": cnt.get(title, 0)}
            if disp in curated:
                item["curated"] = True
            if ptype.get(title):
                item["type"] = ptype[title]
            if kind == "realities":
                item["chars"] = rchars.get(title, 0)
                ids = sorted((i for i, e in EARTH_OF.items() if e == title), key=lambda i: -apps.get(i, 0))
                if ids:
                    item["related"] = ids[:240]
                if len(ids) < 12:
                    item["residents"] = residents(u, title)
            if imgs.get(title):
                item["img"] = imgs[title]
            current = set()
            for key, fields in MEMBER_FIELDS.items():
                seen = set(current) if key == "former" else set()
                src = " ".join(field(text, f) for f in fields)
                if key == "former" and title in sub:
                    src += " " + subtexts.get(sub[title], "")
                ids = []
                for m in LINK.finditer(src):
                    i = cid(m.group(1).strip())
                    if i and i not in seen:
                        seen.add(i)
                        ids.append(i)
                if key != "leaders":
                    ids.sort(key=lambda i: -apps.get(i, 0))
                if key == "members":
                    current = set(ids)
                if ids:
                    item[key] = ids
            # místo: postavy, které tam mají základnu nebo se tam narodily
            if kind == "places" and (disp in curated or cnt.get(title, 0) >= 40):
                pat = re.compile(r"(?<![\w-])(" + "|".join(re.escape(n) for n in {disp, re.sub(r" \(.*\)$", "", title)}) + r")(?![\w-])")
                linked = set(item.get("members", [])) | set(item.get("leaders", []))
                extra = sorted((i for i, w in where.items() if i not in linked and pat.search(w)), key=lambda i: -apps.get(i, 0))
                if extra:
                    item["related"] = extra[:120]
            facts = []
            for f in FACTS[kind]:
                v = plain(field(text, f))
                if v and len(v) < 300 and not re.match(r"^(unknown|none|n/a)$", v, re.I):
                    facts.append([f, v])
            if facts:
                item["facts"] = facts
            first = plain(field(text, "First"))
            if first:
                item["first"] = first
            creators = [plain(x) for x in re.split(r"<br\s*/?>|[,;\n]|\band\b", field(text, "Creators"))]
            creators = [c for c in creators if c and len(c) < 60]
            if creators:
                item["creators"] = creators
            out.append(item)
        print(f"[{u}] {kind}: {len(pages)}", flush=True)
    return link_members(u, out, name_page, aff, apps)


def link_members(u, out, name_page, aff, apps):
    """Sloučí členství ze stránek týmů a z údajů postav; zapíše postavám seznam týmů (pole „groups“)."""
    teams = {g["page"]: g for g in out if g["kind"] == "teams"}
    member = {}   # postava -> {tým: stav}
    for g in teams.values():
        for key, st in (("leaders", "l"), ("former", "f"), ("members", "c")):
            for cid in g.get(key, []):
                member.setdefault(cid, {})[g["id"]] = st
    for cid, items in aff.items():
        for name, st in items:
            g = teams.get(name_page.get(name.lower(), ""))
            if not g:
                continue
            m = member.setdefault(cid, {})
            if st in ("c", "f") or g["id"] not in m:
                m[g["id"]] = st if st != "u" else m.get(g["id"], "u")
    by_id = {g["id"]: g for g in teams.values()}
    for g in by_id.values():
        for key in ("members", "former", "other"):
            g.pop(key, None)
    for cid, m in member.items():
        for tid, st in m.items():
            key = {"c": "members", "f": "former", "l": "members", "u": "other"}[st]
            if st == "l" and cid not in by_id[tid].get("leaders", []):
                key = "members"
            by_id[tid].setdefault(key, []).append(cid)
    for g in by_id.values():
        for key in ("members", "former", "other"):
            if g.get(key):
                g[key] = sorted(set(g[key]), key=lambda i: -apps.get(i, 0))
    # týmy z automatického hledání jen s aspoň 3 postavami z webu
    def size(g):
        return len(set(g.get("members", []) + g.get("former", []) + g.get("other", []) + g.get("leaders", [])))
    keep = [g for g in out if g["kind"] != "teams" or g.get("curated") or size(g) >= 3]
    kept = {g["id"] for g in keep}
    # unikátní id
    seen = {}
    for g in keep:
        if g["id"] in seen:
            g["id"] = f"{g['id']}-{seen[g['id']] + 1}"
        seen[g["id"]] = seen.get(g["id"], 0) + 1
    # postavám: [[id týmu, stav]] – současné týmy první, pak podle počtu výskytů týmu
    order = {"c": 0, "l": 0, "u": 1, "f": 2}
    rank = {g["id"]: g.get("apps", 0) for g in keep}
    groups = {cid: sorted(([tid, st] for tid, st in m.items() if tid in kept), key=lambda x: (order[x[1]], -rank.get(x[0], 0)))
              for cid, m in member.items()}
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        d = json.loads(f.read_text())
        for c in (d.values() if isinstance(d, dict) else d):
            if isinstance(c, dict) and c.get("id"):
                c.pop("groups", None)
                if groups.get(c["id"]):
                    c["groups"] = groups[c["id"]]
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] týmů: {sum(g['kind'] == 'teams' for g in keep)}, postav s týmem: {sum(1 for v in groups.values() if v)}", flush=True)
    return keep


def main():
    src = json.loads((ROOT / "scripts" / "groups.json").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for u, kinds in src.items():
        data = build(u, kinds)
        (OUT / f"{u}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        # malý seznam týmů pro odkazy na stránce postavy
        (OUT / f"{u}-teams.json").write_text(json.dumps([{"id": g["id"], "name": g["name"], "page": g["page"]} for g in data if g["kind"] == "teams"],
                                                        ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
