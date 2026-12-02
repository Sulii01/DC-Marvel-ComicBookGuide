#!/usr/bin/env python3
"""Hlavní události (crossovery) Marvelu a DC: seznam komiksů s obálkami z Fandom wiki.

Vstup:  scripts/events.json   (ručně vybrané události, vlastní české/anglické shrnutí příběhu)
Výstup: data/events/<univerzum>.json

Komiksy události = čísla v kategorii události na Fandomu (např. Category:Civil War (Event)),
seřazená podle data vydání. „Hlavní série“ je řada, ve které událost začíná (pole First v infoboxu).
Ukládají se jen fakta a odkazy na obrázky; podrobný děj se načítá živě z Fandomu.
"""
import html, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B          # noqa: E402
from build_fandom import api, category_members   # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data" / "events"
SUB = {"marvel": "marvel", "dc": "dc"}
ISSUE = re.compile(r"^(.+ Vol \d+) (\S+)$")
COLLECTION = re.compile(r"\b(TPB|HC|Omnibus|Script Book|Collection|Digest|Epic Collection|Box Set|Poster|Handbook)\b", re.I)
MAX_COMICS = 160


def field(text, name):
    m = re.search(r"\|\s*" + name + r"\s*=\s*([^\n|]*)", text)
    return m.group(1).strip() if m else ""


def wikitexts(sub, titles):
    out = {}
    for part in B.chunks(titles, 50):
        d = api(sub, {"action": "query", "titles": "|".join(part), "prop": "revisions",
                      "rvprop": "content", "rvslots": "main", "redirects": "1"})
        for pg in d.get("query", {}).get("pages", []):
            rev = (pg.get("revisions") or [{}])[0]
            out[pg["title"]] = rev.get("slots", {}).get("main", {}).get("content", "")
    return out


def images(sub, titles, size=300):
    out = {}
    for part in B.chunks(titles, 50):
        d = api(sub, {"action": "query", "titles": "|".join(part), "prop": "pageimages",
                      "piprop": "thumbnail", "pithumbsize": str(size), "redirects": "1"})
        for pg in d.get("query", {}).get("pages", []):
            if pg.get("thumbnail"):
                out[pg["title"]] = pg["thumbnail"]["source"]
    return out


MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august",
                                       "september", "october", "november", "december"], 1)}


def month_of(v):
    v = v.strip().lower()
    if v.isdigit():
        return int(v)
    return MONTHS.get(v[:3] and next((k for k in MONTHS if k.startswith(v[:3])), ""), 0)


def build(key, events):
    sub = SUB[key]
    out = []
    for ev in events:
        page = ev["page"]
        text = wikitexts(sub, [page]).get(page, "")
        # hlavní série: ručně v events.json („core“), jinak řada z pole First v infoboxu události
        first = re.sub(r"\[\[|\]\]|\{\{[^}]*\}\}", "", field(text, "First")).split("|")[0].strip()
        core = set(ev.get("core") or ([ISSUE.match(first).group(1)] if ISSUE.match(first) else []))
        cat = f"Category:{page}"
        members = [m["title"] for m in category_members(sub, cat)]
        # krátké série, které celé patří k události („full“), i když některá čísla v kategorii chybí
        core |= set(ev.get("full", []))
        for series in ev.get("full", []):
            cont = {}
            while True:
                d = api(sub, {"action": "query", "list": "allpages", "apprefix": series + " ", "aplimit": "500",
                              "apfilterredir": "nonredirects", **cont})
                members += [x["title"] for x in d.get("query", {}).get("allpages", [])
                            if ISSUE.match(x["title"]) and ISSUE.match(x["title"]).group(1) == series]
                if "continue" not in d:
                    break
                cont = {"apcontinue": d["continue"]["apcontinue"]}
        members = list(dict.fromkeys(members))
        issues = [t for t in members if ISSUE.match(t) and not COLLECTION.search(t)]
        info = wikitexts(sub, issues)
        rows = []
        people = {"writers": {}, "pencilers": {}}   # tvůrci hlavní série (kolikrát se objevili)
        for t in issues:
            if ISSUE.match(t).group(1) in core:
                for role, key2 in (("Writer", "writers"), ("Penciler", "pencilers")):
                    for v in re.findall(r"\|\s*" + role + r"\d+_\d+\s*=\s*([^\n|]+)", info.get(t, "")):
                        v = html.unescape(re.sub(r"\[\[|\]\]|\{\{[^}]*\}\}|<[^>]+>", "", v)).strip()
                        if v and v.lower() not in ("uncredited", "unknown"):
                            people[key2][v] = people[key2].get(v, 0) + 1
        for t in issues:
            w = info.get(t, "")
            y = re.search(r"\d{4}", field(w, "Year") or field(w, "ReleaseDate") or "")
            rows.append({"t": t, "y": int(y.group(0)) if y else None, "m": month_of(field(w, "Month")),
                         "main": ISSUE.match(t).group(1) in core})
        # pořadí vydání: rok, měsíc, hlavní série dřív, pak číslo sešitu
        def num(t):
            n = re.search(r"(\d+)$", t)
            return int(n.group(1)) if n else 0
        rows.sort(key=lambda r: (r["y"] or 9999, r["m"] or 13, not r["main"], ISSUE.match(r["t"]).group(1), num(r["t"])))
        # hlavní série vždy celá, doplňkové sešity do limitu
        main = [r for r in rows if r["main"]]
        rest = [r for r in rows if not r["main"]][:max(0, MAX_COMICS - len(main))]
        keep = {r["t"] for r in main + rest}
        rows = [r for r in rows if r["t"] in keep]
        covers = images(sub, [r["t"] for r in rows])
        for r in rows:
            if covers.get(r["t"]):
                r["img"] = covers[r["t"]]
            if not r["m"]:
                del r["m"]
            if not r["main"]:
                del r["main"]
        img = images(sub, [page], 600).get(page)
        ev = {k: v for k, v in ev.items() if k not in ("core", "full")}
        top = lambda d, n: [k for k, _ in sorted(d.items(), key=lambda x: -x[1])[:n]]
        out.append({**ev, "img": img, "count": len(issues), "writers": top(people["writers"], 3),
                    "pencilers": top(people["pencilers"], 4), "comics": rows})
        print(f"[{key}] {page}: {len(issues)} sešitů (hlavní série {', '.join(core) or '–'}: {len(main)})", flush=True)
    return out


def main():
    src = json.loads((ROOT / "scripts" / "events.json").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for key, events in src.items():
        data = build(key, events)
        (OUT / f"{key}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
