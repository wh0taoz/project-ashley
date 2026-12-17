import numpy as np
from scipy.signal import butter, find_peaks, sosfiltfilt

KORAK = 0.01
DNO = -13
PRAG = -8
OKO = 0.1
NAJDUZA = 1.6
RUPA = 0.2
SPOJ = 0.08
RASPON = 5
DOZVOLJEN_PAD = 4


def jacina(zvuk, ucestanost):
    filtar = butter(2, [150, min(7000, ucestanost * 0.45)], "band", fs=ucestanost, output="sos")
    cist = sosfiltfilt(filtar, zvuk)
    n = int(ucestanost * KORAK)
    okviri = cist[: len(cist) // n * n].reshape(-1, n)
    nivo = np.sqrt((okviri**2).mean(1) + 1e-10)
    return np.convolve(nivo, np.hanning(7) / np.hanning(7).sum(), "same")


def nadji_glasove(zvuk, ucestanost):
    log = np.log(jacina(zvuk, ucestanost))
    vrh = np.percentile(log, 97)
    pod = max(np.percentile(log, 8), vrh - RASPON)
    glasno = np.append(log > pod + max(0.7, 0.18 * (vrh - pod)), False)
    udoline = set(find_peaks(-log, prominence=0.5)[0])
    glasovi, od = [], None
    for i, g in enumerate(glasno):
        if od is not None and (not g or i in udoline):
            if i - od >= 4:
                glasovi.append((od * KORAK, i * KORAK))
            od = None
        if g and od is None:
            od = i
    return glasovi


def nadji_mesta(glasovi):
    mesta = []
    for i, (od, _) in enumerate(glasovi):
        for j in range(i, min(i + 5, len(glasovi))):
            if j > i and glasovi[j][0] - glasovi[j - 1][1] > RUPA or glasovi[j][1] - od > NAJDUZA:
                break
            if glasovi[j][1] - od >= 0.12:
                mesta.append((i, j))
    return mesta


def dodeli(glasovi, mesta, ocene, vremena, takt):
    n, m = len(glasovi), len(vremena)
    najbolje = np.full((m + 1, n + 1), -np.inf)
    najbolje[0] = 0
    odakle = {}
    od_glasa = [[(q, j) for q, (i, j) in enumerate(mesta) if i == a] for a in range(n)]

    def probaj(k, a, vrednost, iz):
        if vrednost > najbolje[k, a]:
            najbolje[k, a], odakle[k, a] = vrednost, iz

    for k in range(m + 1):
        for a in range(n + 1):
            v = najbolje[k, a]
            if a < n:
                probaj(k, a + 1, v, (k, a, None))
            if k == m:
                continue
            probaj(k + 1, a, v, (k, a, None))
            for q, j in od_glasa[a] if a < n else []:
                svoja, tudja = ocene[q, k]
                pomeraj = max(0, abs(glasovi[a][0] - vremena[k]) / takt - 0.35)
                dobit = max(svoja, DNO) - DNO - 0.6 * max(0, tudja - svoja) - 1.5 * pomeraj**2
                if dobit > 0:
                    probaj(k + 1, j + 1, v + dobit, (k, a, q))
    izbor, k, a = [None] * m, m, n
    while k or a:
        if (k, a) not in odakle:
            break
        k2, a2, q = odakle[k, a]
        if q is not None:
            izbor[k2] = q
        k, a = k2, a2
    return izbor


def prosiri(izbor, glasovi, mesta, ocene):
    izbor = list(izbor)
    indeks = {m: q for q, m in enumerate(mesta)}
    prve = {k: ocene[q, k, 0] for k, q in enumerate(izbor) if q is not None}
    sigurne = [k for k in prve if prve[k] > max(ocene[izbor[k], k, 1], PRAG)]
    while True:
        zauzeti = {a for k in sigurne for a in range(mesta[izbor[k]][0], mesta[izbor[k]][1] + 1)}
        najbolji = None
        for k in sigurne:
            i, j = mesta[izbor[k]]
            for novo, a, rupa in (
                ((i - 1, j), i - 1, i and glasovi[i][0] - glasovi[i - 1][1]),
                ((i, j + 1), j + 1, j + 1 < len(glasovi) and glasovi[j + 1][0] - glasovi[j][1]),
            ):
                q = indeks.get(novo)
                if q is None or a in zauzeti or rupa > SPOJ:
                    continue
                svoja, tudja = ocene[q, k]
                pad = prve[k] - svoja
                if pad < DOZVOLJEN_PAD and svoja > max(tudja, PRAG) and (najbolji is None or pad < najbolji[0]):
                    najbolji = pad, k, q
        if najbolji is None:
            return izbor
        _, k, izbor[k] = najbolji
        od, dokle = mesta[izbor[k]]
        for d, q in enumerate(izbor):
            if d != k and q is not None and mesta[q][0] <= dokle and mesta[q][1] >= od:
                izbor[d] = None


def ivice(izbor, glasovi, mesta, vremena, traje):
    reci = [(glasovi[mesta[q][0]][0], glasovi[mesta[q][1]][1]) if q is not None else None for q in izbor]
    isecci = []
    for k, rec in enumerate(reci):
        levo = max([r[1] for r in reci[:k] if r], default=0)
        desno = min([r[0] for r in reci[k + 1:] if r], default=traje)
        od, dokle = (rec[0] - OKO, rec[1] + OKO) if rec else (vremena[k] - OKO, vremena[k + 1])
        od, dokle = max(od, levo, 0), min(dokle, desno, traje)
        if dokle - od < 0.1:
            od = min(max(0, vremena[k]), traje - 0.1)
            dokle = od + 0.1
        isecci.append((round(float(od), 3), round(float(dokle), 3)))
    return isecci


def presecena(od, dokle, glasovi):
    return any(a < dokle - KORAK < b - 0.12 or a + 0.12 < od + KORAK < b for a, b in glasovi)


def po_plocicama(vremena, traje):
    return ivice([None] * (len(vremena) - 1), [], [], vremena, traje)


def iseci(zvuk, ucestanost, vremena, takt, oceni):
    traje = len(zvuk) / ucestanost
    glasovi = nadji_glasove(zvuk, ucestanost)
    mesta = nadji_mesta(glasovi)
    if not mesta:
        return [(*i, False, False) for i in po_plocicama(vremena, traje)]
    ocene = oceni([(max(0, glasovi[i][0] - OKO), min(traje, glasovi[j][1] + OKO)) for i, j in mesta])
    izbor = prosiri(dodeli(glasovi, mesta, ocene, vremena[:-1], takt), glasovi, mesta, ocene)
    isecci = ivice(izbor, glasovi, mesta, vremena, traje)
    return [(od, dokle, q is not None, presecena(od, dokle, glasovi)) for (od, dokle), q in zip(isecci, izbor)]
