import os
import threading
from math import gcd
from pathlib import Path

import numpy as np
import torch
from scipy.signal import resample_poly
from transformers import WhisperForConditionalGeneration, WhisperProcessor

PODRAZUMEVAN = Path(__file__).parent.parent / "models" / "whisper-sr"
PRAG = -11
PROZOR = 10


class Whisper:
    def __init__(self):
        folder = Path(os.environ.get("MODEL_DIR", PODRAZUMEVAN)).expanduser()
        self.model = None
        if not (folder / "config.json").exists():
            return
        self.uredjaj = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
        self.tip = torch.float32 if self.uredjaj == "cpu" else torch.float16
        self.obrada = WhisperProcessor.from_pretrained(folder)
        self.model = WhisperForConditionalGeneration.from_pretrained(folder, dtype=self.tip).to(self.uredjaj).eval()
        kodirac = self.model.model.encoder
        mesta = PROZOR * 50
        kodirac.embed_positions = torch.nn.Embedding.from_pretrained(kodirac.embed_positions.weight[:mesta].clone())
        self.model.config.max_source_positions = kodirac.config.max_source_positions = mesta
        self.brava = threading.Lock()
        tok = self.obrada.tokenizer
        self.pocetak = tok.convert_tokens_to_ids(["<|startoftranscript|>", "<|sr|>", "<|transcribe|>", "<|notimestamps|>"])
        self.kraj = tok.eos_token_id

    def tokeni(self, rec):
        oblici = [rec, " " + rec]
        return [self.obrada.tokenizer.encode(o, add_special_tokens=False) + [self.kraj] for o in oblici]

    @torch.inference_mode()
    def oceni(self, zvuk, ucestanost, reci):
        if self.model is None:
            return None
        d = gcd(ucestanost, 16000)
        zvuk = resample_poly(zvuk, 16000 // d, ucestanost // d).astype(np.float32)
        zvuk = zvuk / max(0.05, np.abs(zvuk).max()) * 0.7
        zvuk = np.pad(zvuk, 8000)
        parovi = [(rec, t) for rec in reci for t in self.tokeni(rec)]
        ulaz = torch.full((len(parovi), max(len(t) for _, t in parovi) - 1), self.kraj)
        for i, (_, t) in enumerate(parovi):
            ulaz[i, :len(t) - 1] = torch.tensor(t[:-1])
        with self.brava:
            slika = self.obrada(
                zvuk, sampling_rate=16000, return_tensors="pt", padding="max_length", max_length=PROZOR * 16000, truncation=True,
            ).input_features
            cuo = self.model.model.encoder(slika.to(self.uredjaj, self.tip))
            prvi = self.model(encoder_outputs=cuo, decoder_input_ids=torch.tensor([self.pocetak], device=self.uredjaj), use_cache=True)
            pamti = prvi.past_key_values
            pamti.batch_repeat_interleave(len(parovi))
            prosiren = (cuo.last_hidden_state.expand(len(parovi), -1, -1),)
            dalje = self.model(encoder_outputs=prosiren, decoder_input_ids=ulaz.to(self.uredjaj), cache=pamti, use_cache=True)
            izlaz = torch.cat([prvi.logits[:, -1:].expand(len(parovi), -1, -1), dalje.logits], 1)
            sanse = izlaz.float().log_softmax(-1).cpu()
        ocene = {}
        for i, (rec, t) in enumerate(parovi):
            ocena = sum(sanse[i, j, x].item() for j, x in enumerate(t))
            ocene[rec] = max(ocene.get(rec, -99), round(ocena, 1))
        return ocene


def najbolja(ocene):
    rec = max(ocene, key=ocene.get)
    return rec if ocene[rec] > PRAG else None
