import random
import wave
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import Dataset

SAMPLE_RATE = 16000
CLIP_SAMPLES = 20480  # 1.28 s
CLASSES = ["napred", "nazad", "levo", "desno", "stop", "other", "silence"]
SPLITS = ["train", "val", "test"]
ENGLISH_COMMANDS = {"forward": "napred", "backward": "nazad", "left": "levo", "right": "desno", "stop": "stop"}
SPEECH_COMMANDS_DIR = Path(__file__).parent / "datasets" / "speech_commands"


@dataclass(frozen=True)
class Example:
    path: Path
    label: str
    speaker: str
    start: int = 0
    length: int = -1  # -1 = until the end of the file


def load_wav(path, start=0, length=-1):
    with wave.open(str(path)) as w:
        audio_format = (w.getnchannels(), w.getsampwidth(), w.getframerate())
        if audio_format != (1, 2, SAMPLE_RATE):
            raise ValueError(f"{path}: expected mono, 16-bit, 16 kHz, got {audio_format}")
        w.setpos(start)
        data = w.readframes(w.getnframes() - start if length < 0 else length)
    return np.frombuffer(data, dtype="<i2").astype(np.float32) / 32768


def fit_length(audio, length=CLIP_SAMPLES):
    """Pad short audio with zeros on both sides, or keep the middle of long audio."""
    extra = len(audio) - length
    if extra >= 0:
        return audio[extra // 2:extra // 2 + length]
    left = -extra // 2
    return np.pad(audio, (left, -extra - left))


class Clips(Dataset):
    def __init__(self, examples):
        self.examples = examples

    def __len__(self):
        return len(self.examples)

    def __getitem__(self, i):
        e = self.examples[i]
        audio = fit_length(load_wav(e.path, e.start, e.length))
        return torch.from_numpy(audio), CLASSES.index(e.label)


def silence_examples(folder):
    """Cut long noise recordings into 1 s pieces, as long as the words, so padding doesn't give the class away.

    Each recording is split 80/10/10 by time, so no piece of noise is in two splits.
    """
    splits = {s: [] for s in SPLITS}
    for path in sorted(folder.glob("*.wav")):
        with wave.open(str(path)) as w:
            seconds = w.getnframes() // SAMPLE_RATE
        for second in range(seconds):
            split = "train" if second < seconds * 0.8 else "val" if second < seconds * 0.9 else "test"
            splits[split].append(Example(path, "silence", path.stem, second * SAMPLE_RATE, SAMPLE_RATE))
    return splits


def speech_commands(root=SPEECH_COMMANDS_DIR, seed=0):
    """Return train, val and test examples, using the official split where each speaker is in only one of them."""
    root = Path(root)

    def read_list(name):
        return set((root / name).read_text(encoding="utf-8").split())

    val, test = read_list("validation_list.txt"), read_list("testing_list.txt")
    splits = silence_examples(root / "_background_noise_")
    other = {s: [] for s in SPLITS}
    for path in sorted(root.glob("[!_]*/*.wav")):
        name = f"{path.parent.name}/{path.name}"
        split = "val" if name in val else "test" if name in test else "train"
        label = ENGLISH_COMMANDS.get(path.parent.name, "other")
        (other if label == "other" else splits)[split].append(Example(path, label, path.name.split("_")[0]))
    for s in SPLITS:
        # "other" covers 30 words and would swamp the rest, so keep twice as many as an average command
        commands = sum(e.label in ENGLISH_COMMANDS.values() for e in splits[s])
        splits[s] += random.Random(seed).sample(other[s], min(len(other[s]), 2 * commands // len(ENGLISH_COMMANDS)))
    return splits


if __name__ == "__main__":
    for split, examples in speech_commands().items():
        counts = Counter(e.label for e in examples)
        print(f"{split:6} {len(examples):6}  " + "  ".join(f"{c} {counts[c]}" for c in CLASSES))
