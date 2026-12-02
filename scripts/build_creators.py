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


if __name__ == "__main__":
    for role in sys.argv[1:] or ["writer"]:
        for u in ("marvel", "dc"):
            build(role, u)
