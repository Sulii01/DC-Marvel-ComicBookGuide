#!/usr/bin/env python3
"""Filmy a seriály Marvelu a DC – souhrn ze všech postav.

Výstup: data/media/<univerzum>.json – [{w, name, y, k: film|tv, img, f: [franšízy], c: [ID postav]}]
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
    out = []
    for w, x in works.items():
        order = sorted(range(len(x["c"])), key=lambda i: -x["apps"][i])
        x["c"] = list(dict.fromkeys(x["c"][i] for i in order))
        del x["apps"]
        if fr.get(w):
            x["f"] = sorted(set(fr[w]))
        if img.get(w):
            x["img"] = img[w]
        out.append(x)
    out.sort(key=lambda x: (x.get("y") or 9999, x["name"]))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{u}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] děl: {len(out)} (filmy {sum(x['k'] == 'film' for x in out)}, seriály {sum(x['k'] == 'tv' for x in out)}),"
          f" s franšízou {sum(1 for x in out if x.get('f'))}, s plakátem {sum(1 for x in out if x.get('img'))}", flush=True)


if __name__ == "__main__":
    for u in ("marvel", "dc"):
        build(u)
