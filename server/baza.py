import hashlib
import json
import threading
from concurrent.futures import ThreadPoolExecutor


def osoba_iz(kod):
    return hashlib.sha256(kod.encode()).hexdigest()[:16]


class Baza:
    def __init__(self, skladiste):
        self.skladiste = skladiste
        self.brava = threading.RLock()
        fajlovi = skladiste.spisak("/labele.json")
        with ThreadPoolExecutor(16) as radnici:
            sve = list(radnici.map(lambda f: json.loads(skladiste.citaj(f)), fajlovi))
        self.osobe = {o["id"]: o for o in sve}

    def sacuvaj(self, osoba):
        with self.brava:
            self.skladiste.upisi(f"{osoba['id']}/labele.json", json.dumps(osoba, ensure_ascii=False).encode())

    def nova(self, kod, podaci):
        osoba = {"id": osoba_iz(kod), **podaci, "runde": [], "reci": []}
        with self.brava:
            self.osobe[osoba["id"]] = osoba
        self.sacuvaj(osoba)
        return osoba

    def obrisi(self, id):
        with self.brava:
            self.skladiste.obrisi(id)
            del self.osobe[id]

    def reci(self):
        with self.brava:
            return [{"osoba": o["id"], "uredjaj": o["uredjaj"], "slusa": o.get("slusa", ""), **r} for o in self.osobe.values() for r in o["reci"]]
