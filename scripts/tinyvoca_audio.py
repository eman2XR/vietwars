"""TinyVoca-Vi v0.2.4, Northern female, CPU ONNX inference for Viet Wars."""

import subprocess
import sys
import tempfile
from pathlib import Path

MODEL_REPO = "datmt24/tiny-voca-vi"
MODEL_FILE = "onnx/tiny-voca-vi-v0.2.4-hnvocos-fp16.onnx"
MODEL_REVISION = None  # Filled with the verified snapshot after integration test.
SOURCE_REVISION = "5a9bbbcf3f1a3d95ec1f4c81804df6ff3b61fa88"
VOICE_ID = 1
SAMPLE_RATE = 24000
SPEED = 0.90
# Same constant-gain method as the approved sample, with a ~2.4 dB volume lift.
# Keep 1.5 dB of peak headroom to avoid clipping and AAC overshoot.
TARGET_RMS = 0.112
PEAK_CEILING = 0.84


def make_generator(root):
    import imageio_ffmpeg
    import numpy as np
    import onnxruntime as ort
    import soundfile as sf
    from huggingface_hub import hf_hub_download

    source = root / ".checks" / "tiny-voca-vi"
    if not (source / "src" / "tiny_voca_vi" / "g2p.py").is_file():
        raise RuntimeError("TinyVoca source is missing; follow docs/SCHEDULED_LESSONS.md setup.")
    revision = subprocess.check_output(["git", "-C", str(source), "rev-parse", "HEAD"], text=True).strip()
    if revision != SOURCE_REVISION:
        raise RuntimeError(f"TinyVoca G2P must be checked out at {SOURCE_REVISION}.")
    sys.path.insert(0, str(source / "src"))
    from tiny_voca_vi.g2p import phonemize, stress_features

    model_path = hf_hub_download(MODEL_REPO, filename=MODEL_FILE, revision=MODEL_REVISION)
    print("TinyVoca model snapshot:", Path(model_path).parent.parent.name, flush=True)
    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    encoder = imageio_ffmpeg.get_ffmpeg_exe()

    def generate(text, path):
        if not text.strip():
            raise ValueError("Cannot synthesize an empty lesson phrase")
        u = phonemize(text)
        def ints(x):
            return np.asarray([x], dtype=np.int64)
        def floats(x):
            return np.asarray(x, dtype=np.float32)
        inputs = {
            "phoneme_ids": ints(u.phoneme_ids),
            "tone_ids": ints(u.tone_ids),
            "syl_pos": ints(u.syl_pos),
            "voice_id": np.asarray([VOICE_ID], dtype=np.int64),
            "speed": floats([SPEED]),
            "pitch_shift": floats([0.0]),
            "pause": floats([1.0]),
            "stress": floats([stress_features(u)]),
        }
        y = np.asarray(session.run(["audio"], inputs)[0], dtype=np.float32).reshape(-1)
        if not np.isfinite(y).all() or not SAMPLE_RATE * 0.08 < len(y) < SAMPLE_RATE * 120:
            raise RuntimeError(f"Invalid TinyVoca output for {text!r}")
        peak = float(np.max(np.abs(y)))
        rms = float(np.sqrt(np.mean(y * y)))
        if peak < 0.0001 or rms < 0.00001:
            raise RuntimeError(f"Silent TinyVoca output for {text!r}")
        y *= min(PEAK_CEILING / peak, TARGET_RMS / rms)
        with tempfile.TemporaryDirectory(prefix="vietwars-tinyvoca-") as temporary:
            source_wav = Path(temporary) / "source.wav"
            sf.write(source_wav, y, SAMPLE_RATE, subtype="PCM_16")
            target = path.with_suffix(".tmp.m4a")
            try:
                # Keep the existing Safari-compatible lesson-audio format and native sample rate.
                subprocess.run([encoder, "-nostdin", "-y", "-loglevel", "error",
                                "-i", str(source_wav), "-ar", str(SAMPLE_RATE), "-ac", "1",
                                "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
                                str(target)], check=True)
                target.replace(path)
            finally:
                target.unlink(missing_ok=True)

    return generate
