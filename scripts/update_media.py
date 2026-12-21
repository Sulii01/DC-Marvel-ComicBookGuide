#!/usr/bin/env python3
"""Aktualizace filmů a seriálů u postav (nové tituly) bez přestavby celé databáze.

Z Wikidat bere díla, kde postava vystupuje (P674, P1441) i kde ji hraje herec (P161 s kvalifikátorem
role P453 – tak bývají zapsané i čerstvě vydané filmy). Nová díla se PŘIDAJÍ ke stávajícím seznamům
v data/<u>/NN.json (nic se nemaže) a u známých děl se doplní chybějící rok.
Hledá jen díla vydaná od roku --since (výchozí 2022), aby dotazy byly rychlé.
Pak spustit build_media.py, build_sources.py a build_texts.py --other.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B   # noqa: E402

ROOT = B.ROOT


SINCE = int(sys.argv[sys.argv.index("--since") + 1]) if "--since" in sys.argv else 2022


def fetch(ids):
    media = {}
    for i, part in enumerate(B.chunks(ids, 150)):
        if i % 5 == 0:
            print(f"  postavy {i * 150}/{len(ids)}", flush=True)
        sub = "VALUES ?c { " + " ".join(f"wd:{q}" for q in part) + " }"
        rows = B.sparql(f"""
          SELECT ?c ?w ?kind ?wl ?wlc ?title (MIN(?d) AS ?date) WHERE {{
            {sub}
            {{ ?c wdt:P1441 ?w }} UNION {{ ?w wdt:P674 ?c }}
            UNION {{ ?x wdt:P144 ?c . ?x wdt:P1441 ?w }} UNION {{ ?x wdt:P144 ?c . ?w wdt:P674 ?x }}
            UNION {{ ?c wdt:P4969 ?x . ?x wdt:P1441 ?w }} UNION {{ ?c wdt:P4969 ?x . ?w wdt:P674 ?x }}
            VALUES (?t ?kind) {{ {B.MEDIA_TYPES} }}
            ?w wdt:P31 ?t .
            FILTER NOT EXISTS {{ ?w wdt:P136 ?g . VALUES ?g {{ wd:Q185529 wd:Q2483208 wd:Q7148982 }} }}
            ?w rdfs:label ?wl FILTER(lang(?wl)="en" && !REGEX(?wl, "XXX|porn|parody", "i"))
            OPTIONAL {{ ?w rdfs:label ?wlc FILTER(lang(?wlc)="cs") }}
            OPTIONAL {{ ?a schema:about ?w; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title }}
            ?w wdt:P577 ?d . FILTER(YEAR(?d) >= {SINCE})
          }} GROUP BY ?c ?w ?kind ?wl ?wlc ?title""")
        for r in rows:
            item = {"name": r["wl"]["value"], "_q": B.qid(r["w"]["value"])}
            if "wlc" in r and r["wlc"]["value"] != item["name"]:
                item["nameCs"] = r["wlc"]["value"]
            if "title" in r:
                item["wiki"] = r["title"]["value"]
            m = re.match(r"(\d{4})", r.get("date", {}).get("value", ""))
            if m:
                item["year"] = int(m.group(1))
            media.setdefault((B.qid(r["c"]["value"]), r["kind"]["value"]), []).append(item)
    return media


# franšízy (Wikidata): MCU, Sony's Spider-Man Universe, Spider-Man ve filmu; DC Universe (komiks i DCU), DCEU, Arrowverse,
# Batman/Superman ve filmu, DC Animated Movie Universe, Tomorrowverse
FRANCHISE_ITEMS = {"marvel": "wd:Q642878 wd:Q55537283 wd:Q2307877",
                   "dc": "wd:Q1152150 wd:Q18281265 wd:Q116545465 wd:Q20775209 wd:Q113094863 wd:Q2111133 wd:Q2158362 wd:Q27703173 wd:Q115475274"}

def by_cast(u, chars):
    """Nová díla z franšíz Marvelu / DC: role herců (P453) spárované s postavami podle QID nebo podle jména."""
    names = {}
    for c in sorted(chars.values(), key=lambda c: -(c.get("apps") or 0)):
        for n in [c["name"], re.sub(r"\s*\(.*\)$", "", c["name"]), c.get("realName")]:
            if n:
                names.setdefault(n.lower(), c["id"])
    works = [B.qid(r["w"]["value"]) for r in B.sparql(f"""
      SELECT DISTINCT ?w WHERE {{
        VALUES ?f0 {{ {FRANCHISE_ITEMS[u]} }}
        ?w wdt:P179|wdt:P8345|wdt:P1080 ?f0 .
        ?w wdt:P577 ?d0 . FILTER(YEAR(?d0) >= {SINCE})
      }}""")]
    print(f"[{u}] nových děl ve franšízách: {len(works)}", flush=True)
    rows = []
    for part in B.chunks(works, 40):
        rows += B.sparql(f"""
      SELECT ?w ?kind ?wl ?wlc ?title ?d ?r ?rl ?b WHERE {{
        VALUES ?w {{ {" ".join("wd:" + q for q in part)} }}
        VALUES (?t ?kind) {{ {B.MEDIA_TYPES} }}
        ?w wdt:P31 ?t ; wdt:P577 ?d .
        ?w rdfs:label ?wl FILTER(lang(?wl)="en")
        OPTIONAL {{ ?w rdfs:label ?wlc FILTER(lang(?wlc)="cs") }}
        OPTIONAL {{ ?a schema:about ?w; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title }}
        {{ ?w p:P161/pq:P453 ?r }} UNION {{ ?w wdt:P674 ?r }} UNION {{ ?w p:P725/pq:P453 ?r }}
        OPTIONAL {{ ?r rdfs:label ?rl FILTER(lang(?rl)="en") }}
        OPTIONAL {{ {{ ?r wdt:P144 ?b }} UNION {{ ?b wdt:P4969 ?r }} }}
      }}""")
    media = {}
    for r in rows:
        cid = next((x for x in (B.qid(r["r"]["value"]), B.qid(r.get("b", {}).get("value", "")) if "b" in r else None) if x in chars), None)
        if not cid and "rl" in r:
            cid = names.get(r["rl"]["value"].lower())
        if not cid:
            continue
        item = {"name": r["wl"]["value"]}
        if "wlc" in r and r["wlc"]["value"] != item["name"]:
            item["nameCs"] = r["wlc"]["value"]
        if "title" in r:
            item["wiki"] = r["title"]["value"]
        y = int(r["d"]["value"][:4])
        lst = media.setdefault((cid, r["kind"]["value"]), [])
        old = next((x for x in lst if x["name"] == item["name"]), None)
        if old:
            old["year"] = min(old["year"], y)
        else:
            lst.append({**item, "year": y})
    print(f"[{u}] podle obsazení: {len({x['name'] for v in media.values() for x in v})} děl", flush=True)
    return media


VERIFY = "wdt:P144|wdt:P179|wdt:P8345|wdt:P1080|wdt:P272|wdt:P750"
VERIFY_RE = {"marvel": "Marvel", "dc": "^DC|DC Comics|DC Studios|DC Entertainment|DC Universe|DC Extended|Arrowverse|Warner Bros. Animation"}


def verified(u, qids):
    """Díla, která přes předlohu, sérii, franšízu nebo studio vedou k Marvelu / DC (vyřadí např. „Cars“ s cameem Batmana)."""
    ok = set()
    for part in B.chunks(sorted(qids), 40):
        for r in B.sparql(f"""SELECT DISTINCT ?w WHERE {{
            VALUES ?w {{ {" ".join("wd:" + q for q in part)} }}
            ?w ({VERIFY})/({VERIFY})? ?z . ?z rdfs:label ?zl FILTER(lang(?zl)="en" && REGEX(?zl, "{VERIFY_RE[u]}")) }}"""):
            ok.add(B.qid(r["w"]["value"]))
    return ok


def run(u):
    files = sorted((ROOT / "data" / u).glob("*.json"))
    shards = {f: json.loads(f.read_text()) for f in files}
    where = {c["id"]: (f, k) for f, d in shards.items() for k, c in d.items() if isinstance(c, dict) and "id" in c}
    chars = {cid: shards[f][k] for cid, (f, k) in where.items()}
    media = fetch(sorted(where))
    known = {x.get("wiki") or x["name"] for c in chars.values() for k in ("films", "tv") for x in c.get(k) or []}
    new_q = {it["_q"] for items in media.values() for it in items if (it.get("wiki") or it["name"]) not in known}
    good = verified(u, new_q)
    print(f"[{u}] nově nalezených děl: {len(new_q)}, ověřených: {len(good)}", flush=True)
    media = {k: [it for it in items if (it.get("wiki") or it["name"]) in known or it["_q"] in good] for k, items in media.items()}
    for items in media.values():
        for it in items:
            it.pop("_q", None)
    for key, items in by_cast(u, chars).items():
        media.setdefault(key, []).extend(items)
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
    for u in [a for a in sys.argv[1:] if a in ("marvel", "dc")] or ("marvel", "dc"):
        run(u)
