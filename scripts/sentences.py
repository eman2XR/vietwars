"""Which of the 300 beginner sentences (data/sentences_300.json) the learner can already say, and which new words would
unlock the most of them. Used when choosing an issue's words: a word that completes many sentences is worth more.

A sentence counts as ready when every syllable in it is taught, on the known list, or one of the small particles the
issues use without teaching (ạ, nhé, ơi, à, nhỉ, đấy, thôi, quá).

Usage: python3 scripts/sentences.py [--show 25]
"""

import argparse
import json
import re
from collections import Counter

from frequency import ROOT, learner_syllables, nfc

PARTICLES = {"ạ", "nhé", "ơi", "à", "nhỉ", "đấy", "thôi", "quá"}


def syllables(text):
    return [s for s in re.sub(r"[^\w\s]", " ", nfc(text)).split() if s]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--show", type=int, default=25)
    args = ap.parse_args()
    sentences = json.loads((ROOT / "data" / "sentences_300.json").read_text(encoding="utf-8"))["sentences"]
    taught, _ = learner_syllables()
    have = taught | PARTICLES
    ready, one_away = [], Counter()
    unlocks = {}
    for s in sentences:
        missing = sorted({x for x in syllables(s["vi"]) if x not in have})
        if not missing:
            ready.append(s)
        elif len(missing) == 1:
            one_away[missing[0]] += 1
            unlocks.setdefault(missing[0], []).append(s["vi"])
    print(f"Ready to say now: {len(ready)} of {len(sentences)} sentences.")
    for s in ready[: min(len(ready), 8)]:
        print(f"  {s['vi']}  ({s['en']})")
    print("\nOne word away: these syllables each complete the most sentences (count, syllable, an example):")
    for syl, n in one_away.most_common(args.show):
        print(f"  {n:2} {syl}: {unlocks[syl][0]}")


if __name__ == "__main__":
    main()
