#!/usr/bin/env python3
"""Generates lesson audio with macOS Linh or free local VieNeu-TTS on Linux.

Clips are named by a hash of their text and listed in web/audio/index.json, which the site reads.
Existing clips are kept; clips no lesson uses any more are deleted. Use --force to regenerate all.
"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
AUDIO = WEB / "audio"
VOICE = "Linh"
# Next-lesson preference after issue 35: faster than half-speed, louder speech.
VIENEU_FILTER = "atempo=0.75,loudnorm=I=-16:TP=-1.5:LRA=11"


def nfc(s):
    return unicodedata.normalize("NFC", s).strip()


CLOCK_HOURS = ["một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười", "mười một", "mười hai"]
# Every time Set the clock can show (clockWords in web/js/lesson.js): its readout plays them.
CLOCK_TEXTS = [f"{h} giờ{r}" for h in CLOCK_HOURS for r in ("", " rưỡi")]


def lesson_texts(lesson):
    texts = []
    for w in lesson.get("words", []):
        texts.append(w["vi"])
        texts.extend(c["vi"] for c in w.get("contrast", []))
    for x in lesson.get("spell", []):
        texts.append(x["vi"])
        texts.extend(c["vi"] for c in x.get("contrast", []))
    texts.extend(w["vi"] for w in lesson.get("warmup", []))
    texts.extend(c["vi"] for c in lesson.get("combos", []))
    texts.extend(x["vi"] for x in lesson.get("situations", []))
    texts.extend(it["vi"] for x in lesson.get("situations", []) for it in (x.get("tray") or {}).get("items", []))
    if any(x.get("clock") for x in lesson.get("situations", [])):
        texts.extend(CLOCK_TEXTS)
    texts.extend([r["vi"] for x in lesson.get("situations", []) for r in (x.get("reply"), x.get("replyMissed")) if r and r.get("vi")])
    texts.extend([r["vi"] for x in lesson.get("situations", []) + [d.get("check", {}) for d in lesson.get("dialogues", [])] for r in (x.get("replies") or {}).values() if r.get("vi")])
    for d in lesson.get("dialogues", []):
        texts.extend(line["vi"] for line in d.get("lines", []))
        texts.append(d.get("check", {}).get("answer", ""))
    texts.extend(x["answer"] for x in lesson.get("situations", []) if re.search(r"[đĐăâêôơưĂÂÊÔƠƯàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]", x.get("answer", "")))
    texts.extend(x["vi"] for x in (lesson.get("grammar") or {}).get("examples", []))
    return texts


def all_texts():
    index = json.loads((WEB / "lessons" / "index.json").read_text(encoding="utf-8"))
    texts = []
    for entry in index["lessons"]:
        lesson = json.loads((WEB / "lessons" / entry["file"]).read_text(encoding="utf-8"))
        texts.extend(lesson_texts(lesson))
    milestones = WEB / "milestones.json"
    if milestones.exists():
        texts.extend(m["saying"]["vi"] for m in json.loads(milestones.read_text(encoding="utf-8"))["milestones"])
    return sorted({nfc(t) for t in texts})


def clip_id(text):
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]


def vieneu_generator():
    import imageio_ffmpeg
    from vieneu import Vieneu

    model = Vieneu(backend="onnx", precision="fp32")
    encoder = imageio_ffmpeg.get_ffmpeg_exe()

    def generate(text, path):
        with tempfile.TemporaryDirectory(prefix="vietwars-audio-") as temporary:
            source = Path(temporary) / "source.wav"
            model.save(model.infer(text, voice="Ngọc Linh"), str(source))
            target = path.with_suffix(".tmp.m4a")
            try:
                subprocess.run([encoder, "-nostdin", "-y", "-loglevel", "error",
                                "-i", str(source), "-af", VIENEU_FILTER,
                                "-c:a", "aac", "-b:a", "128k", str(target)], check=True)
                target.replace(path)
            finally:
                target.unlink(missing_ok=True)

    return generate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="regenerate every clip")
    parser.add_argument("--backend", choices=["auto", "linh", "vieneu"], default="auto")
    args = parser.parse_args()
    backend = args.backend if args.backend != "auto" else ("linh" if sys.platform == "darwin" else "vieneu")
    generate = None

    AUDIO.mkdir(parents=True, exist_ok=True)
    texts = all_texts()
    index = {}
    made = 0
    for text in texts:
        cid = clip_id(text)
        index[text] = cid
        path = AUDIO / f"{cid}.m4a"
        if path.exists() and not args.force:
            continue
        if backend == "vieneu":
            if generate is None:
                generate = vieneu_generator()
            generate(text, path)
        else:
            subprocess.run(
                ["say", "-v", VOICE, "-o", str(path), "--data-format=aac", text],
                check=True,
            )
        made += 1

    keep = {f"{cid}.m4a" for cid in index.values()}
    removed = 0
    for path in AUDIO.glob("*.m4a"):
        if path.name not in keep:
            path.unlink()
            removed += 1

    (AUDIO / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(f"{len(index)} clips ({made} new, {removed} removed)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
