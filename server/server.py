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

import numpy as np
import uvicorn
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from baza import Baza, osoba_iz
from secenje import iseci, po_plocicama
from skladiste import napravi
from whisper_sr import Whisper, najbolja

KOMANDE = ["napred", "nazad", "levo", "desno", "stop"]
SLICNE = ["tesno", "stub", "napravi", "nared", "leto", "lepo"]
DRUGE = ["kuća", "voda", "sutra", "plavo", "prozor", "hleb", "mačka", "telefon", "dobro", "ponedeljak", "lepo", "leto", "tesno", "deset", "stub", "zapad", "napravi", "nared", "stefan", "larper"]
NACINI = ["normalno", "brzo", "dugo", "kratko", "tiho", "glasno"]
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
        if not any(r["stanje"] in ("ručno", "baceno") for r in reci):
            for fajl, bajtovi in fajlovi.items():
                baza.skladiste.upisi(f"{osoba['id']}/{fajl}", bajtovi)
            for r, nova in zip(reci, nove):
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
def strana(zahtev: Request):
    return FileResponse(OVDE / ("snimci.html" if prijavljen(zahtev) else "ulaz.html"), headers={"Cache-Control": "no-store"})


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


@app.get("/api/tim/pregled", dependencies=[Depends(tim)])
def pregled():
    reci = sve["baza"].reci()
    broj = lambda polje: dict(Counter(r[polje] for r in reci))
    grupa = lambda r: r["rec"] if r["rec"] in KOMANDE else "druge reči"
    po_reci = {k: dict(Counter(r["stanje"] for r in reci if grupa(r) == k)) for k in KOMANDE + ["druge reči"]}
    osobe = [{
        "id": o["id"], "uredjaj": o["uredjaj"], "pristanak": o["pristanak"], "runde": len(o["runde"]), "reci": len(o["reci"]),
        "sumnjivo": sum(r["stanje"] == "sumnjivo" for r in o["reci"]),
    } for o in sve["baza"].osobe.values()]
    return {
        "ukupno": len(reci), "minuta": round(sum(r["do"] - r["od"] for r in reci) / 60, 1), "stanja": broj("stanje"),
        "nacini": {n: broj("nacin").get(n, 0) for n in NACINI}, "po_reci": po_reci, "osobe": sorted(osobe, key=lambda o: o["pristanak"], reverse=True),
    }


@app.get("/api/tim/reci", dependencies=[Depends(tim)])
def spisak(rec: str = "", stanje: str = "", nacin: str = "", osoba: str = "", strana: int = Query(0, ge=0), po: int = Query(50, ge=1, le=200)):
    if rec == "druge":
        uslov = lambda r: r["rec"] in DRUGE
    else:
        uslov = lambda r: not rec or r["rec"] == rec
    trazi = {k: v for k, v in {"stanje": stanje, "nacin": nacin, "osoba": osoba}.items() if v}
    nadjene = [r for r in sve["baza"].reci() if uslov(r) and all(r[k] == v for k, v in trazi.items())]
    nadjene.sort(key=lambda r: (r["vreme"], r["fajl"]), reverse=True)
    return {"ukupno": len(nadjene), "reci": nadjene[strana * po:(strana + 1) * po]}


def jedna(osoba, fajl):
    o = sve["baza"].osobe.get(osoba)
    r = next((r for r in o["reci"] if r["fajl"] == fajl), None) if o else None
    if not r:
        raise HTTPException(404, "Nema tog snimka")
    return o, r


@app.get("/api/tim/zvuk", dependencies=[Depends(tim)])
def pusti(osoba: str, fajl: str):
    jedna(osoba, fajl)
    return Response(sve["baza"].skladiste.citaj(f"{osoba}/{fajl}"), media_type="audio/wav")


@app.post("/api/tim/presuda", dependencies=[Depends(tim)])
def presudi(osoba: str, fajl: str, rec: str):
    if rec not in KOMANDE + DRUGE + ["baci"]:
        raise HTTPException(400, "Nepoznata reč")
    o, r = jedna(osoba, fajl)
    with sve["baza"].brava:
        r["stanje"] = "baceno" if rec == "baci" else "ručno"
        if rec != "baci":
            r["rec"] = rec
        sve["baza"].sacuvaj(o)
    return r


@app.get("/api/tim/labele.csv", dependencies=[Depends(tim)])
def izvoz():
    f = io.StringIO()
    polja = ["osoba", "fajl", "rec", "stanje", "nacin", "takt", "uredjaj", "prepoznato", "ocena", "vreme"]
    tabela = csv.DictWriter(f, polja, extrasaction="ignore")
    tabela.writeheader()
    tabela.writerows({**r, "fajl": f"{r['osoba']}/{r['fajl']}"} for r in sve["baza"].reci() if r["stanje"] not in ("baceno", "preskočeno"))
    return Response(f.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=labele.csv"})


app.mount("/", StaticFiles(directory=OVDE.parent / "web", html=True))

if __name__ == "__main__":
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 4194)))
