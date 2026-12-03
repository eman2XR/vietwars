"""How the learner types: which tone marks and vowel marks they leave out or get wrong, which sounds they spell as
other sounds, and which words they have never typed right. Read by ingest.py for learner/SUMMARY.md, and run on its
own before planning an issue.

Only first tries count (retries after a miss are left out). Typed answers come from Type it, Type what you hear and
say questions; picked spellings come from Spell it.

Usage: python3 scripts/typing_patterns.py
"""

import glob
import json
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TONE_MARKS = {"̀": "huyền", "́": "sắc", "̃": "ngã", "̉": "hỏi", "̣": "nặng"}
VOWEL_MARKS = {"ă": "a", "â": "a", "ê": "e", "ô": "o", "ơ": "o", "ư": "u", "đ": "d"}
INITIALS = ["ngh", "ng", "nh", "ch", "tr", "th", "ph", "kh", "gh", "gi", "qu", "b", "c", "d", "đ", "g", "h", "k", "l", "m", "n", "p", "r", "s", "t", "v", "x"]


def nfc(s):
    return unicodedata.normalize("NFC", s or "").lower().strip()


def split_tone(syl):
    """A syllable without its tone mark, and the tone's name (ngang when unmarked)."""
    d = unicodedata.normalize("NFD", syl)
    tone = next((TONE_MARKS[c] for c in d if c in TONE_MARKS), "ngang")
    base = unicodedata.normalize("NFC", "".join(c for c in d if c not in TONE_MARKS))
    return base, tone


def plain(s):
    return "".join(VOWEL_MARKS.get(c, c) for c in split_tone(s)[0])


def initial(syl):
    return next((i for i in INITIALS if syl.startswith(i)), "")


def words_of(s):
    return [w for w in "".join(c if c.isalnum() or c.isspace() else " " for c in nfc(s)).split() if w]


def analyse(results):
    out = {
        "answers": 0, "noToneAtAll": 0, "toneDropped": Counter(), "toneWrong": Counter(), "markDropped": Counter(),
        "initialSwaps": Counter(), "rhymeSwaps": Counter(), "neverRight": [], "spellPicks": Counter(), "marksPick": [0, 0],
    }
    right = defaultdict(lambda: [0, 0])
    for r in results:
        if r.get("partial"):
            continue
        for e in r.get("events", []):
            if e.get("retry") or e.get("warmup"):
                continue
            if e.get("t") == "marks":
                out["marksPick"][0 if e.get("ok") else 1] += 1
                continue
            if e.get("t") == "spell" and e.get("ok") is False and e.get("a"):
                out["spellPicks"][f"{nfc(e['w'])} -> {nfc(e['a'])}"] += 1
                continue
            if e.get("t") != "type" or e.get("a") is None:
                continue
            target, typed = words_of(e["w"]), words_of(e["a"])
            out["answers"] += 1
            right[nfc(e["w"])][1] += 1
            if e.get("g") in ("perfect", "tone", "marks", "sound"):
                right[nfc(e["w"])][0] += 1
            if typed and all(split_tone(t)[1] == "ngang" for t in typed) and any(split_tone(t)[1] != "ngang" for t in target):
                out["noToneAtAll"] += 1
            if len(target) != len(typed):
                continue
            for t, a in zip(target, typed):
                tb, tt = split_tone(t)
                ab, at = split_tone(a)
                if plain(t) == plain(a):
                    if tt != at:
                        (out["toneDropped"] if at == "ngang" else out["toneWrong"])[tt if at == "ngang" else f"{tt} typed as {at}"] += 1
                    for x, y in zip(tb, ab):
                        if x != y and x in VOWEL_MARKS:
                            out["markDropped"][f"{x} typed as {y}"] += 1
                else:
                    ti, ai = initial(plain(t).replace("d", "d")), initial(plain(a))
                    if ti != ai:
                        out["initialSwaps"][f"{initial(tb) or '-'} typed as {initial(ab) or '-'}"] += 1
                    elif plain(t)[len(ti):] != plain(a)[len(ai):]:
                        out["rhymeSwaps"][f"{tb[len(initial(tb)):]} typed as {ab[len(initial(ab)):]}"] += 1
    out["neverRight"] = sorted(w for w, (ok, n) in right.items() if n >= 2 and ok == 0)
    return out


def report_lines(a, top=8):
    if not a["answers"]:
        return []
    fmt = lambda c: ", ".join(f"{k} ({v})" for k, v in c.most_common(top)) or "none"
    return [
        f"- First-try typed answers: {a['answers']}; typed with no tone marks at all: {a['noToneAtAll']} ({round(100 * a['noToneAtAll'] / a['answers'])}%)",
        f"- Tones left out, by tone: {fmt(a['toneDropped'])}",
        f"- Tones typed wrong: {fmt(a['toneWrong'])}",
        f"- Vowel marks left out: {fmt(a['markDropped'])}",
        f"- Sounds spelled as other sounds (first consonant): {fmt(a['initialSwaps'])}",
        f"- Sounds spelled as other sounds (vowel and ending): {fmt(a['rhymeSwaps'])}",
        f"- Spell it, wrong form picked: {fmt(a['spellPicks'])}",
        f"- Tone pick after typing the right letters (a tap, no keyboard): {a['marksPick'][0]} right of {sum(a['marksPick'])}",
        f"- Typed two or more times, letters never right: {', '.join(a['neverRight']) or 'none'}",
    ]


def main():
    results = [json.loads(Path(p).read_text(encoding="utf-8")) for p in sorted(glob.glob(str(ROOT / "learner" / "results" / "*.json")))]
    print("\n".join(report_lines(analyse(results), top=12)))


if __name__ == "__main__":
    main()
