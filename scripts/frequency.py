"""How much of everyday spoken Vietnamese the learner already has, and the most frequent words still to teach.

The frequency list is data/vi_frequency_2000.txt: the 2,000 most frequent syllables in Vietnamese film and TV subtitles
(OpenSubtitles 2018, from github.com/hermitdave/FrequencyWords, content CC BY-SA 4.0). Subtitles are close to everyday
speech but not specifically Northern, and the list counts syllables, so điện thoại appears as điện and thoại.

Also reports the learner's own lists: data/core_100.json (100 core words by kind) and data/top_300.json (300 most common words).

Usage: python3 scripts/frequency.py [--top 300] [--show 60]
"""

import argparse
import json
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"


def nfc(s):
    return unicodedata.normalize("NFC", s).lower().strip()


def load_frequency():
    rows = []
    for line in (ROOT / "data" / "vi_frequency_2000.txt").read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) == 2:
            rows.append((nfc(parts[0]), int(parts[1])))
    return rows


def learner_syllables():
    """Syllables of every word taught in an issue, met in a warm-up or combo, or on the known list."""
    taught, seen = set(), set()
    index = json.loads((WEB / "lessons" / "index.json").read_text(encoding="utf-8"))
    for entry in index["lessons"]:
        lesson = json.loads((WEB / "lessons" / entry["file"]).read_text(encoding="utf-8"))
        for w in lesson["words"] + lesson.get("warmup", []):
            taught.update(nfc(w["vi"]).split())
        for c in lesson.get("combos", []):
            seen.update(nfc(c["vi"]).replace("!", " ").replace("?", " ").replace(".", " ").replace(",", " ").split())
    known = json.loads((WEB / "lessons" / "known.json").read_text(encoding="utf-8"))["words"]
    for w in known:
        taught.update(nfc(w).split())
    return taught, seen - taught


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--top", type=int, default=300, help="how many of the most frequent syllables to compare against")
    ap.add_argument("--show", type=int, default=60, help="how many untaught syllables to list")
    args = ap.parse_args()
    freq = load_frequency()[: args.top]
    total = sum(n for _, n in freq)
    taught, seen = learner_syllables()
    have = [(w, n) for w, n in freq if w in taught]
    met = [(w, n) for w, n in freq if w in seen]
    print(f"Of the {len(freq)} most frequent syllables in spoken Vietnamese:")
    print(f"  taught or known: {len(have)} ({100 * sum(n for _, n in have) / total:.0f}% of their uses)")
    print(f"  met in combos only: {len(met)}")
    print(f"\nMost frequent still to teach (rank, syllable{', met in a combo' if met else ''}):")
    rest = [(i + 1, w) for i, (w, _) in enumerate(freq) if w not in taught]
    print("  " + ", ".join(f"{i} {w}{'*' if w in seen else ''}" for i, w in rest[: args.show]))
    print("\n* met in a combo or phrase but never taught as a word.")
    top = json.loads((ROOT / "data" / "top_300.json").read_text(encoding="utf-8"))["words"]
    got = [w for w in top if all(s in taught for s in nfc(w["vi"]).split())]
    print(f"\nTop 300 (the learner's list, data/top_300.json): {len(got)} of {len(top)} learned.")
    print("  First still to teach: " + ", ".join(f"{w['rank']} {w['vi']}" for w in top if w not in got)[: 900])
    for name in ("core_300", "core_100"):
        report_core(name, taught)


def report_core(name, taught):
    core = json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))
    words = [w for g in core["groups"] for w in g["words"]]
    done = [w for w in words if all(s in taught for s in nfc(w["vi"]).split())]
    print(f"\n{name} (the learner's list, data/{name}.json): {len(done)} of {len(words)} learned.")
    for g in core["groups"]:
        todo = [w["vi"] for w in g["words"] if not all(s in taught for s in nfc(w["vi"]).split())]
        if todo:
            print(f"  {g['name']}: {', '.join(todo)}")


if __name__ == "__main__":
    main()
