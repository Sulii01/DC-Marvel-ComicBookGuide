#!/usr/bin/env python3
"""Vše, co stránka postavy dříve načítala živě z Fandomu, předem do webu.

Výstup:
  data/fandom/<u>/NN.json  { id: { img, fields, apps: [[číslo, datum]], more, gallery: [[src, název]], variants: [[stránka, realita, obrázek]] } }
  data/covers/<u>/NN.json  { číslo komiksu: obálka }   (rozděleno podle názvu čísla, stejná hašovací funkce)
Obrázky zůstávají na serveru Fandomu (static.wikia.nocookie.net) – web ukládá jen jejich adresy.
Průběh se ukládá do .cache/static/, skript lze přerušit a spustit znovu; souběžně: --part 0/2 …

Použití: python3 scripts/build_static.py [marvel|dc] [--part k/n] [--write]
"""
import json, re, sys
from pathlib import Path

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B                    # noqa: E402
from build_fandom import api, shard_of    # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data"
STATE = ROOT / ".cache" / "static"
FIELDS = ["RealName", "CurrentAlias", "Aliases", "Affiliation", "Relatives", "Universe", "BaseOfOperations", "Gender", "Height",
          "Weight", "Eyes", "Hair", "Citizenship", "MaritalStatus", "Occupation", "Education", "Origin", "PlaceOfBirth", "Creators", "First"]
MAX_APPS = 6000


def sized(src, w):
    src = re.sub(r"/revision/latest/scale-to-width-down/\d+", "/revision/latest", src or "")
    return src.replace("/revision/latest", f"/revision/latest/scale-to-width-down/{w}") if "/revision/latest" in src else src


def infobox(u, page):
    d = api(u, {"action": "parse", "page": page, "prop": "text", "section": "0", "disableeditsection": "1", "redirects": "1"}, cache=False)
    soup = BeautifulSoup(d.get("parse", {}).get("text", ""), "html.parser")
    box = soup.select_one("aside.portable-infobox")
    fields = {}
    for f in FIELDS:
        n = box.select_one(f'[data-source="{f}"] .pi-data-value') if box else None
        if not n:
            continue
        for x in n.select("sup, .reference, style, script"):
            x.decompose()
        for br in n.find_all("br"):
            br.replace_with("; ")
        v = re.sub(r"\[\d+\]", "", n.get_text(" "))
        v = re.sub(r"\s+", " ", v)
        v = re.sub(r"(;\s*)+", "; ", v).strip(" ;")
        v = re.sub(r"\s+([.,;:)])", r"\1", v).replace("( ", "(")
        if v:
            fields[f] = v
    img = None
    im = box.select_one(".pi-image img, figure img, img") if box else None
    if im:
        a = im.find_parent("a")
        raw = (a.get("href") if a else None) or im.get("data-src") or im.get("src")
        if raw and raw.startswith("http"):
            img = re.sub(r"/scale-to-width-down/\d+", "", raw)
    return img, fields


def appearances(u, page):
    out, cont = [], {}
    while True:
        d = api(u, {"action": "query", "list": "categorymembers", "cmtitle": f"Category:{page}/Appearances", "cmlimit": "500",
                    "cmprop": "title|sortkeyprefix", "cmtype": "page", **cont}, cache=False)
        for m in d.get("query", {}).get("categorymembers", []):
            k = m.get("sortkeyprefix") or ""
            g = re.search(r"(\d{4})-(\d{2})-(\d{2})", k) or re.search(r"\b(\d{4})(\d{2})(\d{2})\b", k) or re.search(r"(\d{4})-(\d{2})()", k)
            out.append([m["title"], f"{g.group(1)}-{g.group(2)}-{g.group(3) or '01'}" if g else None])
        if "continue" not in d or len(out) >= MAX_APPS:
            return out, "continue" in d
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}


def gallery(u, page, names, max_n=14):
    own = []
    for n in list(dict.fromkeys(re.sub(r"\s*\(.*\)$", "", x).strip() for x in names if x))[:2]:
        if len(n) < 3:
            continue
        d = api(u, {"action": "query", "list": "allimages", "aiprefix": f"{n} Vol", "ailimit": "500", "aiprop": "url|size"}, cache=False)
        hits = [x for x in d.get("query", {}).get("allimages", []) if re.search("Textless", x["name"], re.I)
                and not re.search(r"B&W|sketch|blank|virgin", x["name"], re.I) and x.get("width", 0) >= 400 and x.get("height", 0) >= x.get("width", 0)]
        hits.sort(key=lambda x: [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", x["name"])])
        step = max(1, len(hits) / 10)
        k = 0.0
        while k < len(hits) and len(own) < 10:
            x = hits[int(k)]
            own.append([sized(x["url"], 800) if x["width"] > 900 else x["url"], re.sub(r"\.\w+$", "", x["name"].replace("_", " "))])
            k += step
    if len(own) >= max_n:
        return own[:max_n]

    def files(p):
        res, cont = [], {}
        for _ in range(3):
            d = api(u, {"action": "query", "generator": "images", "titles": p, "gimlimit": "500", "prop": "imageinfo",
                        "iiprop": "url|size", "iiurlwidth": "800", **cont}, cache=False)
            res += [x for x in d.get("query", {}).get("pages", []) if x.get("imageinfo")]
            if not d.get("continue", {}).get("gimcontinue"):
                break
            cont = {"gimcontinue": d["continue"]["gimcontinue"]}
        return res
    lst = files(f"{page}/Gallery")
    if len(lst) < 3:
        lst += files(page)
    base = page.lower()
    keys = [k for k in dict.fromkeys(re.sub(r"\s*\(.*\)$", "", x.lower()) for x in names if x) if len(k) > 2]
    fname = lambda p: re.sub(r"^file:", "", p["title"].lower())

    def score(p):
        n = fname(p)
        if not re.search(r"textless|\bcover\b", n):
            return 9
        if any(n.startswith(k + " vol") or n.startswith(k + ":") for k in keys):
            return 1 if "variant" in n else 0
        if n.startswith(base):
            return 2
        return 4 if "variant" in n else 3

    def good(p):
        i = p["imageinfo"][0]
        return i.get("height", 0) >= 400 and i.get("height", 0) >= i.get("width", 0) * 0.9 and re.search(r"\.(jpe?g|png|webp)$", p["title"], re.I)
    seen = {x[0] for x in own}
    cand = sorted((p for p in lst if good(p) and score(p) < 9),
                  key=lambda p: (score(p), [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", fname(p))]))
    for p in cand:
        src = p["imageinfo"][0].get("thumburl") or p["imageinfo"][0]["url"]
        if src not in seen:
            seen.add(src)
            own.append([src, re.sub(r"^File:|\.\w+$", "", p["title"])])
    return own[:max_n]


def variants(u, page, max_n=24):
    base = re.sub(r"\s*\([^()]*\)$", "", page)
    d = api(u, {"action": "query", "generator": "allpages", "gapprefix": f"{base} (", "gaplimit": "200", "gapfilterredir": "nonredirects",
                "prop": "pageimages", "piprop": "thumbnail", "pithumbsize": "300"}, cache=False)
    out = []
    for p in d.get("query", {}).get("pages", []):
        t = p["title"]
        if t == page or "/" in t or not t.endswith(")") or not p.get("thumbnail"):
            continue
        m = re.search(r"\(([^()]*)\)$", t)
        out.append([t, m.group(1) if m else "", p["thumbnail"]["source"]])
    return sorted(out)[:max_n]


def covers(u, titles):
    out = {}
    for part in B.chunks(titles, 50):
        d = api(u, {"action": "query", "titles": "|".join(part), "prop": "pageimages", "piprop": "thumbnail", "pithumbsize": "400"}, cache=False)
        for p in d.get("query", {}).get("pages", []):
            if p.get("thumbnail"):
                out[p["title"]] = sized(p["thumbnail"]["source"], 400)
    return out


def load(path):
    out = {}
    for f in sorted(STATE.glob(path)):
        for line in f.read_text().splitlines():
            try:
                d = json.loads(line)
                out[d.pop("id")] = d
            except ValueError:
                pass
    return out


def run(u, part=None):
    STATE.mkdir(parents=True, exist_ok=True)
    tag = f".p{part[0]}" if part else ""
    done = load(f"{u}.char*.jsonl")
    chars = [c for f in sorted((ROOT / "data" / u).glob("*.json")) for c in json.loads(f.read_text()).values() if c.get("fandom")]
    chars.sort(key=lambda c: -(c.get("apps") or 0))
    todo = [c for c in chars if c["id"] not in done]
    if part:
        todo = [c for i, c in enumerate(todo) if i % part[1] == part[0]]
    print(f"[{u}] postav: {len(chars)}, hotovo: {len(done)}, zbývá: {len(todo)}", flush=True)
    with (STATE / f"{u}.char{tag}.jsonl").open("a") as log:
        for n, c in enumerate(todo, 1):
            try:
                img, fields = infobox(u, c["fandom"])
                apps, more = appearances(u, c["fandom"])
                gal = gallery(u, c["fandom"], [c.get("baseName") or c["name"], c.get("alias"), *(c.get("aliases") or [])[:3]])
                var = variants(u, c["fandom"])
            except Exception as e:  # noqa: BLE001
                print(f"  ! {c['name']}: {e}", flush=True)
                continue
            rec = {"id": c["id"], "img": img, "fields": fields, "apps": apps, "gallery": gal, "variants": var}
            if more:
                rec["more"] = True
            log.write(json.dumps(rec, ensure_ascii=False) + "\n")
            log.flush()
            if n % 50 == 0:
                print(f"  {n}/{len(todo)} {c['name']}", flush=True)
    # obálky čísel komiksů (každé číslo jen jednou)
    done = load(f"{u}.char*.jsonl")
    have = load(f"{u}.cover*.jsonl")
    titles = sorted({a[0] for r in done.values() for a in r.get("apps", [])} - set(have))
    if part:
        titles = [t for i, t in enumerate(titles) if i % part[1] == part[0]]
    print(f"[{u}] obálky: hotovo {len(have)}, zbývá {len(titles)}", flush=True)
    with (STATE / f"{u}.cover{tag}.jsonl").open("a") as log:
        for i, chunk in enumerate(B.chunks(titles, 500)):
            got = covers(u, chunk)
            for t in chunk:
                log.write(json.dumps({"id": t, "src": got.get(t)}, ensure_ascii=False) + "\n")
            log.flush()
            if i % 20 == 0:
                print(f"  obálky {i * 500}/{len(titles)}", flush=True)


def write(u):
    done = load(f"{u}.char*.jsonl")
    shards = {}
    for cid, r in done.items():
        shards.setdefault(shard_of(cid), {})[cid] = r
    (OUT / "fandom" / u).mkdir(parents=True, exist_ok=True)
    for s, d in shards.items():
        (OUT / "fandom" / u / f"{s:02d}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    cov = load(f"{u}.cover*.jsonl")
    cs = {}
    for t, r in cov.items():
        if r.get("src"):
            cs.setdefault(shard_of(t), {})[t] = r["src"].replace("https://static.wikia.nocookie.net/", "")
    (OUT / "covers" / u).mkdir(parents=True, exist_ok=True)
    for s, d in cs.items():
        (OUT / "covers" / u / f"{s:02d}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] zapsáno: {len(done)} postav, {sum(len(d) for d in cs.values())} obálek", flush=True)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    part = tuple(map(int, sys.argv[sys.argv.index("--part") + 1].split("/"))) if "--part" in sys.argv else None
    for u in [a for a in args if a in ("marvel", "dc")] or ["marvel", "dc"]:
        if "--write" in sys.argv:
            write(u)
        else:
            run(u, part)
            write(u)
