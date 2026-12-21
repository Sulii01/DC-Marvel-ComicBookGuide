#!/usr/bin/env python3
"""Filmy a seriály Marvelu a DC – souhrn ze všech postav.

Výstup: data/media/<univerzum>.json – [{w, name, y, d: datum vydání, k: film|tv, img, f: [franšízy], c: [ID postav], b: předloha}]
Díla a postavy pocházejí z dat postav (build_data.py --media), plakáty z Wikipedie
a franšízy („Marvel Cinematic Universe“, „DC Extended Universe“…) z Wikidat (P179 série, P8345 franšíza).
Spouštět až po build_fandom.py.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B   # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data" / "media"


def franchises(titles):
    out = {}
    for part in B.chunks(sorted(titles), 60):
        vals = " ".join('"%s"@en' % t.replace('\\', '\\\\').replace('"', '\\"') for t in part)
        rows = B.sparql(f"""
          SELECT DISTINCT ?art ?sl WHERE {{
            VALUES ?art {{ {vals} }}
            ?a schema:about ?w ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?art .
            {{ ?w wdt:P179 ?s }} UNION {{ ?w wdt:P8345 ?s }} UNION {{ ?w wdt:P179/wdt:P179 ?s }}
            ?s rdfs:label ?sl . FILTER(LANG(?sl) = "en")
          }}""")
        for r in rows:
            out.setdefault(r["art"]["value"], []).append(r["sl"]["value"])
    return out


def dates(titles):
    """Nejdřívější datum vydání (P577) – aby se díla ze stejného roku řadila správně."""
    out = {}
    for part in B.chunks(sorted(titles), 60):
        vals = " ".join('"%s"@en' % t.replace('\\', '\\\\').replace('"', '\\"') for t in part)
        rows = B.sparql(f"""
          SELECT ?art ?d ?prec ?us WHERE {{
            VALUES ?art {{ {vals} }}
            ?a schema:about ?w ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?art .
            ?w p:P577 ?st . ?st psv:P577 [ wikibase:timeValue ?d ; wikibase:timePrecision ?prec ] .
            FILTER(?prec >= 10)
            BIND(EXISTS {{ ?st pq:P291 wd:Q30 }} AS ?us)
          }}""")
        best = {}
        for r in rows:
            prec = int(r["prec"]["value"])
            d = r["d"]["value"][:10] if prec >= 11 else r["d"]["value"][:7]
            # přednost: datum s denní přesností, premiéra v USA, pak nejdřívější
            key = (prec < 11, r["us"]["value"] != "true", d)
            if r["art"]["value"] not in best or key < best[r["art"]["value"]]:
                best[r["art"]["value"]] = key
        for art, key in best.items():
            out[art] = key[2]
    return out


DATE_TPL = re.compile(r"\{\{\s*(?:start date|film date|release date|start date and age|dts)\s*\|(?:[^|}]*=[^|}]*\|)*\s*(\d{4})\s*\|\s*(\d{1,2})(?:\s*\|\s*(\d{1,2}))?", re.I)


def wiki_dates(u):
    """Záloha: datum premiéry z infoboxu Wikipedie (released / first_aired) – texty článků stáhl build_sources.py."""
    f = ROOT / ".cache" / "sources" / f"{u}-text.json"
    out = {}
    if not f.exists():
        return out
    for w, x in json.loads(f.read_text()).items():
        if not x:
            continue
        m = re.search(r"\|\s*(?:released|release_date|first_aired|airdate|premiere)\s*=([^\n]*(?:\n(?!\s*\|)[^\n]*)*)", x[1], re.I)
        d = m and DATE_TPL.search(m.group(1))
        if d:
            y, mo, day = d.groups()
            out[w] = f"{y}-{int(mo):02d}" + (f"-{int(day):02d}" if day else "")
    return out


def posters(titles):
    out = {}
    for part in B.chunks(sorted(titles), 50):
        d = B.get("https://en.wikipedia.org/w/api.php", {"action": "query", "format": "json", "formatversion": "2",
                                                         "titles": "|".join(part), "prop": "pageimages",
                                                         "piprop": "thumbnail", "pithumbsize": "400", "pilicense": "any", "redirects": "1"})
        q = d.get("query", {})
        back = {}
        for x in q.get("normalized", []) + q.get("redirects", []):
            back[x["to"]] = back.get(x["from"], x["from"])
        for p in q.get("pages", []):
            if p.get("thumbnail"):
                out[back.get(p["title"], p["title"])] = p["thumbnail"]["source"]
    return out


def build(u):
    works = {}
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        d = json.loads(f.read_text())
        for c in (d.values() if isinstance(d, dict) else d):
            if not isinstance(c, dict):
                continue
            for kind, key in (("film", "films"), ("tv", "tv")):
                for m in c.get(key) or []:
                    w = m.get("wiki") or m["name"]
                    x = works.setdefault(w, {"w": w, "name": m["name"], "k": kind, "c": [], "apps": []})
                    if m.get("year") and not x.get("y"):
                        x["y"] = m["year"]
                    if m.get("nameCs"):
                        x["nameCs"] = m["nameCs"]
                    x["c"].append(c["id"])
                    x["apps"].append(c.get("apps") or 0)
    fr = franchises(works)
    img = posters(works)
    day = {**wiki_dates(u), **dates(works)}
    old = {}
    if (OUT / f"{u}.json").exists():   # komiksové předlohy (build_sources.py) se zachovají
        old = {x["w"]: x for x in json.loads((OUT / f"{u}.json").read_text())}
    out = []
    for w, x in works.items():
        order = sorted(range(len(x["c"])), key=lambda i: -x["apps"][i])
        x["c"] = list(dict.fromkeys(x["c"][i] for i in order))
        del x["apps"]
        if fr.get(w):
            x["f"] = sorted(set(fr[w]))
        if img.get(w):
            x["img"] = img[w]
        if day.get(w) and (not x.get("y") or day[w].startswith(str(x["y"]))):
            x["d"] = day[w]
        if old.get(w, {}).get("b"):
            x["b"] = old[w]["b"]
        out.append(x)
    out.sort(key=lambda x: (x.get("y") or 9999, x.get("d") or "9", x["name"]))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{u}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] děl: {len(out)} (filmy {sum(x['k'] == 'film' for x in out)}, seriály {sum(x['k'] == 'tv' for x in out)}),"
          f" s franšízou {sum(1 for x in out if x.get('f'))}, s plakátem {sum(1 for x in out if x.get('img'))}", flush=True)


if __name__ == "__main__":
    for u in ("marvel", "dc"):
        build(u)
