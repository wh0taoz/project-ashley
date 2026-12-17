import io
import threading
import wave
from collections import Counter

import numpy as np
import pytest
from fastapi.testclient import TestClient

import server
from baza import Baza, osoba_iz
from secenje import iseci
from skladiste import S3, Folder
from whisper_sr import najbolja

RECI = "levo,desno,napred,nazad,stop,levo,kuća,napred"
NACIN = "normalno,brzo,dugo,kratko,tiho,glasno,normalno,normalno"


class LazniWhisper:
    model = True

    def oceni(self, zvuk, ucestanost, reci):
        return {**dict.fromkeys(reci, -15), "levo": -2}


class LazniS3:
    def __init__(self):
        self.sve = {}

    def put_object(self, Bucket, Key, Body):
        self.sve[Key] = Body

    def get_object(self, Bucket, Key):
        return {"Body": io.BytesIO(self.sve[Key])}

    def get_paginator(self, ime):
        return self

    def paginate(self, Bucket, Prefix):
        kljucevi = [k for k in self.sve if k.startswith(Prefix)]
        return [{"Contents": [{"Key": k} for k in kljucevi[i:i + 2]]} for i in range(0, len(kljucevi), 2)] or [{}]

    def delete_objects(self, Bucket, Delete):
        for o in Delete["Objects"]:
            del self.sve[o["Key"]]
        return {}


@pytest.fixture(params=["folder", "s3"])
def skladiste(request, tmp_path):
    return Folder(tmp_path) if request.param == "folder" else S3("bucket", LazniS3())


@pytest.fixture
def klijent(skladiste, monkeypatch):
    monkeypatch.setattr(server, "napravi", lambda: skladiste)
    monkeypatch.setattr(server, "Whisper", LazniWhisper)
    monkeypatch.setenv("LOZINKA", "tajna")
    with TestClient(server.app) as k:
        yield k


def zvuk(takt=0.6, prvi=0.4, kasni=0.1):
    x = np.random.default_rng(1).normal(0, 0.002, int(16000 * (prvi + 8.6 * takt)))
    for i in range(8):
        a = int(16000 * (prvi + i * takt + kasni))
        x[a:a + 4800] += np.sin(np.arange(4800) / 8) * 0.3
    return x


def wav(x):
    f = io.BytesIO()
    with wave.open(f, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    return f.getvalue()


def nova(k):
    return k.post("/api/osoba?pristanak=true&uredjaj=telefon").json()["kod"]


def posalji(k, kod, telo=None, **izmene):
    opis = {"kod": kod, "rec": RECI, "nacin": NACIN, "pocetak": "0,1,2,3,4,5,6,7", "deo": 1, "broj": 4, "takt": 0.6, "prvi": 0.4, **izmene}
    return k.post("/api/runda", params=opis, content=telo or wav(zvuk()))


def test_secenje():
    for i, (od, dokle) in enumerate(iseci(zvuk(), 16000, [0.4 + i * 0.6 for i in range(9)], 0.6)):
        pocetak = 0.5 + i * 0.6
        assert pocetak - 0.2 < od <= pocetak + 0.02
        assert pocetak + 0.28 <= dokle < pocetak + 0.45


def test_ceo_put(klijent, skladiste):
    assert klijent.post("/api/osoba").status_code == 400
    kod = nova(klijent)
    assert posalji(klijent, kod).json() == {"razumela": 2}
    assert len(skladiste.spisak(".wav")) == 9
    reci = Baza(skladiste).osobe[osoba_iz(kod)]["reci"]
    assert [r["rec"] for r in reci] == RECI.split(",")
    assert [r["stanje"] for r in reci[:2]] == ["provereno", "sumnjivo"]
    assert [r["nacin"] for r in reci] == NACIN.split(",")
    assert klijent.get("/api/osoba", params={"kod": kod}).json() == {"reci": 8}
    assert klijent.delete("/api/osoba", params={"kod": kod}).status_code == 200
    assert skladiste.spisak("") == []
    assert klijent.get("/api/osoba", params={"kod": kod}).status_code == 404
    assert posalji(klijent, kod).status_code == 404


def test_spor_whisper(klijent, skladiste, monkeypatch):
    kod = nova(klijent)
    pusti = threading.Event()
    monkeypatch.setattr(server, "CEKAJ", 0.1)
    monkeypatch.setattr(LazniWhisper, "oceni", lambda self, zvuk, ucestanost, reci: pusti.wait(5) and {**dict.fromkeys(reci, -15), "levo": -2})
    assert posalji(klijent, kod).json() == {"razumela": None}
    assert {r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]} == {"čeka"}
    pusti.set()
    server.red.submit(int).result()
    assert Counter(r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]) == {"provereno": 2, "sumnjivo": 6}


def test_nastavlja_posle_gasenja(skladiste, monkeypatch, request):
    monkeypatch.setattr(server, "proveri", lambda osoba, reci: None)
    k = request.getfixturevalue("klijent")
    kod = nova(k)
    posalji(k, kod)
    monkeypatch.undo()
    monkeypatch.setattr(server, "napravi", lambda: skladiste)
    monkeypatch.setattr(server, "Whisper", LazniWhisper)
    with TestClient(server.app):
        server.red.submit(int).result()
    assert Counter(r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]) == {"provereno": 2, "sumnjivo": 6}


def test_previse_novih(klijent, monkeypatch):
    server.novi.clear()
    monkeypatch.setattr(server, "NAJVISE_NOVIH", 2)
    novi = lambda adresa: klijent.post("/api/osoba?pristanak=true", headers={"x-forwarded-for": adresa}).status_code
    assert [novi("9.9.9.9, 1.1.1.1"), novi("1.1.1.1"), novi("8.8.8.8, 1.1.1.1"), novi("2.2.2.2")] == [200, 200, 429, 200]


def test_odbija_lose(klijent):
    kod = nova(klijent)
    assert posalji(klijent, kod, rec="../x").status_code == 400
    assert posalji(klijent, kod, nacin="pesma").status_code == 400
    for pocetak in ["0,1", "0,1,2,3,4,5,6,9", "0,1,1,3,4,5,6,7", "x"]:
        assert posalji(klijent, kod, pocetak=pocetak).status_code == 400
    assert posalji(klijent, kod, b"nije wav").status_code == 400
    assert posalji(klijent, kod, b"0" * 2_100_000).status_code == 413
    assert posalji(klijent, kod, takt=9).status_code == 422
    assert posalji(klijent, "NEMA-TAKV-KODA").status_code == 404


def test_samo_tim(klijent, monkeypatch):
    assert "Lozinka" in klijent.get("/snimci").text
    assert klijent.post("/api/tim/ulaz", json={"lozinka": "pogresno"}).status_code == 401
    klijent.cookies.set("tim", "pogresno")
    for adresa in ["/api/tim/pregled", "/api/tim/reci", "/api/tim/labele.csv", "/api/tim/zvuk?osoba=a&fajl=b"]:
        assert klijent.get(adresa).status_code == 401
    monkeypatch.setenv("LOZINKA", "")
    klijent.cookies.set("tim", server.znak())
    assert "Lozinka" in klijent.get("/snimci").text
    assert klijent.post("/api/tim/ulaz", json={"lozinka": ""}).status_code == 401


def prijavi(klijent):
    o = klijent.post("/api/tim/ulaz", json={"lozinka": "tajna"})
    assert "httponly" in o.headers["set-cookie"].lower()
    klijent.cookies.set("tim", o.cookies["tim"])


def test_tabla(klijent):
    prijavi(klijent)
    assert "Ljudi" in klijent.get("/snimci").text
    kod = nova(klijent)
    posalji(klijent, kod)
    osoba = osoba_iz(kod)
    p = klijent.get("/api/tim/pregled").json()
    assert (p["ukupno"], p["stanja"]) == (8, {"provereno": 2, "sumnjivo": 6})
    assert len(klijent.get("/api/tim/reci?rec=druge").json()["reci"]) == 1
    sumnjive = klijent.get("/api/tim/reci?stanje=sumnjivo&rec=stop").json()["reci"]
    assert len(sumnjive) == 1
    opis = {"osoba": osoba, "fajl": sumnjive[0]["fajl"]}
    assert klijent.get("/api/tim/zvuk", params=opis).content[:4] == b"RIFF"
    assert klijent.get("/api/tim/zvuk", params={"osoba": osoba, "fajl": "labele.json"}).status_code == 404
    assert klijent.post("/api/tim/presuda", params={**opis, "rec": "nazad"}).json()["stanje"] == "ručno"
    klijent.post("/api/tim/presuda", params={**opis, "rec": "baci"})
    assert len(klijent.get("/api/tim/labele.csv").text.strip().splitlines()) == 8


def test_najbolja():
    assert najbolja({"levo": -2, "leto": -9}) == "levo"
    assert najbolja({"levo": -15, "leto": -18}) is None
