#!/usr/bin/env python3
"""Týmy a místa Marvelu a DC z Fandom wiki.

Vstup:  scripts/groups.json – ručně vybrané týmy a místa („Zobrazovaný název=Přesný název stránky“,
        jinak se stránka dohledá: Marvel „<název> (Earth-616)“, DC „<název>“ / „(Prime Earth)“ / „(New Earth)“).
Výstup: data/groups/<univerzum>.json

Členové týmu (současní, bývalí, vůdci) a obyvatelé místa se berou z infoboxu stránky a propojí se
s postavami na webu (podle stránky postavy na Fandomu). Popis a historie se načítají živě.
Spouštět až po build_fandom.py (potřebuje data postav).
"""
import html, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B                     # noqa: E402
from build_fandom import api               # noqa: E402
from build_events import wikitexts, images  # noqa: E402
from build_creators import canonical       # noqa: E402

ROOT = B.ROOT
OUT = ROOT / "data" / "groups"
SUF = {"marvel": [" (Earth-616)", ""], "dc": ["", " (Prime Earth)", " (New Earth)"]}
LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]")
MEMBER_FIELDS = {"leaders": ("Leaders", "TeamLeaders", "Ruler"), "members": ("CurrentMembers", "Residents"),
                 "former": ("FormerMembers",)}
FACTS = {"teams": ("Status", "Identity", "BaseOfOperations", "PlaceOfFormation", "Universe", "Reality"),
         "places": ("Universe", "Reality", "Galaxy", "Planet", "Country", "Capital", "Government", "Population",
                    "Language", "Demonym")}


def field(text, name):
    # hodnota končí až dalším polem infoboxu (CamelCase) – vnořené šablony mají malá písmena („| body =“)
    m = re.search(r"^\|\s*" + name + r"\s*=(.*?)(?=^\|\s*[A-Z]\w*\s*=|\Z)", text, re.M | re.S)
    return m.group(1).strip() if m else ""


def plain(v):
    """Wikitext -> čistý text (odkazy -> popisky, bez šablon, poznámek a HTML)."""
    v = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", v, flags=re.S)
    v = re.sub(r"\{\{[^{}]*\}\}", "", v)
    v = LINK.sub(lambda m: (m.group(2) or m.group(1)).strip(), v)
    v = re.sub(r"<br\s*/?>", "; ", v)
    v = re.sub(r"<[^>]+>|'''?|\[\w+://[^\s\]]+ ?([^\]]*)\]", lambda m: m.group(1) or "", v)
    v = re.sub(r"^\s*[*#:]+\s*", "", v, flags=re.M)
    v = re.sub(r"\s*\n\s*", "; ", html.unescape(v))
    return re.sub(r"(;\s*)+", "; ", v).strip(" ;,")


def resolve(u, names):
    """Najde stránky na Fandomu pro vybrané názvy (první kandidát, který existuje a není rozcestník)."""
    out = {}
    for disp in names:
        disp, _, exact = disp.partition("=")
        cands = [exact] if exact else [disp + s for s in SUF[u]]
        d = api(u, {"action": "query", "titles": "|".join(cands), "redirects": "1",
                    "prop": "pageprops", "ppprop": "disambiguation"})
        q = d.get("query", {})
        norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        pages = {p["title"]: p for p in q.get("pages", [])}
        for c in cands:
            t = redir.get(norm.get(c, c), norm.get(c, c))
            p = pages.get(t)
            if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}):
                out[disp] = t
                break
        else:
            print(f"  ! {u}: stránka pro „{disp}“ nenalezena", flush=True)
    return out


def characters(u):
    """Stránka postavy na Fandomu -> ID postavy na webu (+ počet výskytů pro řazení)."""
    by_page, apps, where = {}, {}, {}
    for f in sorted((ROOT / "data" / u).glob("*.json")):
        d = json.loads(f.read_text())
        for c in (d.values() if isinstance(d, dict) else d):
            if isinstance(c, dict) and c.get("fandom"):
                by_page[c["fandom"]] = c["id"]
                apps[c["id"]] = c.get("apps") or 0
                where[c["id"]] = " | ".join(str(c.get(k) or "") for k in ("base", "birthplace", "birthplaceF"))
    return by_page, apps, where


def app_counts(u, titles):
    out = {}
    for part in B.chunks(titles, 50):
        d = api(u, {"action": "query", "prop": "categoryinfo", "titles": "|".join(f"Category:{t}/Appearances" for t in part)})
        for p in d.get("query", {}).get("pages", []):
            out[p["title"][9:-12]] = p.get("categoryinfo", {}).get("pages", 0)
    return out


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", B.unidecode(s).lower() if hasattr(B, "unidecode") else s.lower()).strip("-")


def build(u, kinds):
    by_page, apps, where = characters(u)
    out = []
    for kind, names in kinds.items():
        pages = resolve(u, names)
        texts = wikitexts(u, list(pages.values()))
        # podstránky se seznamem bývalých členů („See a list of members“)
        sub = {}
        for disp, title in pages.items():
            for m in LINK.finditer(field(texts.get(title, ""), "FormerMembers")):
                if m.group(1).startswith(title + "/") or re.match(r"List of .*members", m.group(1)):
                    sub[title] = m.group(1)
        subtexts = wikitexts(u, list(set(sub.values()))) if sub else {}
        # odkazy na členy -> přesměrování na skutečné stránky postav
        links = set()
        for t in list(texts.values()) + list(subtexts.values()):
            links |= {m.group(1).strip() for m in LINK.finditer(t)}
        canon = canonical(u, sorted(l for l in links if l not in by_page))
        cid = lambda link: by_page.get(link) or by_page.get(canon.get(link, ""))
        cnt = app_counts(u, list(pages.values()))
        imgs = images(u, list(pages.values()), 600)
        for disp, title in pages.items():
            text = texts.get(title, "")
            item = {"id": slug(disp), "kind": kind, "name": disp, "page": title, "apps": cnt.get(title, 0)}
            if imgs.get(title):
                item["img"] = imgs[title]
            current = set()
            for key, fields in MEMBER_FIELDS.items():
                seen = set(current) if key == "former" else set()
                src = " ".join(field(text, f) for f in fields)
                if key == "former" and title in sub:
                    src += " " + subtexts.get(sub[title], "")
                ids = []
                for m in LINK.finditer(src):
                    i = cid(m.group(1).strip())
                    if i and i not in seen:
                        seen.add(i)
                        ids.append(i)
                if key != "leaders":
                    ids.sort(key=lambda i: -apps.get(i, 0))
                if key == "members":
                    current = set(ids)
                if ids:
                    item[key] = ids
            # místo: postavy, které tam mají základnu nebo se tam narodily
            if kind == "places":
                pat = re.compile(r"(?<![\w-])(" + "|".join(re.escape(n) for n in {disp, re.sub(r" \(.*\)$", "", title)}) + r")(?![\w-])")
                linked = set(item.get("members", [])) | set(item.get("leaders", []))
                extra = sorted((i for i, w in where.items() if i not in linked and pat.search(w)), key=lambda i: -apps.get(i, 0))
                if extra:
                    item["related"] = extra[:120]
            facts = []
            for f in FACTS[kind]:
                v = plain(field(text, f))
                if v and len(v) < 300 and not re.match(r"^(unknown|none|n/a)$", v, re.I):
                    facts.append([f, v])
            if facts:
                item["facts"] = facts
            first = plain(field(text, "First"))
            if first:
                item["first"] = first
            creators = [plain(x) for x in re.split(r"<br\s*/?>|[,;\n]|\band\b", field(text, "Creators"))]
            creators = [c for c in creators if c and len(c) < 60]
            if creators:
                item["creators"] = creators
            out.append(item)
        print(f"[{u}] {kind}: {len(pages)}", flush=True)
    return out


def main():
    src = json.loads((ROOT / "scripts" / "groups.json").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for u, kinds in src.items():
        data = build(u, kinds)
        (OUT / f"{u}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
