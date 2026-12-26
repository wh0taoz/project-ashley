import asyncio
import csv
import hashlib
import hmac
import io
import os
import secrets
import time
import wave
from collections import Counter, defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import numpy as np
import uvicorn
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from baza import Baza, osoba_iz
from secenje import iseci, po_plocicama
from skladiste import napravi
from whisper_sr import Whisper, najbolja

KOMANDE = ["napred", "nazad", "levo", "desno", "stop"]
SLICNE = ["tesno", "stub", "napravi", "nared", "leto", "lepo"]
DRUGE = ["kuća", "voda", "sutra", "plavo", "prozor", "hleb", "mačka", "telefon", "dobro", "ponedeljak", "lepo", "leto", "tesno", "deset", "stub", "zapad", "napravi", "nared", "stefan", "larper"]
NACINI = ["normalno", "brzo", "dugo", "kratko", "tiho", "glasno"]
SLUSAOCI = {"Jovan": 0.53, "Simona": 0.47}
RAZLOZI = ["isečeno", "buka", "dva glasa", "nema reči"]
NEPOZNATA = "nešto drugo"
NEMA_SUDA = "nije preslušano"
PO_REDU = ["sumnjivo", "čeka", "preskočeno", "provereno"]
TAKTOVA = 8
SLOVA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
NAJVISE_BAJTOVA = 2_000_000
NAJVISE_RUNDI = 200
NAJVISE_NOVIH = 1000
CEKAJ = 10
UCESTANOST = 16000
SECENJE = 2
OVDE = Path(__file__).parent
load_dotenv(OVDE.parent / ".env")

sve = {}
red, stare = ThreadPoolExecutor(1), ThreadPoolExecutor(1)
uzivo = set()
novi = defaultdict(deque)


@asynccontextmanager
async def zivot(app):
    sve["baza"] = Baza(napravi())
    sve["whisper"] = Whisper()
    prevedi_stare_ocene()
    podeli()
    ceka = [(o, r) for o in sve["baza"].osobe.values() for r in o["runde"] if r.get("secenje") != SECENJE]
    poslovi = [stare.submit(proveri_staru, *c) for c in ceka]
    yield
    for posao in poslovi:
        posao.cancel()


app = FastAPI(lifespan=zivot, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=1000)


def sada():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def nadji(kod):
    osoba = sve["baza"].osobe.get(osoba_iz(kod))
    if not osoba:
        raise HTTPException(404, "Nema takvog koda")
    return osoba


def znak():
    return hmac.new(os.environ.get("LOZINKA", "").encode(), b"tim", hashlib.sha256).hexdigest()


def prijavljen(zahtev: Request):
    return bool(os.environ.get("LOZINKA")) and secrets.compare_digest(zahtev.cookies.get("tim", ""), znak())


def tim(zahtev: Request):
    if not prijavljen(zahtev):
        raise HTTPException(401, "Prijavi se")


def prevedi_stare_ocene():
    for o in sve["baza"].osobe.values():
        stare_ocene = [r for r in o["reci"] if r["stanje"] in ("ručno", "baceno")]
        for r in stare_ocene:
            dobra, trazena = r["stanje"] == "ručno", Path(r["fajl"]).stem.split("_")[2]
            r["presude"] = [{
                "sud": "dobro" if dobra else "loše", "rec": r["rec"] if dobra else "", "razlog": "", "beleska": "",
                "od": r["od"], "do": r["do"], "ko": "tim", "kad": r["vreme"],
            }]
            r["rec"], r["stanje"] = trazena, "provereno" if r["prepoznato"] == trazena else "sumnjivo"
        if stare_ocene:
            sve["baza"].sacuvaj(o)


def ko_je_na_redu():
    zbir = {s: 0 for s in SLUSAOCI}
    for o in sve["baza"].osobe.values():
        if o.get("slusa"):
            zbir[o["slusa"]] += len(o["reci"])
    return min(zbir, key=lambda s: zbir[s] / SLUSAOCI[s])


def podeli():
    baza = sve["baza"]
    with baza.brava:
        bez = [o for o in baza.osobe.values() if o["reci"] and not o.get("slusa")]
        for o in sorted(bez, key=lambda o: (-len(o["reci"]), o["id"])):
            o["slusa"] = ko_je_na_redu()
            baza.sacuvaj(o)


def procitaj(bajtovi):
    try:
        with wave.open(io.BytesIO(bajtovi)) as w:
            if (w.getnchannels(), w.getsampwidth(), w.getframerate()) != (1, 2, UCESTANOST):
                raise HTTPException(400, "Treba mono WAV, 16 bita, 16 kHz")
            zvuk = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    except (wave.Error, EOFError, ValueError):
        raise HTTPException(400, "Ovo nije WAV")
    if not 1 <= len(zvuk) / UCESTANOST <= 14:
        raise HTTPException(400, "Snimak je prekratak ili predugačak")
    return zvuk


def u_wav(zvuk):
    f = io.BytesIO()
    with wave.open(f, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(UCESTANOST)
        w.writeframes(zvuk.tobytes())
    return f.getvalue()


def isecak(zvuk, od, dokle):
    return zvuk[int(od * UCESTANOST):int(dokle * UCESTANOST)]


def vremena_plocica(runda):
    return [runda["prvi"] + p * runda["takt"] for p in [*runda["pocetci"], TAKTOVA]]


def reci_runde(osoba, runda):
    return [r for r in osoba["reci"] if r["fajl"].startswith(f"reci/{runda['redni']:03d}_")]


async def telo(zahtev):
    bajtovi = b""
    async for deo in zahtev.stream():
        bajtovi += deo
        if len(bajtovi) > NAJVISE_BAJTOVA:
            raise HTTPException(413, "Snimak je prevelik")
    return bajtovi


def sacuvaj_rundu(osoba, bajtovi, reci, nacini, pocetci, opis):
    baza = sve["baza"]
    zvuk = procitaj(bajtovi)
    with baza.brava:
        redni = osoba["sledeca"] = osoba.get("sledeca", 0) + 1
    runda = {"fajl": f"runde/{redni:03d}.wav", "redni": redni, **opis, "pocetci": list(pocetci), "vreme": sada()}
    nove, fajlovi = [], {runda["fajl"]: bajtovi}
    delovi = po_plocicama(vremena_plocica(runda), len(zvuk) / UCESTANOST)
    for i, (rec, nacin, (od, dokle)) in enumerate(zip(reci, nacini, delovi)):
        fajl = f"reci/{redni:03d}_{i}_{rec}.wav"
        fajlovi[fajl] = u_wav(isecak(zvuk, od, dokle))
        nove.append({
            "fajl": fajl, "rec": rec, "nacin": nacin, "deo": opis["deo"], "takt": opis["takt"], "od": od, "do": dokle,
            "prepoznato": None, "ocena": None, "stanje": "čeka", "vreme": runda["vreme"],
        })
    with ThreadPoolExecutor(9) as radnici:
        list(radnici.map(lambda f: baza.skladiste.upisi(f"{osoba['id']}/{f}", fajlovi[f]), fajlovi))
    with baza.brava:
        if osoba["id"] not in baza.osobe:
            baza.skladiste.obrisi(osoba["id"])
            raise HTTPException(404, "Snimci su obrisani")
        if not osoba.get("slusa"):
            osoba["slusa"] = ko_je_na_redu()
        osoba["runde"].append(runda)
        osoba["reci"] += nove
        baza.sacuvaj(osoba)
    return runda


def proveri(osoba, runda):
    baza, whisper = sve["baza"], sve["whisper"]
    if whisper.model is None or osoba["id"] not in baza.osobe:
        return None
    ceo = procitaj(baza.skladiste.citaj(f"{osoba['id']}/{runda['fajl']}"))
    reci = reci_runde(osoba, runda)
    trazene = [r["rec"] for r in reci]
    recnik = KOMANDE + (SLICNE if set(trazene) <= set(KOMANDE) else DRUGE)
    kolone = [recnik.index(rec) for rec in trazene]

    def oceni(mesta):
        ocene = whisper.oceni([isecak(ceo, *m) / 32768 for m in mesta], recnik)
        return np.stack([np.stack([ocene[:, k], np.delete(ocene, k, 1).max(1)], 1) for k in kolone], 1)

    delovi = iseci(ceo / 32768, UCESTANOST, vremena_plocica(runda), runda["takt"], oceni)
    ocene = whisper.oceni([isecak(ceo, od, dokle) / 32768 for od, dokle, *_ in delovi], recnik)
    nove, fajlovi = [], {}
    for r, (od, dokle, nadjena, presecena), o in zip(reci, delovi, ocene):
        cuo = najbolja(dict(zip(recnik, o.tolist())))
        stanje = "preskočeno" if not nadjena else "provereno" if cuo == r["rec"] and not presecena else "sumnjivo"
        nove.append({"od": od, "do": dokle, "prepoznato": cuo, "ocena": round(float(o[recnik.index(r["rec"])]), 1), "stanje": stanje})
        fajlovi[r["fajl"]] = u_wav(isecak(ceo, od, dokle))
    with baza.brava:
        if osoba["id"] not in baza.osobe:
            return None
        runda["secenje"] = SECENJE
        for r, nova in zip(reci, nove):
            if not r.get("presude"):
                baza.skladiste.upisi(f"{osoba['id']}/{r['fajl']}", fajlovi[r["fajl"]])
                r.update(nova)
        baza.sacuvaj(osoba)
    return sum(nova["prepoznato"] == rec and nova["stanje"] != "preskočeno" for nova, rec in zip(nove, trazene))


def proveri_staru(osoba, runda):
    while uzivo:
        time.sleep(0.2)
    return proveri(osoba, runda)


@app.post("/api/osoba")
def nova_osoba(zahtev: Request, uredjaj: str = "", pristanak: bool = False):
    if not pristanak:
        raise HTTPException(400, "Bez pristanka nema snimanja")
    adresa = zahtev.headers.get("x-forwarded-for", zahtev.client.host).split(",")[-1].strip()
    skoro = novi[adresa]
    while skoro and skoro[0] < time.time() - 3600:
        skoro.popleft()
    if len(skoro) >= NAJVISE_NOVIH:
        raise HTTPException(429, "Previše novih igrača odjednom")
    skoro.append(time.time())
    kod = "-".join("".join(secrets.choice(SLOVA) for _ in range(4)) for _ in range(3))
    sve["baza"].nova(kod, {"uredjaj": uredjaj[:20], "pristanak": sada()})
    return {"kod": kod}


@app.post("/api/runda")
async def runda(
    zahtev: Request, kod: str, rec: str, nacin: str, pocetak: str, deo: int = Query(ge=0, le=20), broj: int = Query(ge=0, le=200),
    takt: float = Query(ge=0.3, le=1.5), prvi: float = Query(ge=0, le=3),
):
    reci, nacini = rec.split(","), nacin.split(",")
    pocetci = [int(p) for p in pocetak.split(",") if p.isdigit()]
    if not set(reci) <= set(KOMANDE + DRUGE) or not set(nacini) <= set(NACINI):
        raise HTTPException(400, "Nepoznata reč")
    if not len(reci) == len(nacini) == len(pocetci) <= TAKTOVA or pocetci != sorted(set(pocetci)) or pocetci[-1] >= TAKTOVA:
        raise HTTPException(400, "Loš raspored reči")
    osoba = nadji(kod)
    if len(osoba["runde"]) >= NAJVISE_RUNDI:
        raise HTTPException(429, "Dosta je, hvala!")
    bajtovi = await telo(zahtev)
    opis = {"deo": deo, "broj": broj, "takt": takt, "prvi": prvi}
    nova = await run_in_threadpool(sacuvaj_rundu, osoba, bajtovi, reci, nacini, pocetci, opis)
    posao = red.submit(proveri, osoba, nova)
    uzivo.add(posao)
    posao.add_done_callback(uzivo.discard)
    provera = asyncio.wrap_future(posao)
    await asyncio.wait([provera], timeout=CEKAJ)
    return {"razumela": provera.result() if provera.done() and not provera.exception() else None}


@app.get("/api/osoba")
def postoji(kod: str):
    return {"reci": len(nadji(kod)["reci"])}


@app.delete("/api/osoba", dependencies=[Depends(tim)])
def obrisi(kod: str):
    sve["baza"].obrisi(nadji(kod)["id"])
    return {"obrisano": True}


@app.get("/snimci")
@app.get("/preslusaj")
def strana(zahtev: Request):
    ime = zahtev.url.path.strip("/") if prijavljen(zahtev) else "ulaz"
    return FileResponse(OVDE / f"{ime}.html", headers={"Cache-Control": "no-store"})


@app.post("/api/tim/ulaz")
def ulaz(podaci: dict, zahtev: Request, odgovor: Response):
    lozinka = os.environ.get("LOZINKA", "")
    if not lozinka or not secrets.compare_digest(str(podaci.get("lozinka", "")).encode(), lozinka.encode()):
        time.sleep(1)
        raise HTTPException(401, "Pogrešna lozinka")
    lokalno = zahtev.url.hostname in ("localhost", "127.0.0.1")
    odgovor.set_cookie("tim", znak(), max_age=30 * 86400, httponly=True, secure=not lokalno, samesite="lax")
    return {"ulaz": True}


@app.post("/api/tim/izlaz")
def izlaz(odgovor: Response):
    odgovor.delete_cookie("tim")
    return {"izlaz": True}


def redni_runde(fajl):
    return int(Path(fajl).stem.split("_")[0])


def snimci():
    glasovi = {(o["id"], r["redni"]): r.get("glas", 1) for o in list(sve["baza"].osobe.values()) for r in o["runde"]}
    lista = []
    for r in sve["baza"].reci():
        zadnja = (r.get("presude") or [{}])[-1]
        lista.append({
            **r, "sud": zadnja.get("sud", NEMA_SUDA), "cuje": zadnja.get("rec") or r["rec"], "razlog": zadnja.get("razlog", ""),
            "beleska": zadnja.get("beleska", ""), "ko": zadnja.get("ko", ""), "kad": zadnja.get("kad", ""),
            "redni": redni_runde(r["fajl"]), "glas": glasovi[r["osoba"], redni_runde(r["fajl"])],
        })
    return lista


@app.get("/api/tim/pregled", dependencies=[Depends(tim)])
def pregled():
    reci = snimci()
    grupa = lambda r: r["cuje"] if r["cuje"] in KOMANDE else "druge reči"
    ostalo = Counter(r["osoba"] for r in reci if r["sud"] == NEMA_SUDA)
    osobe = [{
        "id": o["id"], "uredjaj": o["uredjaj"], "pristanak": o["pristanak"], "reci": len(o["reci"]),
        "slusa": o.get("slusa", ""), "ostalo": ostalo[o["id"]],
    } for o in list(sve["baza"].osobe.values())]
    return {
        "ukupno": len(reci), "minuta": round(sum(r["do"] - r["od"] for r in reci) / 60, 1),
        "sudovi": Counter(r["sud"] for r in reci), "nacini": {n: sum(r["nacin"] == n for r in reci) for n in NACINI},
        "po_reci": {k: Counter(r["sud"] for r in reci if grupa(r) == k) for k in KOMANDE + ["druge reči"]},
        "slusaoci": {s: Counter(r["sud"] for r in reci if r["slusa"] == s) for s in SLUSAOCI},
        "osobe": sorted(osobe, key=lambda o: o["pristanak"], reverse=True),
    }


@app.get("/api/tim/reci", dependencies=[Depends(tim)])
def spisak(
    rec: str = "", sud: str = "", stanje: str = "", nacin: str = "", osoba: str = "", strana: int = Query(0, ge=0), po: int = Query(50, ge=1, le=200),
):
    trazi = {k: v for k, v in {"sud": sud, "stanje": stanje, "nacin": nacin, "osoba": osoba}.items() if v}
    uslov = lambda r: not rec or r["cuje"] == rec or rec == "druge" and r["cuje"] not in KOMANDE
    nadjene = [r for r in snimci() if uslov(r) and all(r[k] == v for k, v in trazi.items())]
    nadjene.sort(key=lambda r: (r["vreme"], r["fajl"]), reverse=True)
    return {"ukupno": len(nadjene), "reci": nadjene[strana * po:(strana + 1) * po]}


@app.get("/api/tim/red", dependencies=[Depends(tim)])
def red_za_slusanje(ko: Literal[*SLUSAOCI]):
    polja = ["osoba", "fajl", "redni", "rec", "nacin", "od", "do", "glas", "sud", "cuje", "razlog", "beleska"]
    moji = [r for r in snimci() if r["slusa"] == ko]
    moji.sort(key=lambda r: (PO_REDU.index(r["stanje"]), r["osoba"], r["fajl"]))
    return [{k: r[k] for k in polja} for r in moji]


def jedna(osoba, fajl):
    o = sve["baza"].osobe.get(osoba)
    r = next((r for r in o["reci"] + o["runde"] if r["fajl"] == fajl), None) if o else None
    if not r:
        raise HTTPException(404, "Nema tog snimka")
    return o, r


@app.get("/api/tim/zvuk", dependencies=[Depends(tim)])
def pusti(osoba: str, fajl: str):
    jedna(osoba, fajl)
    return Response(sve["baza"].skladiste.citaj(f"{osoba}/{fajl}"), media_type="audio/wav", headers={"Cache-Control": "no-store"})


class Presuda(BaseModel):
    osoba: str
    fajl: str = Field(pattern="^reci/")
    ko: Literal[*SLUSAOCI]
    sud: Literal["dobro", "loše", "ne znam"]
    rec: Literal["", *dict.fromkeys(KOMANDE + DRUGE), NEPOZNATA] = ""
    razlog: Literal["", *RAZLOZI] = ""
    beleska: str = Field("", max_length=300)
    od: float = Field(ge=0)
    do: float


@app.post("/api/tim/presuda", dependencies=[Depends(tim)])
def presudi(p: Presuda):
    if (p.sud == "dobro") != bool(p.rec) or (p.sud == "loše") != bool(p.razlog):
        raise HTTPException(400, "Uz dobro ide reč, a uz loše razlog")
    baza, (o, r) = sve["baza"], jedna(p.osoba, p.fajl)
    novi_isecak = None
    if (p.od, p.do) != (r["od"], r["do"]):
        ceo = procitaj(baza.skladiste.citaj(f"{p.osoba}/runde/{redni_runde(p.fajl):03d}.wav"))
        if not p.od + 0.1 <= p.do <= len(ceo) / UCESTANOST:
            raise HTTPException(400, "Loše ivice")
        novi_isecak = u_wav(isecak(ceo, p.od, p.do))
    with baza.brava:
        if p.osoba not in baza.osobe:
            raise HTTPException(404, "Snimci su obrisani")
        if novi_isecak:
            baza.skladiste.upisi(f"{p.osoba}/{p.fajl}", novi_isecak)
            r.setdefault("secenje_masine", [r["od"], r["do"]])
            r["od"], r["do"] = p.od, p.do
        r.setdefault("presude", []).append({**p.model_dump(exclude={"osoba", "fajl"}), "kad": sada()})
        baza.sacuvaj(o)
    return {"prepoznato": r["prepoznato"], "stanje": r["stanje"]}


class Glas(BaseModel):
    osoba: str
    redni: int
    glas: int = Field(ge=1, le=4)


@app.post("/api/tim/glas", dependencies=[Depends(tim)])
def upisi_glas(g: Glas):
    o, runda = jedna(g.osoba, f"runde/{g.redni:03d}.wav")
    with sve["baza"].brava:
        runda["glas"] = g.glas
        sve["baza"].sacuvaj(o)
    return {"glas": g.glas}


@app.get("/api/tim/labele.csv", dependencies=[Depends(tim)])
def izvoz():
    f = io.StringIO()
    polja = [
        "govornik", "fajl", "trazena", "cuje", "sud", "razlog", "beleska", "ko", "kad", "stanje", "prepoznato", "ocena",
        "nacin", "takt", "od", "do", "uredjaj", "vreme",
    ]
    tabela = csv.DictWriter(f, polja, extrasaction="ignore")
    tabela.writeheader()
    for r in snimci():
        govornik = r["osoba"] if r["glas"] == 1 else f"{r['osoba']}-{r['glas']}"
        cuje = r["cuje"] if r["sud"] == "dobro" else ""
        tabela.writerow({**r, "govornik": govornik, "fajl": f"{r['osoba']}/{r['fajl']}", "trazena": r["rec"], "cuje": cuje})
    return Response(f.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=labele.csv"})


app.mount("/", StaticFiles(directory=OVDE.parent / "web", html=True))

if __name__ == "__main__":
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 4194)))
