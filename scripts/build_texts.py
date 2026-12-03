#!/usr/bin/env python3
"""Příběhy a další texty postav z Fandomu – předem stažené a přeložené do češtiny.

Výstup: data/text/<univerzum>/NN.json (stejné rozdělení do 64 souborů jako data postav):
  { id: { "src": stránka na Fandomu, "en": {sekce: bloky}, "cs": {sekce: bloky}, "cut": [zkrácené sekce] } }
  sekce: story (původ a příběh), persona (osobnost), abil (schopnosti a slabiny), gear (vybavení), trivia (zajímavosti)
  blok: ["p"|"h3"|"h4"|"li", text]
Na webu se texty jen zobrazí – nic se nenačítá z Fandomu ani nepřekládá živě.

Dlouhé příběhy se ukládají jen v rozsahu MAX[sekce] znaků (Wolverine má na Fandomu přes 400 000 znaků);
celý text je dostupný přes odkaz na Fandom. Překlad: Google Translate (bez placeného API) s ochranou vlastních jmen
a se slovníkem oprav scripts/glossary.json. Průběh se ukládá do .cache/texts/, skript lze přerušit a spustit znovu.

Použití: python3 scripts/build_texts.py [marvel|dc] [--limit N]
"""
import json, re, sys, time, urllib.parse
from pathlib import Path

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B                       # noqa: E402
from build_fandom import api, shard_of       # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data" / "text"
STATE = ROOT / ".cache" / "texts"
MAX = {"story": 7000, "persona": 2500, "abil": 3500, "gear": 2000, "trivia": 2000}
SECTIONS = [("story", re.compile(r"^(history|biography|origin)", re.I)), ("persona", re.compile(r"^personality", re.I)),
            ("abil", re.compile(r"^(attributes|powers|abilities|weakness)", re.I)),
            ("gear", re.compile(r"^(paraphernalia|equipment|weapons|transportation)", re.I)),
            ("trivia", re.compile(r"^(trivia|notes)$", re.I))]
SKIP = ".toc, .portable-infobox, aside, .navbox, .gallery, .wikia-gallery, .quote, .references, .reflist, .thumb, figure, .noprint, .hatnote, .dablink, table, style, script, sup"
GT = "https://translate.googleapis.com/translate_a/single"


def clean(t):
    t = re.sub(r"\[\d+\]|\[[a-z]\]|\[citation needed\]", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return re.sub(r"\s+([.,;:!?)’”])", r"\1", t).replace("( ", "(").replace("“ ", "“")


def tidy(bl):
    return [[b[0], clean(b[1])] for b in bl]


SKIP_CLS = {"toc", "portable-infobox", "navbox", "gallery", "wikia-gallery", "quote", "references", "reflist", "thumb",
            "noprint", "hatnote", "dablink"}


def blocks(nodes):
    """HTML uzly sekce -> bloky [typ, text] (nadpisy h3/h4, odstavce, položky seznamu)."""
    out = []
    for n in nodes:
        name = getattr(n, "name", None)
        if not name:
            continue
        cls = n.get("class") or []
        if name in ("h3", "h4") or "mw-heading3" in cls or "mw-heading4" in cls:
            h = n if name in ("h3", "h4") else n.find(["h3", "h4"])
            lvl = "h4" if (h is not None and h.name == "h4") or "mw-heading4" in cls else "h3"
            out.append([lvl, clean((h or n).get_text(" "))])
        elif name == "p":
            out.append(["p", clean(n.get_text(" "))])
        elif name in ("ul", "ol"):
            out += [["li", clean(li.get_text(" "))] for li in n.find_all("li", recursive=False)]
        elif name in ("div", "section") and not SKIP_CLS & set(cls):
            out += blocks(list(n.children))   # Marvel Database obaluje text do <div class="marvel_database_section">
    return [b for b in out if b[1]]


def sections(html):
    soup = BeautifulSoup(html, "html.parser")
    for x in soup.select(SKIP):
        x.decompose()
    root = soup.select_one(".mw-parser-output") or soup
    secs, cur = [], ["__intro", []]
    for n in root.children:
        if not getattr(n, "name", None):
            continue
        h2 = n if n.name == "h2" else n.find("h2", recursive=False)
        if h2 is not None and (n.name == "h2" or "mw-heading2" in (n.get("class") or [])):
            secs.append(cur)
            cur = [clean(h2.get_text(" ")), []]
        else:
            cur[1].append(n)
    secs.append(cur)
    out, cut = {}, []
    for key, rx in SECTIONS:
        bl = [b for title, nodes in secs if rx.search(title) for b in blocks(nodes)]
        if key == "story" and not any(b[0] == "p" for b in bl):
            bl = blocks(next((nodes for title, nodes in secs if title == "__intro"), []))
        bl = [b for b in bl if not re.match(r"^For (fictional|the|other) .*(visit|see)", b[1], re.I)]
        if not any(b[0] in ("p", "li") for b in bl):
            continue
        keep, size = [], 0
        for b in bl:
            if size + len(b[1]) > MAX[key] and size > 0:
                cut.append(key)
                break
            keep.append(b)
            size += len(b[1])
        while keep and keep[-1][0] in ("h3", "h4"):
            keep.pop()
        out[key] = keep
    return out, cut


# ---------------- překlad ----------------

NOT_NAMES = set(("I January February March April May June July August September October November December Monday Tuesday Wednesday "
                 "Thursday Friday Saturday Sunday American British English French German Russian Chinese Japanese African European "
                 "Asian Soviet Christmas Mr Mrs Ms Dr However Although After Before When While During Later Eventually Meanwhile "
                 "Unfortunately Soon Then Shortly Following Despite Upon Unknown Using With Without As In On At By For From To The A An "
                 "This That These Those His Her Their It He She They We You Earth's Earth God Gods").split())


def protect(text):
    return text, []   # bez ochrany: Google pak jména správně skloňuje („Petera“, „strýce Bena“); hrdinská jména hlídá glossary.json
    names = []
    def rep(m):
        pre, name = m.group(1), m.group(2)
        if name in NOT_NAMES or name.split()[0] in NOT_NAMES:
            return m.group(0)
        names.append(name)
        return f"{pre}ZX{len(names) - 1}XZ"
    masked = re.sub(r"([^.!?:;\"“(\s]\s+)([A-Z][\w'’.-]*[\w’'](?:\s+(?:of|the|de|von|van)?\s*[A-Z][\w'’.-]*[\w’'])*)", rep, text)
    return masked, names


def unprotect(text, names):
    return re.sub(r"ZX\s?(\d+)\s?XZ[a-zá-ž]*", lambda m: names[int(m.group(1))] if int(m.group(1)) < len(names) else m.group(0), text, flags=re.I)


GLOSSARY = json.loads((Path(__file__).parent / "glossary.json").read_text()) if (Path(__file__).parent / "glossary.json").exists() else {}


def fix(cs):
    for a, b in GLOSSARY.get("replace", {}).items():
        cs = re.sub(a, b, cs)
    return cs


def gt(texts):
    q = "\n".join(texts)
    r = None
    for i in range(40):
        try:
            r = B.S.get(GT, params={"client": "gtx", "sl": "en", "tl": "cs", "dt": "t", "q": q}, timeout=60)
            if r.status_code == 200:
                out = "".join(x[0] for x in r.json()[0]).split("\n")
                time.sleep(1.5)
                return out if len(out) == len(texts) else None
            print(f"  ! překlad HTTP {r.status_code}", flush=True)
            if r.status_code in (400, 413, 414):   # příliš dlouhý text – neopakovat
                return None
        except Exception as e:  # noqa: BLE001
            print("  !", e, flush=True)
        # 429 = dočasná blokace za příliš mnoho požadavků – čekat déle (až 15 min)
        time.sleep(min(60 * (i + 1), 900) if r is not None and getattr(r, "status_code", 0) == 429 else min(20 * (i + 1), 120))
    raise RuntimeError("překladač nedostupný")


def translate(texts):
    """Seznam textů -> čeština (dávky do ~1800 znaků v URL, každý text na vlastním řádku)."""
    out = [None] * len(texts)
    prot = [protect(t) for t in texts]
    idx, size = [], 0
    def flush():
        nonlocal idx, size
        if not idx:
            return
        res = gt([prot[i][0] for i in idx])
        if res is None:
            res = [(gt([prot[i][0]]) or [None])[0] for i in idx]
        for i, r in zip(idx, res):
            out[i] = fix(unprotect(r.strip(), prot[i][1])) if r else None
        idx, size = [], 0
    for i, (m, _) in enumerate(prot):
        enc = len(urllib.parse.quote(m)) + 3
        if enc > 1800:   # dlouhý odstavec – po větách
            flush()
            parts, cur = [], ""
            for s in re.split(r"(?<=[.!?])\s+", m):
                if cur and len(urllib.parse.quote(cur + " " + s)) > 1700:
                    parts.append(cur)
                    cur = s
                else:
                    cur = f"{cur} {s}".strip()
            if cur:
                parts.append(cur)
            # i jednotlivá věta může být moc dlouhá – rozdělit podle čárek, nakonec natvrdo
            fine = []
            for p in parts:
                while len(urllib.parse.quote(p)) > 1700:
                    cut = p.rfind(", ", 0, 600) if p.rfind(", ", 0, 600) > 100 else 600
                    fine.append(p[:cut + 1])
                    p = p[cut + 1:].strip()
                fine.append(p)
            tr = [(gt([p]) or [p])[0] for p in fine]
            out[i] = fix(unprotect(" ".join(x for x in tr if x), prot[i][1]))
            continue
        if size + enc > 1800:
            flush()
        idx.append(i)
        size += enc
    flush()
    return out


def load_done(u):
    done = {}
    for state_f in sorted(STATE.glob(f"{u}.jsonl")) + sorted(STATE.glob(f"{u}.p*.jsonl")):
        for line in state_f.read_text().splitlines():
            try:
                d = json.loads(line)
                done[d["id"]] = d
            except ValueError:
                pass
    return done


def run(u, limit=None, part=None):
    """part = (k, n): zpracuje jen každou n-tou postavu (souběžné procesy), průběh do .cache/texts/<u>.p<k>.jsonl."""
    STATE.mkdir(parents=True, exist_ok=True)
    state_f = STATE / (f"{u}.p{part[0]}.jsonl" if part else f"{u}.jsonl")
    done = load_done(u)
    chars = []
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        for c in json.loads(f.read_text()).values():
            if c.get("fandom"):
                chars.append(c)
    chars.sort(key=lambda c: -(c.get("apps") or 0))
    todo = [c for c in chars if c["id"] not in done or done[c["id"]].get("src") != c["fandom"]]
    if part:
        todo = [c for i, c in enumerate(todo) if i % part[1] == part[0]]
    if limit:
        todo = todo[:limit]
    print(f"[{u}] postav: {len(chars)}, hotovo: {len(done)}, zbývá: {len(todo)}", flush=True)
    with state_f.open("a") as log:
        for n, c in enumerate(todo, 1):
            try:
                d = api(u, {"action": "parse", "page": c["fandom"], "prop": "text", "disableeditsection": "1"}, cache=False)
                html = d.get("parse", {}).get("text", "")
            except Exception as e:  # noqa: BLE001
                print(f"  ! {c['name']}: {e}", flush=True)
                continue
            en, cut = sections(html)
            cs = {}
            flat = [(k, i, b) for k, bl in en.items() for i, b in enumerate(bl)]
            tr = translate([b[1] for _, _, b in flat]) if flat else []
            for (k, i, b), t in zip(flat, tr):
                cs.setdefault(k, []).append([b[0], t or b[1]])
            rec = {"id": c["id"], "src": c["fandom"], "en": en, "cs": cs}
            if cut:
                rec["cut"] = sorted(set(cut))
            log.write(json.dumps(rec, ensure_ascii=False) + "\n")
            log.flush()
            done[c["id"]] = rec
            if n % 25 == 0:
                print(f"  {n}/{len(todo)} {c['name']}", flush=True)
                write(u, load_done(u))
    write(u, load_done(u))
    print(f"[{u}] zapsáno: {len(done)} postav", flush=True)


def write(u, done):
    shards = {}
    for cid, rec in done.items():
        r = {k: v for k, v in rec.items() if k != "id"}
        for lng in ("en", "cs"):
            r[lng] = {k: tidy(v) for k, v in r.get(lng, {}).items()}
        shards.setdefault(shard_of(cid), {})[cid] = r
    (OUT / u).mkdir(parents=True, exist_ok=True)
    for s, d in shards.items():
        (OUT / u / f"{s:02d}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))


# ---------------- události, týmy a místa, tvůrci, filmy ----------------

OTHER = {
    "events": (re.compile(r"synopsis|summary|plot|story|history|event", re.I), 8000),
    "groups": (re.compile(r"overview|history|description|culture|geography|points of interest", re.I), 6000),
    "creators": (re.compile(r"history|biography|career|life", re.I), 4000),
}


def page_blocks(u, page, kind):
    rx, cap = OTHER[kind]
    d = api(u, {"action": "parse", "page": page, "prop": "text", "disableeditsection": "1", "redirects": "1"}, cache=False)
    soup = BeautifulSoup(d.get("parse", {}).get("text", ""), "html.parser")
    for x in soup.select(SKIP):
        x.decompose()
    root = soup.select_one(".mw-parser-output") or soup
    secs, cur = [], ["__intro", []]
    for n in root.children:
        if not getattr(n, "name", None):
            continue
        h2 = n if n.name == "h2" else n.find("h2", recursive=False)
        if h2 is not None and (n.name == "h2" or "mw-heading2" in (n.get("class") or [])):
            secs.append(cur)
            cur = [clean(h2.get_text(" ")), []]
        else:
            cur[1].append(n)
    secs.append(cur)
    intro = [b for b in blocks(next((nd for t, nd in secs if t == "__intro"), [])) if b[0] == "p" and len(b[1]) > 60]
    out = list(intro) if kind != "events" else []
    for title, nodes in secs:
        if title != "__intro" and rx.search(title) and not re.search(r"work history", title, re.I):
            bl = blocks(nodes)
            if any(b[0] == "p" for b in bl):
                out += [["h3", title]] + bl
    if kind == "events" and not any(b[0] == "p" for b in out):
        out = intro
    out = [b for b in out if not re.match(r"^For (fictional|the|other) .*(visit|see)", b[1], re.I)]
    keep, size, cut = [], 0, False
    for b in out:
        if size + len(b[1]) > cap and size > 0:
            cut = True
            break
        keep.append(b)
        size += len(b[1])
    while keep and keep[-1][0] in ("h3", "h4"):
        keep.pop()
    return keep, cut


def wiki_extracts(titles):
    out = {}
    for part in B.chunks(sorted(titles), 20):
        d = B.get("https://en.wikipedia.org/w/api.php", {"action": "query", "format": "json", "formatversion": "2", "prop": "extracts",
                                                         "exintro": "1", "explaintext": "1", "redirects": "1", "titles": "|".join(part)})
        q = d.get("query", {})
        back = {}
        for x in q.get("normalized", []) + q.get("redirects", []):
            back[x["to"]] = back.get(x["from"], x["from"])
        for p in q.get("pages", []):
            paras = [s.strip() for s in (p.get("extract") or "").split("\n") if len(s.strip()) > 40]
            if paras:
                out[back.get(p["title"], p["title"])] = [["p", s] for s in paras]
    return out


def run_other(u):
    STATE.mkdir(parents=True, exist_ok=True)
    (OUT / u).mkdir(parents=True, exist_ok=True)
    jobs = {
        "events": [(e["id"], e["page"]) for e in json.loads((ROOT / "data" / "events" / f"{u}.json").read_text())],
        "groups": [(g["id"], g["page"]) for g in json.loads((ROOT / "data" / "groups" / f"{u}.json").read_text())],
        "creators": [],
    }
    seen = set()
    for role in ("writer", "penciler"):
        f = ROOT / "data" / "creators" / f"{role}-{u}.json"
        for x in (json.loads(f.read_text()) if f.exists() else []):
            key = x["cat"].rsplit("/", 1)[0]
            if x.get("page") and key not in seen:
                seen.add(key)
                jobs["creators"].append((key, x["page"]))
    for kind, items in jobs.items():
        state_f = STATE / f"{u}-{kind}.jsonl"
        done = {}
        if state_f.exists():
            for line in state_f.read_text().splitlines():
                try:
                    d = json.loads(line)
                    done[d["id"]] = d
                except ValueError:
                    pass
        todo = [(i, p) for i, p in items if i not in done]
        print(f"[{u}/{kind}] {len(items)}, zbývá {len(todo)}", flush=True)
        with state_f.open("a") as log:
            for n, (i, page) in enumerate(todo, 1):
                try:
                    en, cut = page_blocks(u, page, kind)
                except Exception as e:  # noqa: BLE001
                    print(f"  ! {page}: {e}", flush=True)
                    continue
                cs = [[b[0], t or b[1]] for b, t in zip(en, translate([b[1] for b in en]) if en else [])]
                rec = {"id": i, "src": page, "en": en, "cs": cs}
                if cut:
                    rec["cut"] = True
                log.write(json.dumps(rec, ensure_ascii=False) + "\n")
                log.flush()
                done[i] = rec
                if n % 50 == 0:
                    print(f"  {n}/{len(todo)}", flush=True)
        (OUT / u / f"{kind}.json").write_text(json.dumps({k: {x: (tidy(y) if x in ("en", "cs") else y) for x, y in v.items() if x != "id"} for k, v in done.items()},
                                                          ensure_ascii=False, separators=(",", ":")))
    # filmy a seriály: úvod článku na Wikipedii
    media = json.loads((ROOT / "data" / "media" / f"{u}.json").read_text())
    state_f = STATE / f"{u}-media.json"
    done = json.loads(state_f.read_text()) if state_f.exists() else {}
    ext = wiki_extracts([m["w"] for m in media if m["w"] not in done])
    todo = [w for w in ext if w not in done]
    print(f"[{u}/media] {len(media)}, zbývá {len(todo)}", flush=True)
    for n, w in enumerate(todo, 1):
        en = ext[w]
        done[w] = {"en": en, "cs": [[b[0], t or b[1]] for b, t in zip(en, translate([b[1] for b in en]))]}
        if n % 50 == 0:
            state_f.write_text(json.dumps(done, ensure_ascii=False))
            print(f"  {n}/{len(todo)}", flush=True)
    state_f.write_text(json.dumps(done, ensure_ascii=False))
    (OUT / u / "media.json").write_text(json.dumps(done, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    for u in [a for a in args if a in ("marvel", "dc")] or ["marvel", "dc"]:
        part = tuple(map(int, sys.argv[sys.argv.index("--part") + 1].split("/"))) if "--part" in sys.argv else None
        if "--write" in sys.argv:
            write(u, load_done(u))
        elif "--other" in sys.argv:
            run_other(u)
        else:
            run(u, limit, part)
