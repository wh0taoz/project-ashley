import csv
import io
import json
import threading
import wave
from collections import Counter

import numpy as np
import pytest
from fastapi.testclient import TestClient

import server
from baza import Baza, osoba_iz
from secenje import iseci, po_plocicama
from skladiste import S3, Folder
from whisper_sr import najbolja

RECI = "levo,desno,napred,nazad,stop,levo,kuća,napred"
NACIN = "normalno,brzo,dugo,kratko,tiho,glasno,normalno,normalno"


class LazniWhisper:
    model = True

    def oceni(self, zvukovi, reci):
        return np.array([[-2 if rec == "levo" else -15 for rec in reci]] * len(zvukovi))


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


VREMENA = [0.4 + i * 0.6 for i in range(9)]


def secenje(reci, kasni=0.1, rupe=()):
    x = zvuk(kasni=kasni)
    for i in rupe:
        x[int(16000 * (0.4 + i * 0.6)):int(16000 * (1 + i * 0.6))] *= 0.001
    izgovoreno = {i: rec for i, rec in enumerate([r for r in reci if r])}
    tonovi = [i for i in range(8) if i not in rupe]

    def oceni(mesta):
        ocene = np.full((len(mesta), 8, 2), -15.0)
        for q, (od, dokle) in enumerate(mesta):
            for n, i in enumerate(tonovi):
                a = 0.4 + i * 0.6 + kasni
                if od <= a and a + 0.3 <= dokle < a + 0.6:
                    for k, trazena in enumerate(reci_na_plocicama):
                        ocene[q, k, 0 if izgovoreno[n] == trazena else 1] = -1
        return ocene

    return iseci(x, 16000, VREMENA, 0.6, oceni)


reci_na_plocicama = ["levo", "desno", "napred", "nazad", "stop", "levo", "desno", "napred"]


def test_secenje():
    for i, (od, dokle, nadjena, presecena) in enumerate(secenje(reci_na_plocicama)):
        pocetak = 0.5 + i * 0.6
        assert nadjena and not presecena
        assert pocetak - 0.2 < od <= pocetak + 0.02
        assert pocetak + 0.28 <= dokle < pocetak + 0.45


def test_preskocena_rec_ne_pomera_ostale():
    reci = list(reci_na_plocicama)
    reci[2] = None
    delovi = secenje(reci, rupe=[2])
    assert [d[2] for d in delovi] == [True, True, False, True, True, True, True, True]
    for i in (0, 1, 3, 4, 5, 6, 7):
        assert delovi[i][0] <= 0.5 + i * 0.6 <= delovi[i][1]


def test_ko_kasni_ne_gubi_reci():
    delovi = secenje(reci_na_plocicama, kasni=0.5)
    assert [d[2] for d in delovi] == [True] * 8


def test_po_plocicama():
    delovi = po_plocicama(VREMENA, 5.5)
    assert len(delovi) == 8 and all(od < dokle <= 5.5 for od, dokle in delovi)
    assert all(b[0] >= a[0] for a, b in zip(delovi, delovi[1:]))


def test_ceo_put(klijent, skladiste, monkeypatch):
    monkeypatch.setenv("LOZINKA", "proba")
    assert klijent.post("/api/osoba").status_code == 400
    kod = nova(klijent)
    assert posalji(klijent, kod).json() == {"razumela": 2}
    assert len(skladiste.spisak(".wav")) == 9
    reci = Baza(skladiste).osobe[osoba_iz(kod)]["reci"]
    assert [r["rec"] for r in reci] == RECI.split(",")
    assert [r["stanje"] for r in reci[:2]] == ["provereno", "preskočeno"]
    assert [r["nacin"] for r in reci] == NACIN.split(",")
    assert klijent.get("/api/osoba", params={"kod": kod}).json() == {"reci": 8}
    assert klijent.delete("/api/osoba", params={"kod": kod}).status_code == 401
    assert len(skladiste.spisak(".wav")) == 9
    tim = {"cookie": f"tim={server.znak()}"}
    assert klijent.delete("/api/osoba", params={"kod": kod}, headers=tim).status_code == 200
    assert skladiste.spisak("") == []
    assert klijent.get("/api/osoba", params={"kod": kod}).status_code == 404
    assert posalji(klijent, kod).status_code == 404


def test_spor_whisper(klijent, skladiste, monkeypatch):
    kod = nova(klijent)
    pusti, oceni = threading.Event(), LazniWhisper.oceni
    monkeypatch.setattr(server, "CEKAJ", 0.1)
    monkeypatch.setattr(LazniWhisper, "oceni", lambda self, zvukovi, reci: pusti.wait(5) and oceni(self, zvukovi, reci))
    assert posalji(klijent, kod).json() == {"razumela": None}
    assert {r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]} == {"čeka"}
    pusti.set()
    server.red.submit(int).result()
    assert Counter(r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]) == {"provereno": 2, "preskočeno": 6}


def test_nastavlja_posle_gasenja(skladiste, monkeypatch, request):
    monkeypatch.setattr(server, "proveri", lambda osoba, runda: None)
    k = request.getfixturevalue("klijent")
    kod = nova(k)
    posalji(k, kod)
    monkeypatch.undo()
    monkeypatch.setattr(server, "napravi", lambda: skladiste)
    monkeypatch.setattr(server, "Whisper", LazniWhisper)
    with TestClient(server.app):
        server.stare.submit(int).result()
    assert Counter(r["stanje"] for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]) == {"provereno": 2, "preskočeno": 6}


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
    assert "Lozinka" in klijent.get("/preslusaj").text
    for adresa in ["/api/tim/pregled", "/api/tim/reci", "/api/tim/red?ko=Jovan", "/api/tim/labele.csv", "/api/tim/zvuk?osoba=a&fajl=b"]:
        assert klijent.get(adresa).status_code == 401
    for adresa in ["/api/tim/presuda", "/api/tim/glas"]:
        assert klijent.post(adresa, json={}).status_code == 401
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
    assert (p["ukupno"], p["sudovi"]) == (8, {"nije preslušano": 8})
    assert len(klijent.get("/api/tim/reci?rec=druge").json()["reci"]) == 1
    preskocene = klijent.get("/api/tim/reci?stanje=preskočeno&rec=stop").json()["reci"]
    assert len(preskocene) == 1
    opis = {"osoba": osoba, "fajl": preskocene[0]["fajl"]}
    assert klijent.get("/api/tim/zvuk", params=opis).content[:4] == b"RIFF"
    assert klijent.get("/api/tim/zvuk", params={"osoba": osoba, "fajl": "labele.json"}).status_code == 404
    assert klijent.get("/api/tim/zvuk", params={"osoba": osoba, "fajl": "runde/001.wav"}).content[:4] == b"RIFF"


def presudi(klijent, r, sud="dobro", ko="Jovan", **ostalo):
    telo = {"osoba": r["osoba"], "fajl": r["fajl"], "ko": ko, "sud": sud, "od": r["od"], "do": r["do"], **ostalo}
    return klijent.post("/api/tim/presuda", json=telo).status_code


def test_presude(klijent, skladiste):
    prijavi(klijent)
    kod = nova(klijent)
    posalji(klijent, kod)
    red = klijent.get("/api/tim/red?ko=Jovan").json()
    assert len(red) == 8 and klijent.get("/api/tim/red?ko=Simona").json() == []
    assert not {"prepoznato", "stanje"} & set(red[0])
    a, b, c = red[:3]
    assert presudi(klijent, a, rec=a["rec"]) == 200
    assert presudi(klijent, a, rec="nazad", beleska="tiho") == 200
    assert presudi(klijent, b, "loše", razlog="buka") == 200
    assert presudi(klijent, c, "ne znam") == 200
    for lose in [{"sud": "dobro"}, {"sud": "loše"}, {"sud": "ne znam", "rec": "levo"}]:
        assert presudi(klijent, c, **lose) == 400
    for lose in [{"rec": "blabla"}, {"rec": "levo", "ko": "Pera"}, {"rec": "levo", "fajl": "runde/001.wav"}]:
        assert presudi(klijent, c, **lose) == 422
    reci = {r["fajl"]: r for r in Baza(skladiste).osobe[osoba_iz(kod)]["reci"]}
    assert [p["rec"] for p in reci[a["fajl"]]["presude"]] == [a["rec"], "nazad"]
    assert reci[a["fajl"]]["rec"] == a["rec"]
    assert klijent.get("/api/tim/pregled").json()["slusaoci"]["Jovan"] == {"dobro": 1, "loše": 1, "ne znam": 1, "nije preslušano": 5}
    assert klijent.post("/api/tim/glas", json={"osoba": a["osoba"], "redni": 1, "glas": 2}).json() == {"glas": 2}
    labele = list(csv.DictReader(io.StringIO(klijent.get("/api/tim/labele.csv").text)))
    ocenjena = next(r for r in labele if r["fajl"].endswith(a["fajl"]))
    assert len(labele) == 8 and {r["govornik"] for r in labele} == {a["osoba"] + "-2"}
    assert (ocenjena["trazena"], ocenjena["cuje"], ocenjena["ko"], ocenjena["beleska"]) == (a["rec"], "nazad", "Jovan", "tiho")


def test_nove_ivice(klijent, skladiste):
    prijavi(klijent)
    kod = nova(klijent)
    posalji(klijent, kod)
    r = klijent.get("/api/tim/red?ko=Jovan").json()[0]
    assert presudi(klijent, r, rec=r["rec"], od=1.0, do=1.5) == 200
    assert presudi(klijent, r, rec=r["rec"], od=1.0, do=99) == 400
    assert presudi(klijent, r, rec=r["rec"], od=1.0, do=1.05) == 400
    with wave.open(io.BytesIO(skladiste.citaj(f"{r['osoba']}/{r['fajl']}"))) as w:
        assert w.getnframes() == 8000
    osoba = Baza(skladiste).osobe[osoba_iz(kod)]
    sacuvana = next(x for x in osoba["reci"] if x["fajl"] == r["fajl"])
    assert (sacuvana["od"], sacuvana["do"], sacuvana["secenje_masine"]) == (1.0, 1.5, [r["od"], r["do"]])
    ziva = server.sve["baza"].osobe[osoba["id"]]
    ostale = [x for x in ziva["reci"] if x["fajl"] != r["fajl"]]
    for x in ostale:
        x["stanje"] = "čeka"
    server.proveri(ziva, ziva["runde"][0])
    assert next(x for x in ziva["reci"] if x["fajl"] == r["fajl"])["od"] == 1.0
    assert all(x["stanje"] != "čeka" for x in ostale)


def test_podela(klijent, monkeypatch):
    monkeypatch.setattr(server, "SLUSAOCI", {"Jovan": 0.6, "Simona": 0.4})
    prijavi(klijent)
    for rundi in [3, 1, 1, 1]:
        kod = nova(klijent)
        for _ in range(rundi):
            posalji(klijent, kod)
    nova(klijent)
    slusaoci = klijent.get("/api/tim/pregled").json()["slusaoci"]
    assert {ko: sum(s.values()) for ko, s in slusaoci.items()} == {"Jovan": 32, "Simona": 16}


def test_stari_snimci(skladiste, monkeypatch, request):
    monkeypatch.setattr(server, "SLUSAOCI", {"Jovan": 0.6, "Simona": 0.4})
    for i, broj in enumerate([5, 4, 3, 2]):
        reci = [{"fajl": f"reci/001_{j}_levo.wav", "rec": "levo", "nacin": "normalno", "od": 0, "do": 1, "prepoznato": "levo", "ocena": -1, "stanje": "provereno", "vreme": "x"} for j in range(broj)]
        osoba = {"id": f"o{i}", "uredjaj": "", "pristanak": "x", "runde": [{"redni": 1, "fajl": "runde/001.wav", "secenje": server.SECENJE}], "reci": reci}
        if i == 0:
            reci[0].update(rec="desno", stanje="ručno")
            reci[1].update(stanje="baceno")
        skladiste.upisi(f"o{i}/labele.json", json.dumps(osoba).encode())
    k = request.getfixturevalue("klijent")
    prijavi(k)
    p = k.get("/api/tim/pregled").json()
    assert {ko: sum(s.values()) for ko, s in p["slusaoci"].items()} == {"Jovan": 8, "Simona": 6}
    assert p["sudovi"] == {"dobro": 1, "loše": 1, "nije preslušano": 12}
    prva = next(r for r in k.get("/api/tim/reci?sud=dobro").json()["reci"])
    assert (prva["rec"], prva["cuje"], prva["stanje"]) == ("levo", "desno", "provereno")
    assert Baza(skladiste).osobe["o0"]["slusa"] in server.SLUSAOCI


def test_najbolja():
    assert najbolja({"levo": -2, "leto": -9}) == "levo"
    assert najbolja({"levo": -15, "leto": -18}) is None
