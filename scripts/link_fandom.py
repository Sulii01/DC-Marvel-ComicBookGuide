#!/usr/bin/env python3
"""Dohledá stránku na Fandomu postavám, které ji po build_fandom.py nemají – i mimo hlavní realitu
(např. The Batman Who Laughs = „Bruce Wayne (Earth -22)“, Spider-Man 2099 = „Miguel O'Hara (Earth-928)“).

Kandidáti: odkaz „Fandom article ID“ z Wikidat (P6262) a vyhledávání jména na Fandomu.
Stránka se přijme jen tehdy, když je to stránka postavy (Character Template), není přiřazená jiné postavě
a jméno postavy odpovídá přezdívce nebo jménu v infoboxu (a skutečné jméno z Wikidat, pokud ho známe).
Postavě se doplní fandom, počet výskytů, obrázek a pár údajů z infoboxu (zapisuje do data/<u>/*.json a data/<u>.json).
Spouštět po build_fandom.py, před build_groups.py.
"""
import json, re, sys, unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B                      # noqa: E402
from build_fandom import api                # noqa: E402
from build_events import wikitexts, images  # noqa: E402

ROOT = B.ROOT
SUB = {"marvel": "marvel", "dc": "dc"}
CHAR_TEMPLATE = re.compile(r"\{\{\s*(Marvel|DC) Database:Character Template", re.I)
LINK = re.compile(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]")
# verze z animovaných a hraných seriálů a filmů (MCU) – postava z webu je komiksová
SCREEN = re.compile(r"\((DCAU|Earth-199999|Earth-9997|Earth-96283|Earth-120703|Earth-121698|[^)]*(TV Series|Film|Movie)[^)]*)\)$", re.I)
SKIP_TITLE = re.compile(r" Vol \d|\(Collected\)|/|^Category:|^File:|Gallery|Appearances|\((film|TV Series|video game)", re.I)


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)|\{\{.*?\}\}|<.*?>|^the ", "", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def field(text, name):
    m = re.search(r"^\|\s*" + name + r"\s*=(.*?)(?=^\|\s*[A-Z]\w*\s*=|\Z)", text, re.M | re.S)
    if not m:
        return ""
    v = LINK.sub(lambda x: x.group(1), m.group(1))
    v = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>|\{\{[^{}]*\}\}|<[^>]+>|'''?", "", v, flags=re.S)
    return re.sub(r"\s+", " ", v).strip(" ;,")


def load(u):
    shards = {}
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        shards[f] = json.loads(f.read_text())
    return shards


def wikidata_pages(qids, wiki):
    out = {}
    for part in B.chunks(sorted(q for q in qids if q.startswith("Q")), 300):
        vals = " ".join("wd:" + q for q in part)
        for r in B.sparql(f"SELECT ?c ?v WHERE {{ VALUES ?c {{ {vals} }} ?c wdt:P6262 ?v }}"):
            v = r["v"]["value"]
            if v.startswith(wiki + ":"):
                out.setdefault(r["c"]["value"].rsplit("/", 1)[1], []).append(v.split(":", 1)[1].replace("_", " "))
    return out


def search(u, name):
    d = api(u, {"action": "query", "list": "search", "srsearch": name, "srlimit": "8", "srnamespace": "0"})
    return [x["title"] for x in d.get("query", {}).get("search", []) if not SKIP_TITLE.search(x["title"])]


def run(u):
    shards = load(u)
    chars = [c for d in shards.values() for c in d.values()]
    taken = {c["fandom"] for c in chars if c.get("fandom")}
    todo = [c for c in chars if not c.get("fandom")]
    wd = wikidata_pages([c["id"] for c in todo], SUB[u])
    cands = {}
    for c in todo:
        names = [c.get("baseName") or c["name"]]
        cs = list(wd.get(c["id"], []))
        for n in names:
            cs += search(u, re.sub(r"\s*\(.*\)$", "", n))
        cands[c["id"]] = [x for x in dict.fromkeys(cs) if x not in taken]
    texts = wikitexts(u, sorted({t for cs in cands.values() for t in cs}))
    allpages = sorted({t for cs in cands.values() for t in cs if CHAR_TEMPLATE.search(texts.get(t, "")[:600])})
    papps = {}
    for part in B.chunks(allpages, 50):
        d = api(u, {"action": "query", "prop": "categoryinfo", "titles": "|".join(f"Category:{t}/Appearances" for t in part)})
        for p in d.get("query", {}).get("pages", []):
            papps[p["title"][9:-12]] = p.get("categoryinfo", {}).get("pages", 0)
    # jména, která už má jiná (propojená) postava – nepropojená postava se stejným jménem je nejspíš duplicita
    used = set()
    for c in chars:
        if c.get("fandom"):
            used |= {norm(c.get("name") or ""), norm(c.get("alias") or ""), norm(c.get("realName") or "")} - {""}
            r = norm(c.get("realName") or "").split()
            if len(r) > 2:
                used.add(f"{r[0]} {r[-1]}")   # „Peter Benjamin Parker“ -> „Peter Parker“
    found = {}
    for c in todo:
        want = {norm(c.get("baseName") or c["name"]), norm(c["name"]), norm(c.get("alias") or "")} - {""}
        real = norm(c.get("realName") or "")
        direct = set(wd.get(c["id"], []))
        if norm(c.get("baseName") or c["name"]) in used:
            continue
        for t in cands[c["id"]]:
            text = texts.get(t, "")
            if not CHAR_TEMPLATE.search(text[:600]) or t in taken or SCREEN.search(t):
                continue
            # „Invisible Kid (Jacques Foccart)“: jméno v závorce musí být v názvu stránky nebo ve skutečném jménu
            m = re.search(r"\(([^)]*)\)$", c["name"])
            if m and not re.search(r"fictional|comics|character|#", m.group(1), re.I):
                extra = set(norm(m.group(1)).split())
                if extra and not extra & set((norm(t) + " " + norm(field(text, "RealName"))).split()):
                    continue
            # odkaz z Wikidat se bere vždy; jinak přesná hlavní přezdívka / jméno a aspoň 5 výskytů
            # mimo hlavní realitu jen známé verze (aspoň 20 výskytů), jinak aspoň 5
            need = 5 if B.EARTHS[u].search(t) else 20
            if papps.get(t, 0) < need:
                continue
            if t not in direct:
                names = {norm(field(text, f)) for f in ("CurrentAlias", "MainAlias", "Name")} - {""}
                if not (want & names):
                    continue
            # skutečné jméno (Wikidata) musí sedět, pokud ho stránka uvádí
            page_real = norm(field(text, "RealName"))
            if real and page_real and not (set(real.split()) & set(page_real.split())):
                continue
            found[c["id"]] = (t, text)
            taken.add(t)
            break
    print(f"[{u}] bez Fandomu: {len(todo)}, dohledáno: {len(found)}", flush=True)
    if not found:
        return
    pages = [t for t, _ in found.values()]
    apps = {}
    for part in B.chunks(pages, 50):
        d = api(u, {"action": "query", "prop": "categoryinfo", "titles": "|".join(f"Category:{t}/Appearances" for t in part)})
        for p in d.get("query", {}).get("pages", []):
            apps[p["title"][9:-12]] = p.get("categoryinfo", {}).get("pages", 0)
    imgs = images(u, pages, 400)
    by_id = {c["id"]: c for c in chars}
    for cid, (t, text) in found.items():
        c = by_id[cid]
        c["fandom"] = t
        if apps.get(t):
            c["apps"] = max(c.get("apps") or 0, apps[t])
        if imgs.get(t) and not c.get("img"):
            c["img"] = imgs[t]
        m = re.search(r"\(([^()]*)\)$", t)
        if m and not c.get("earth"):
            c["earth"] = m.group(1)
        for key, f in (("realName", "RealName"), ("alias", "CurrentAlias"), ("eyesF", "Eyes"), ("hairF", "Hair"),
                       ("genderF", "Gender"), ("origin", "Origin"), ("firstF", "First"), ("birthplaceF", "PlaceOfBirth")):
            v = field(text, f)
            if v and not c.get(key) and len(v) < 200:
                c[key] = v
        print(f"  {c['name']} -> {t} ({c.get('apps', 0)} výskytů)", flush=True)
    for f, d in shards.items():
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    # index (seznam postav): výskyty, obrázek a realita
    idx_f = ROOT / "data" / f"{u}.json"
    idx = json.loads(idx_f.read_text())
    for row in idx:
        c = by_id.get(row["id"])
        if c and row["id"] in found:
            for k in ("apps", "img", "earth"):
                if c.get(k):
                    row[k] = c[k]
    idx_f.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    for u in sys.argv[1:] or ["marvel", "dc"]:
        run(u)
