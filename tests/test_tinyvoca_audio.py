import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import make_audio


class AudioGeneratorTests(unittest.TestCase):
    def test_default_generates_only_missing_clips_and_keeps_original(self):
        with tempfile.TemporaryDirectory() as directory:
            audio = Path(directory)
            existing = "trả"
            new = "Mai nhé."
            old_clip = audio / (make_audio.clip_id(existing) + ".m4a")
            old_clip.write_bytes(b"original Apple Linh audio")
            calls = []

            def fake_generate(text, path):
                calls.append(text)
                path.write_bytes(b"new TinyVoca audio")

            with patch.object(make_audio, "AUDIO", audio), \
                 patch.object(make_audio, "all_texts", return_value=[existing, new]), \
                 patch.object(make_audio, "tinyvoca_generator", return_value=fake_generate), \
                 patch.object(sys, "argv", ["make_audio.py"]):
                self.assertEqual(make_audio.main(), 0)

            self.assertEqual(calls, [new])
            self.assertEqual(old_clip.read_bytes(), b"original Apple Linh audio")
            index = json.loads((audio / "index.json").read_text())
            self.assertEqual(index, {existing: make_audio.clip_id(existing), new: make_audio.clip_id(new)})


if __name__ == "__main__":
    unittest.main()
