import argparse
from pathlib import Path
import sys
import numpy as np
import soundfile as sf

parser = argparse.ArgumentParser()
parser.add_argument("engine", choices=["vtts", "tiny"])
args = parser.parse_args()
out = Path("out")
out.mkdir(exist_ok=True)
phrases = {"tra": "trả", "price": "Trà đá ba nghìn.", "coffee": "Một cà phê sữa đá."}

def save(name, y, sr):
    y = np.asarray(y, dtype=np.float32).reshape(-1)
    assert np.isfinite(y).all() and sr == 24000 and sr * 0.12 < len(y) < sr * 30
    peak = float(np.max(np.abs(y)))
    assert peak > 0.0001
    # Constant gain only. No filters, no peak limiting, no time stretching.
    y *= min(0.8 / peak, 0.085 / float(np.sqrt(np.mean(y*y))))
    sf.write(out / (name + ".wav"), y, sr, subtype="PCM_16")
    print(name, len(y)/sr, "seconds", flush=True)

if args.engine == "vtts":
    sys.path.insert(0, "upstream/deployments/edge")
    from inference import VietnameTTSEdge
    tts = VietnameTTSEdge(device="cpu")
    for name, phrase in phrases.items():
        for code, speaker in [("vtts-nf", 0), ("vtts-nm1", 2)]:
            y, sr = tts.synthesize(phrase, speaker_id=speaker, length_scale=1.0)
            save(f"{code}-{name}", y, sr)
else:
    sys.path.insert(0, "upstream/src")
    from tiny_voca_vi.g2p import phonemize, stress_features
    from huggingface_hub import hf_hub_download
    import onnxruntime as ort
    model = hf_hub_download("datmt24/tiny-voca-vi", "onnx/tiny-voca-vi-v0.2.4-hnvocos-fp16.onnx")
    session = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
    for name, phrase in phrases.items():
        u = phonemize(phrase)
        def ints(x): return np.asarray([x], dtype=np.int64)
        def floats(x): return np.asarray(x, dtype=np.float32)
        inputs = {"phoneme_ids": ints(u.phoneme_ids), "tone_ids": ints(u.tone_ids),
                  "syl_pos": ints(u.syl_pos), "voice_id": np.asarray([1], dtype=np.int64),
                  "speed": floats([1.0]), "pitch_shift": floats([0.0]), "pause": floats([1.0]),
                  "stress": floats([stress_features(u)])}
        y = session.run(["audio"], inputs)[0]
        save(f"tiny-nf-{name}", y, 24000)
