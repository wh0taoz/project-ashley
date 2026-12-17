import os
import threading
from pathlib import Path

import numpy as np
import torch
from transformers import WhisperForConditionalGeneration, WhisperProcessor

from secenje import PRAG

PODRAZUMEVAN = Path(__file__).parent.parent / "models" / "whisper-sr"
UCESTANOST = 16000
PROZOR = 4
NAJVISE_NIZOVA = 64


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

    def pripremi(self, zvuk):
        return np.pad(zvuk / max(0.05, np.abs(zvuk).max()) * 0.7, 8000).astype(np.float32)

    @torch.inference_mode()
    def oceni(self, zvukovi, reci):
        parovi = [(i, t) for i, rec in enumerate(reci) for t in self.tokeni(rec)]
        n = max(len(t) for _, t in parovi)
        ulaz = torch.full((len(parovi), n - 1), self.kraj)
        trazeni, vaze = torch.zeros((len(parovi), n), dtype=torch.long), torch.zeros((len(parovi), n))
        for i, (_, t) in enumerate(parovi):
            ulaz[i, :len(t) - 1] = torch.tensor(t[:-1])
            trazeni[i, :len(t)] = torch.tensor(t)
            vaze[i, :len(t)] = 1
        grupa = max(1, NAJVISE_NIZOVA // len(parovi))
        sve = [self.oceni_grupu(zvukovi[i:i + grupa], ulaz, trazeni, vaze) for i in range(0, len(zvukovi), grupa)]
        return torch.cat(sve).reshape(len(zvukovi), len(reci), 2).max(2).values.numpy()

    def oceni_grupu(self, zvukovi, ulaz, trazeni, vaze):
        n, m = len(zvukovi), len(ulaz)
        with self.brava:
            slika = self.obrada(
                [self.pripremi(z) for z in zvukovi], sampling_rate=UCESTANOST, return_tensors="pt", padding="max_length",
                max_length=PROZOR * UCESTANOST, truncation=True,
            ).input_features
            cuo = self.model.model.encoder(slika.to(self.uredjaj, self.tip))
            prvi = self.model(encoder_outputs=cuo, decoder_input_ids=torch.tensor([self.pocetak] * n, device=self.uredjaj), use_cache=True)
            pamti = prvi.past_key_values
            pamti.batch_repeat_interleave(m)
            prosiren = (cuo.last_hidden_state.repeat_interleave(m, 0),)
            dalje = self.model(encoder_outputs=prosiren, decoder_input_ids=ulaz.repeat(n, 1).to(self.uredjaj), cache=pamti, use_cache=True)
            izlaz = torch.cat([prvi.logits[:, -1:].repeat_interleave(m, 0), dalje.logits], 1).float().log_softmax(-1)
            sanse = izlaz.gather(2, trazeni.repeat(n, 1).to(self.uredjaj)[..., None])[..., 0].cpu()
        return (sanse * vaze.repeat(n, 1)).sum(1)


def najbolja(ocene):
    rec = max(ocene, key=ocene.get)
    return rec if ocene[rec] > PRAG else None
