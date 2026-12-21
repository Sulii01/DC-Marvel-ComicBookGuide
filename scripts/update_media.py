#!/usr/bin/env python3
"""Aktualizace filmů a seriálů u postav (nové tituly) bez přestavby celé databáze.

Z Wikidat bere díla, kde postava vystupuje (P674, P1441) i kde ji hraje herec (P161 s kvalifikátorem
role P453 – tak bývají zapsané i čerstvě vydané filmy). Nová díla se PŘIDAJÍ ke stávajícím seznamům
v data/<u>/NN.json (nic se nemaže) a u známých děl se doplní chybějící rok.
Pak spustit build_media.py, build_sources.py a build_texts.py --other.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B   # noqa: E402

ROOT = B.ROOT


def fetch(ids):
    media = {}
    for part in B.chunks(ids, 80):
        sub = "VALUES ?c { " + " ".join(f"wd:{q}" for q in part) + " }"
        rows = B.sparql(f"""
          SELECT ?c ?w ?kind ?wl ?wlc ?title (MIN(?d) AS ?date) WHERE {{
            {sub}
            {{ ?c wdt:P1441 ?w }} UNION {{ ?w wdt:P674 ?c }}
            UNION {{ ?x wdt:P144 ?c . ?x wdt:P1441 ?w }} UNION {{ ?x wdt:P144 ?c . ?w wdt:P674 ?x }}
            UNION {{ ?c wdt:P4969 ?x . ?x wdt:P1441 ?w }} UNION {{ ?c wdt:P4969 ?x . ?w wdt:P674 ?x }}
            UNION {{ ?w p:P161/pq:P453 ?c }} UNION {{ ?x wdt:P144 ?c . ?w p:P161/pq:P453 ?x }}
            UNION {{ ?c wdt:P4969 ?x . ?w p:P161/pq:P453 ?x }}
            VALUES (?t ?kind) {{ {B.MEDIA_TYPES} }}
            ?w wdt:P31 ?t .
            FILTER NOT EXISTS {{ ?w wdt:P136 ?g . VALUES ?g {{ wd:Q185529 wd:Q2483208 wd:Q7148982 }} }}
            ?w rdfs:label ?wl FILTER(lang(?wl)="en" && !REGEX(?wl, "XXX|porn|parody", "i"))
            OPTIONAL {{ ?w rdfs:label ?wlc FILTER(lang(?wlc)="cs") }}
            OPTIONAL {{ ?a schema:about ?w; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title }}
            OPTIONAL {{ ?w wdt:P577 ?d }}
          }} GROUP BY ?c ?w ?kind ?wl ?wlc ?title""")
        for r in rows:
            item = {"name": r["wl"]["value"]}
            if "wlc" in r and r["wlc"]["value"] != item["name"]:
                item["nameCs"] = r["wlc"]["value"]
            if "title" in r:
                item["wiki"] = r["title"]["value"]
            m = re.match(r"(\d{4})", r.get("date", {}).get("value", ""))
            if m:
                item["year"] = int(m.group(1))
            media.setdefault((B.qid(r["c"]["value"]), r["kind"]["value"]), []).append(item)
    return media


def run(u):
    files = sorted((ROOT / "data" / u).glob("*.json"))
    shards = {f: json.loads(f.read_text()) for f in files}
    where = {c["id"]: (f, k) for f, d in shards.items() for k, c in d.items() if isinstance(c, dict) and "id" in c}
    media = fetch(sorted(where))
    added = set()
    for (cid, kind), items in media.items():
        f, k = where[cid]
        c = shards[f][k]
        key = "films" if kind == "film" else "tv"
        lst = c.setdefault(key, [])
        known = {x.get("wiki") or x["name"]: x for x in lst}
        for it in items:
            w = it.get("wiki") or it["name"]
            if w in known:
                if it.get("year") and not known[w].get("year"):
                    known[w]["year"] = it["year"]
                continue
            lst.append(it)
            known[w] = it
            added.add(w)
        lst.sort(key=lambda x: (x.get("year") or 9999, x["name"]))
    for f, d in shards.items():
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] nových děl: {len(added)}", flush=True)
    for w in sorted(added)[:60]:
        print("  +", w)


if __name__ == "__main__":
    for u in sys.argv[1:] or ("marvel", "dc"):
        run(u)
