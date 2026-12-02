#!/usr/bin/env python3
"""Tvůrci komiksů (spisovatelé, později ilustrátoři) z Fandom wiki.

Výstup: data/creators/<role>-<univerzum>.json – seznam tvůrců s fotkou a počtem prací.
Na Fandomu má každý tvůrce kategorii „<jméno>/Writer“ (resp. „/Penciler“) se všemi čísly komiksů,
na kterých pracoval. Do seznamu se berou jen tvůrci s aspoň MIN_WORKS pracemi.
Životopis a samotný seznam komiksů se načítají živě z Fandomu na stránce tvůrce.

Použití: python3 scripts/build_creators.py [writer|penciler ...]
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B          # noqa: E402
from build_fandom import api    # noqa: E402

OUT = B.ROOT / "data" / "creators"
MIN_WORKS = 20
ROLES = {
    "writer": {"suffix": "/Writer", "marvel": "Category:Creators/Writers", "dc": "Category:Writers"},
    "penciler": {"suffix": "/Penciler", "marvel": "Category:Creators/Pencilers", "dc": "Category:Pencilers"},
}


def subcats(sub, cat):
    out, cont = [], {}
    while True:
        d = api(sub, {"action": "query", "list": "categorymembers", "cmtitle": cat, "cmlimit": "500",
                      "cmtype": "subcat", "cmprop": "title", **cont})
        out += [m["title"] for m in d.get("query", {}).get("categorymembers", [])]
        if "continue" not in d:
            return out
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}


def sizes(sub, cats):
    out = {}
    for part in B.chunks(cats, 50):
        d = api(sub, {"action": "query", "prop": "categoryinfo", "titles": "|".join(part)})
        for pg in d.get("query", {}).get("pages", []):
            out[pg["title"]] = pg.get("categoryinfo", {}).get("pages", 0)
    return out


def pages_info(sub, titles):
    """Existující stránky tvůrců (po přesměrování) a jejich fotky."""
    info = {}
    for part in B.chunks(titles, 50):
        d = api(sub, {"action": "query", "titles": "|".join(part), "prop": "pageimages",
                      "piprop": "thumbnail", "pithumbsize": "400", "redirects": "1"})
        q = d.get("query", {})
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        pages = {p["title"]: p for p in q.get("pages", [])}
        for t in part:
            t2 = norm.get(t, t)
            p = pages.get(redir.get(t2, t2))
            if p and not p.get("missing"):
                info[t] = {"page": p["title"], "img": (p.get("thumbnail") or {}).get("source")}
    return info


def build(role, u):
    cfg = ROLES[role]
    cats = [c for c in subcats(u, cfg[u]) if c.endswith(cfg["suffix"])]
    print(f"[{role}/{u}] kategorií: {len(cats)}", flush=True)
    size = sizes(u, cats)
    cats = [c for c in cats if size.get(c, 0) >= MIN_WORKS]
    names = [c[len("Category:"):-len(cfg["suffix"])] for c in cats]
    info = pages_info(u, names)
    out = []
    for c, n in zip(cats, names):
        i = info.get(n, {})
        item = {"name": n, "cat": c[len("Category:"):], "n": size[c]}
        if i.get("page"):
            item["page"] = i["page"]
        if i.get("img"):
            item["img"] = i["img"]
        out.append(item)
    out.sort(key=lambda x: -x["n"])
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{role}-{u}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"[{role}/{u}] zapsáno: {len(out)} tvůrců (s fotkou {sum(1 for x in out if x.get('img'))})", flush=True)


def canonical(sub, names):
    """Jméno -> název stránky na Fandomu (po přesměrování, např. „Mike Zeck“ -> „Michael Zeck“)."""
    out = {}
    names = [n for n in names if n and "|" not in n and len(n) < 120]
    for part in B.chunks(names, 50):
        d = api(sub, {"action": "query", "titles": "|".join(part), "redirects": "1"})
        q = d.get("query", {})
        norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        for n in part:
            t = norm.get(n, n)
            out[n] = redir.get(t, t)
    return out


def links(u):
    """data/creators/people-<u>.json – propojení tvůrců s postavami a událostmi:
    n = jméno (jak ho uvádí postava/událost) -> klíč tvůrce, r = klíč -> role [[role, počet]],
    c = klíč -> ID postav, které tvůrce vytvořil (od nejznámějších)."""
    who = {}      # stránka nebo jméno z kategorie -> klíč tvůrce
    roles = {}
    for role, cfg in ROLES.items():
        f = OUT / f"{role}-{u}.json"
        if not f.exists():
            continue
        for x in json.loads(f.read_text()):
            key = x["cat"][:-len(cfg["suffix"])]
            roles.setdefault(key, []).append([role, x["n"]])
            who[key] = key
            if x.get("page"):
                who[x["page"]] = key
    for r in roles.values():
        r.sort(key=lambda x: -x[1])

    chars = []
    for f in sorted((B.ROOT / "data" / u).glob("*.json")):
        d = json.loads(f.read_text())
        for c in (d.values() if isinstance(d, dict) else d):
            if isinstance(c, dict) and c.get("id"):
                names = [n for k in ("creatorsF", "creators") for n in (c.get(k) or []) if isinstance(n, str)]
                chars.append((c["id"], c.get("apps") or 0, names))
    events = json.loads((B.ROOT / "data" / "events" / f"{u}.json").read_text())
    names = {n for _, _, ns in chars for n in ns} | {n for e in events for k in ("writers", "pencilers") for n in e.get(k, [])}
    canon = canonical(u, sorted(names))
    nmap = {}
    for n in names:
        key = who.get(n) or who.get(canon.get(n, ""))
        if key:
            nmap[n] = key
    created = {}
    for cid, apps, ns in sorted(chars, key=lambda x: -x[1]):
        for key in dict.fromkeys(nmap[n] for n in ns if n in nmap):
            created.setdefault(key, []).append(cid)
    (OUT / f"people-{u}.json").write_text(json.dumps({"n": nmap, "r": roles, "c": created},
                                                     ensure_ascii=False, separators=(",", ":")))
    print(f"[people/{u}] propojeno jmen: {len(nmap)}, tvůrců s postavami: {len(created)}", flush=True)


if __name__ == "__main__":
    args = sys.argv[1:] or ["writer"]
    for role in [a for a in args if a in ROLES]:
        for u in ("marvel", "dc"):
            build(role, u)
    if "links" in args:
        for u in ("marvel", "dc"):
            links(u)
