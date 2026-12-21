#!/usr/bin/env python3
"""Komiksové předlohy filmů a seriálů.

Do data/media/<univerzum>.json doplní ke každému dílu pole „b“:
  {"o": [[název, článek], …],        – infobox Wikipedie „Based on“ (postava / komiksová série)
   "by": [jméno, …],                  – autoři předlohy (z téhož infoboxu)
   "s": [[název, článek, rok], …]}    – konkrétní komiksy, z nichž dílo vychází
Konkrétní komiksy se hledají ve větách článku typu „based on / inspired by / adapts … storyline“
a berou se jen odkazy na články, které Wikipedie řadí mezi komiksy (příběhy, série, grafické romány).
Spouštět po build_media.py. Průběh se ukládá do .cache/sources/.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B   # noqa: E402

ROOT = B.ROOT
CACHE = ROOT / ".cache" / "sources"
API = "https://en.wikipedia.org/w/api.php"

KEY = re.compile(r"\b(based (?:up)?on|inspired|inspiration|adapt\w*|draws? (?:from|on|upon)|drew (?:from|on|upon)|loosely|"
                 r"storyline|story ?arc|comic book series|miniseries|graphic novel|elements (?:of|from)|influenced|"
                 r"influences|borrows?|took cues|takes cues|source material)\b", re.I)
COMIC_CAT = re.compile(r"(storylines|graphic novels|limited series|comics titles|one-shots|crossover (?:comics|events)|comics debuts|"
                       r"comics by |comic book series|comics adapted)", re.I)
NOT_COMIC = re.compile(r"(characters introduced|^\d{4} films$|film series|television series|video games|births|deaths|"
                       r"living people|actors|people$|comics writers|comics artists|companies|imprints|terminology|"
                       r"superheroes$|supervillains$|comics formats|comics terminology|^comics$)", re.I)


def wikitext(titles):
    """{původní název: (cílový název, wikitext)}"""
    out = {}
    for part in B.chunks(sorted(titles), 40):
        d = B.get(API, {"action": "query", "format": "json", "formatversion": "2", "titles": "|".join(part),
                        "prop": "revisions", "rvprop": "content", "rvslots": "main", "redirects": "1"})
        q = d.get("query", {})
        back = {}
        for x in q.get("normalized", []) + q.get("redirects", []):
            back[x["to"]] = back.get(x["from"], x["from"])
        for p in q.get("pages", []):
            rev = (p.get("revisions") or [{}])[0]
            text = rev.get("slots", {}).get("main", {}).get("content")
            if text:
                out[back.get(p["title"], p["title"])] = (p["title"], text)
    return out


def categories(titles):
    """{název: (cílový název, [kategorie])} – kategorie bez skrytých."""
    out = {}
    for part in B.chunks(sorted(titles), 40):
        params = {"action": "query", "format": "json", "formatversion": "2", "titles": "|".join(part),
                  "prop": "categories", "clshow": "!hidden", "cllimit": "max", "redirects": "1"}
        while True:
            d = B.get(API, params)
            q = d.get("query", {})
            back = {}
            for x in q.get("normalized", []) + q.get("redirects", []):
                back[x["to"]] = back.get(x["from"], x["from"])
            for p in q.get("pages", []):
                src = back.get(p["title"], p["title"])
                cur = out.setdefault(src, (p["title"], []))
                cur[1].extend(c["title"].split(":", 1)[1] for c in p.get("categories", []))
            if "continue" not in d:
                break
            params = {**params, **d["continue"]}
    return out


def strip_refs(t):
    t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    t = re.sub(r"<ref[^>/]*/>", "", t)
    return re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S)


def balanced(t, start):
    """Konec šablony {{…}} začínající na indexu start."""
    depth, i = 0, start
    while i < len(t) - 1:
        if t.startswith("{{", i):
            depth += 1
            i += 2
        elif t.startswith("}}", i):
            depth -= 1
            i += 2
            if depth == 0:
                return i
        else:
            i += 1
    return len(t)


def infobox_param(t, name):
    m = re.search(r"\{\{\s*Infobox", t, re.I)
    if not m:
        return None
    box = t[m.start():balanced(t, m.start())]
    # parametr až k dalšímu „|param =“ na nejvyšší úrovni
    depth, i, start = 0, 0, None
    pm = re.compile(r"\|\s*([a-z_ ]+?)\s*=", re.I)
    while i < len(box):
        if box.startswith("{{", i) or box.startswith("[[", i):
            depth += 1
            i += 2
            continue
        if box.startswith("}}", i) or box.startswith("]]", i):
            depth -= 1
            i += 2
            continue
        if depth == 1 and box[i] == "|":
            mm = pm.match(box, i)
            if start is not None:
                return box[start:i]
            if mm and mm.group(1).strip().lower().replace(" ", "_") == name:
                start = mm.end()
        i += 1
    return box[start:-2] if start is not None else None


LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]")


def plain(s):
    s = LINK.sub(lambda m: m.group(2) or m.group(1), s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"'{2,}", "", s)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip(" ,;:")


def split_top(s):
    parts, depth, cur = [], 0, ""
    i = 0
    while i < len(s):
        if s.startswith("{{", i) or s.startswith("[[", i):
            depth += 1
            cur += s[i:i + 2]
            i += 2
            continue
        if s.startswith("}}", i) or s.startswith("]]", i):
            depth -= 1
            cur += s[i:i + 2]
            i += 2
            continue
        if s[i] == "|" and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += s[i]
        i += 1
    parts.append(cur)
    return parts


def people(s):
    names = [plain(m.group(2) or m.group(1)) for m in LINK.finditer(s)]
    if not names:
        names = [plain(x) for x in re.split(r"<br\s*/?>|\n\*|,| and ", s)]
    return [n for n in names if n and not re.search(r"(?i)comics|uncredited|^by$|^\(", n)]


def based_on(t):
    v = infobox_param(strip_refs(t), "based_on")
    if not v or not v.strip():
        return [], []
    v = v.strip()
    m = re.match(r"\{\{\s*based on\s*\|", v, re.I)
    if m:
        inner = v[m.end():balanced(v, 0) - 2]
        args = [a for a in split_top(inner) if not re.match(r"\s*\w+\s*=", a)]
        work, rest = (args[0] if args else ""), "|".join(args[1:])
        by = people(rest)
    else:   # volný text: „Characters from DC Comics“, „''X'' by [[Y]]“
        work, _, rest = v.partition(" by ")
        by = people(rest) if rest else []
    works = [[plain(m.group(2) or m.group(1)), m.group(1).strip()] for m in LINK.finditer(work)]
    if not works and plain(work):
        works = [[plain(work), None]]
    works = [w for w in works if not re.search(r"(?i)^talk:", w[0])]
    return works, list(dict.fromkeys(by))


def candidates(t, self_title):
    body = strip_refs(t)
    body = re.sub(r"^\s*\{\{\s*Infobox.*?^\}\}", "", body, flags=re.S | re.M)
    out = []
    for sent in re.split(r"(?<=[.!?])\s+(?=[A-Z\[\"'])|\n", body):
        if not KEY.search(sent):
            continue
        for m in LINK.finditer(sent):
            tgt = m.group(1).strip()
            if tgt.lower() == self_title.lower() or ":" in tgt and not re.search(r"(?i)^[^:]+: ", tgt):
                continue
            out.append([plain(m.group(2) or tgt), tgt])
    return out


def year_of(cats):
    ys = [int(m.group(1)) for c in cats for m in [re.match(r"(\d{4}) (?:comics debuts|in comics)$", c)] if m]
    return min(ys) if ys else None


def run(u):
    path = ROOT / "data" / "media" / f"{u}.json"
    media = json.loads(path.read_text())
    CACHE.mkdir(parents=True, exist_ok=True)
    cf = CACHE / f"{u}-text.json"
    texts = json.loads(cf.read_text()) if cf.exists() else {}
    todo = [m["w"] for m in media if m["w"] not in texts]
    print(f"[{u}] děl: {len(media)}, ke stažení: {len(todo)}", flush=True)
    for part in B.chunks(todo, 200):
        for k, (title, text) in wikitext(part).items():
            texts[k] = [title, text]
        for k in part:
            texts.setdefault(k, None)
        cf.write_text(json.dumps(texts, ensure_ascii=False))
        print(f"  texty {len(texts)}/{len(media)}", flush=True)

    found = {}
    for m in media:
        x = texts.get(m["w"])
        if not x:
            continue
        works, by = based_on(x[1])
        found[m["w"]] = (works, by, candidates(x[1], x[0]))
    cand = {c[1] for v in found.values() for c in v[2]} | {w[1] for v in found.values() for w in v[0] if w[1]}
    catf = CACHE / f"{u}-cats.json"
    cats = json.loads(catf.read_text()) if catf.exists() else {}
    need = sorted(c for c in cand if c not in cats)
    print(f"[{u}] odkazů k ověření: {len(cand)}, ke stažení: {len(need)}", flush=True)
    for part in B.chunks(need, 400):
        for k, v in categories(part).items():
            cats[k] = v
        for k in part:
            cats.setdefault(k, None)
        catf.write_text(json.dumps(cats, ensure_ascii=False))
    media_titles = {m["w"].lower() for m in media}

    def comic(tgt):
        c = cats.get(tgt)
        if not c:
            return False
        return any(COMIC_CAT.search(x) for x in c[1]) and not any(NOT_COMIC.search(x) for x in c[1]) \
            and c[0].lower() not in media_titles and not c[0].startswith("List of")

    n = 0
    for m in media:
        m.pop("b", None)
        if m["w"] not in found:
            continue
        works, by, cand_ = found[m["w"]]
        b = {}
        generic = [w for w in works if re.match(r"(?i)characters?\b|(dc|marvel)( comics)?$", w[0]) or (w[1] or "").startswith("List")]
        works = [w for w in works if w not in generic]
        if generic:
            b["chars"] = True          # „podle postav z komiksů Marvel / DC“ bez konkrétní postavy
        if works:
            b["o"] = [[w[0], cats.get(w[1], [w[1]])[0] if w[1] and cats.get(w[1]) else w[1]] for w in works]
        if by:
            b["by"] = by
        st, seen = [], {(cats.get(w[1]) or [w[1]])[0] for w in works if w[1]}
        for label, tgt in cand_:
            if not comic(tgt):
                continue
            real = cats[tgt][0]
            if real in seen:
                continue
            seen.add(real)
            name = re.sub(r"\s*\((?:\d{4} )?(comics?|storyline|story arc|comic book|graphic novel|Marvel Comics|DC Comics)[^)]*\)$", "", real)
            st.append([name, real, year_of(cats[tgt][1])])
        if st:
            b["s"] = st[:8]
        if b:
            m["b"] = b
            n += 1
    path.write_text(json.dumps(media, ensure_ascii=False, separators=(",", ":")))
    print(f"[{u}] s předlohou: {n}/{len(media)}, s konkrétními komiksy: {sum(1 for m in media if m.get('b', {}).get('s'))}", flush=True)


if __name__ == "__main__":
    for u in sys.argv[1:] or ("marvel", "dc"):
        run(u)
