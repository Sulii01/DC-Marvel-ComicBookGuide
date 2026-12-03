#!/usr/bin/env python3
"""Předem připravený překlad vzácných krátkých hodnot postav (povolání, původ, rysy, vzdělání…).

Hodnoty, které nepokrývá ruční slovník data/cs-values.json ani slovník z Wikidat (data/cs.json, cs-extra.json),
se jednou přeloží strojově a uloží do data/cs-auto.json – na webu se pak nic nepřekládá živě.
Vlastní jména (slova s velkým písmenem uprostřed textu) zůstávají v originále. Ruční slovník má vždy přednost.
"""
import json, re, sys, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B   # noqa: E402

ROOT = B.ROOT
FIELDS = {"occupationF": "occupation", "origin": "origin", "education": "education", "features": "features",
          "citizenship": "citizenship", "skin": "skin", "hairF": "hair", "eyesF": "eyes", "desc": "desc",
          "weight": "weight", "height": "height", "marital": "marital", "genderF": "gender", "identity": "identity"}
GT = "https://translate.googleapis.com/translate_a/single"


def atoms(v):
    v = re.sub(r"Category:[^;)]*|\[\d+\]", "", str(v))
    for p in re.split(r"\s*;\s*|\s*\bformerly:?\s*", v, flags=re.I):
        m = re.match(r"^(.*?)\s*\(([^)]*)\)?[\s.]*$", p)
        if m and m.group(2) and re.search(r"[a-z]{3}", m.group(2)):
            yield m.group(2).strip()   # doplněk v závorce („without Adamantium skeleton“)
        p = (m.group(1) if m else p).strip(" .")
        if p and re.search(r"[a-z]{3}", p, re.I):
            yield p


def protect(text):
    return text, []   # u krátkých hodnot by ochrana jmen škodila („American“, „Yellow“ by zůstaly anglicky)
    names = []
    def rep(m):
        names.append(m.group(2))
        return f"{m.group(1)}ZX{len(names) - 1}XZ"
    masked = re.sub(r"(\S\s+)([A-Z][\w'’.-]*[\w’'](?:\s+(?:of|the|de|von|van)?\s*[A-Z][\w'’.-]*[\w’'])*)", rep, text)
    return masked, names


def gt(texts):
    q = "\n".join(texts)
    for i in range(6):
        try:
            r = B.S.get(GT, params={"client": "gtx", "sl": "en", "tl": "cs", "dt": "t", "q": q}, timeout=60)
            if r.status_code in (400, 413, 414):
                return None
            if r.status_code == 200:
                out = "".join(x[0] for x in r.json()[0]).split("\n")
                time.sleep(0.4)
                return out if len(out) == len(texts) else None
        except Exception as e:  # noqa: BLE001
            print("  !", e, flush=True)
        time.sleep(10 * (i + 1))
    return None


def main():
    manual = json.loads((ROOT / "data" / "cs-values.json").read_text())
    known = {k.lower() for d in manual.values() if isinstance(d, dict) for k in d}
    for f in ("cs.json", "cs-extra.json"):
        known |= {k.lower() for k in json.loads((ROOT / "data" / f).read_text())}
    out_f = ROOT / "data" / "cs-auto.json"
    done = json.loads(out_f.read_text()) if out_f.exists() else {}
    todo = set()
    for u in ("marvel", "dc"):
        for f in sorted((ROOT / "data" / u).glob("*.json")):
            for c in json.loads(f.read_text()).values():
                for k in FIELDS:
                    v = c.get(k)
                    for x in (v if isinstance(v, list) else [v]):
                        if isinstance(x, str):
                            for a in ([x.strip()] if k == "desc" else atoms(x)):
                                key = a.lower()
                                if key not in known and key not in done and len(a) < 400:
                                    todo.add(a)
    # údaje týmů a míst (stav, státní zřízení, jazyk, obyvatelé)
    for u in ("marvel", "dc"):
        f = ROOT / "data" / "groups" / f"{u}.json"
        for g in (json.loads(f.read_text()) if f.exists() else []):
            for k, v in g.get("facts", []):
                if k in ("Status", "Identity", "Government", "Language", "Population"):
                    for a in atoms(v):
                        if a.lower() not in known and a.lower() not in done:
                            todo.add(a)
    todo = sorted(todo)
    print(f"k překladu: {len(todo)} hodnot", flush=True)
    batch, size = [], 0
    def flush():
        nonlocal batch, size
        if not batch:
            return
        prot = [protect(x) for x in batch]
        res = gt([p[0] for p in prot])
        if res is None:   # zalomení nesedí – po jednom
            res = [(gt([p[0]]) or [None])[0] for p in prot]
        for x, (m, names), r in zip(batch, prot, res):
            if r:
                r = re.sub(r"ZX\s?(\d+)\s?XZ", lambda g: names[int(g.group(1))] if int(g.group(1)) < len(names) else g.group(0), r.strip())
                done[x.lower()] = r[:1].lower() + r[1:] if not re.match(r"^[A-Z][a-z]+[A-Z]|^[A-Z]{2}", r) else r
        batch, size = [], 0
        out_f.write_text(json.dumps(done, ensure_ascii=False, separators=(",", ":")))
    for i, x in enumerate(todo):
        enc = len(urllib.parse.quote(x)) + 3
        if size + enc > 1800:
            flush()
            if i % 500 < 40:
                print(f"  {i}/{len(todo)}", flush=True)
        batch.append(x)
        size += enc
    flush()
    print(f"hotovo: {len(done)} hodnot v cs-auto.json", flush=True)


if __name__ == "__main__":
    main()
