import wave

import numpy as np
import pytest
import torch
from torch.utils.data import DataLoader

from data import CLASSES, CLIP_SAMPLES, SPLITS, Clips, fit_length, load_wav, speech_commands


def write_wav(path, audio, sample_rate=16000):
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(np.asarray(audio, dtype="<i2").tobytes())


@pytest.fixture
def dataset(tmp_path):
    words = ["forward", "backward", "left", "right", "stop", "cat", "dog", "bed", "yes"]
    for word in words:
        for speaker in ["aaa", "bbb", "ccc"]:
            write_wav(tmp_path / word / f"{speaker}_nohash_0.wav", np.full(16000, 1000))
    write_wav(tmp_path / "_background_noise_" / "motor.wav", np.arange(20 * 16000) % 3000)
    (tmp_path / "validation_list.txt").write_text("\n".join(f"{w}/bbb_nohash_0.wav" for w in words))
    (tmp_path / "testing_list.txt").write_text("\n".join(f"{w}/ccc_nohash_0.wav" for w in words))
    return tmp_path


def test_short_audio_is_padded_and_long_audio_is_cropped_to_the_middle():
    short = fit_length(np.ones(16001, dtype=np.float32))
    assert len(short) == CLIP_SAMPLES and short.sum() == 16001
    assert short[0] == short[-1] == 0 and short[CLIP_SAMPLES // 2] == 1
    long = fit_length(np.arange(CLIP_SAMPLES + 100))
    assert len(long) == CLIP_SAMPLES and long[0] == 50
    assert len(fit_length(np.ones(CLIP_SAMPLES))) == CLIP_SAMPLES


def test_load_wav_returns_values_from_minus_one_to_one(tmp_path):
    write_wav(tmp_path / "a.wav", [-32768, 0, 16384, 32767])
    assert load_wav(tmp_path / "a.wav").tolist() == pytest.approx([-1, 0, 0.5, 1], abs=1e-4)
    assert load_wav(tmp_path / "a.wav", 1, 2).tolist() == [0, 0.5]


def test_wrong_sample_rate_is_rejected(tmp_path):
    write_wav(tmp_path / "a.wav", [0] * 100, 44100)
    with pytest.raises(ValueError, match="16 kHz"):
        load_wav(tmp_path / "a.wav")


def test_each_speaker_is_in_only_one_split(dataset):
    splits = speech_commands(dataset)
    speakers = [{e.speaker for e in splits[s] if e.label != "silence"} for s in SPLITS]
    assert speakers == [{"aaa"}, {"bbb"}, {"ccc"}]


def test_all_classes_are_present_and_other_is_limited(dataset):
    splits = speech_commands(dataset)
    for s in SPLITS:
        labels = [e.label for e in splits[s]]
        assert set(labels) == set(CLASSES)
        assert labels.count("other") == 2 and labels.count("napred") == 1
    assert splits == speech_commands(dataset)


def test_silence_does_not_overlap_and_is_padded_like_words(dataset):
    splits = speech_commands(dataset)
    starts = {s: {e.start for e in splits[s] if e.label == "silence"} for s in SPLITS}
    assert [len(starts[s]) for s in SPLITS] == [16, 2, 2]
    assert len(set.union(*starts.values())) == 20
    silence = next(e for e in splits["train"] if e.label == "silence" and e.start)
    audio, _ = Clips([silence])[0]
    edge = (CLIP_SAMPLES - 16000) // 2
    assert not audio[:edge].any() and not audio[-edge:].any() and audio[edge:-edge].any()


def test_batch(dataset):
    x, y = next(iter(DataLoader(Clips(speech_commands(dataset)["train"]), batch_size=8, shuffle=True)))
    assert x.shape == (8, CLIP_SAMPLES) and x.dtype == torch.float32
    assert y.dtype == torch.int64 and y.max() < len(CLASSES)
