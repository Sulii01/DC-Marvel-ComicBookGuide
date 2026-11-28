#!/usr/bin/env python3
"""Stáhne seznam oficiálních ikon postav (čtvercové výřezy hlav) z www.dc.com/characters.

Výstup: data/official/dc.json  ({"/characters/batman": {"name": "Batman", "img": "https://static.dc.com/…"}})
Ukládají se jen jména a odkazy na obrázky – obrázky samotné se načítají přímo z dc.com.
marvel.com automatické stahování blokuje, proto Marvel zůstává u obrázků z Fandomu.
"""
import json, re, subprocess
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "official" / "dc.json"
PAT = re.compile(r'DC_Character\\",.*?\\"short\\":\\"(.*?)\\".*?\\"linkUrl\\":\\"(/characters/[^\\]+)\\",'
                 r'\\"featuredImage\\":(?:\{\\"imageUrl\\":\\"([^\\]+)|null)')


def page(n):
    return subprocess.run(["curl", "-sL", "-m", "40", "-A", "Mozilla/5.0", f"https://www.dc.com/characters?page={n}"],
                          capture_output=True, text=True).stdout


def main():
    out = json.loads(OUT.read_text()) if OUT.exists() else {}
    for n in range(0, 14):
        for _ in range(3):
            found = PAT.findall(page(n))
            if found:
                break
        for name, link, img in found:
            if img:
                out[link] = {"name": name, "img": img}
        print(n, len(out), flush=True)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(dict(sorted(out.items())), ensure_ascii=False, indent=0))


if __name__ == "__main__":
    main()
