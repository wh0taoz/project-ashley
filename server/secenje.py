import numpy as np
from scipy.signal import butter, sosfiltfilt

KORAK = 0.01
MREZA = 2


def jacina(zvuk, ucestanost):
    filtar = butter(2, [150, min(7000, ucestanost * 0.45)], "band", fs=ucestanost, output="sos")
    cist = sosfiltfilt(filtar, zvuk)
    n = int(ucestanost * KORAK)
    okviri = cist[: len(cist) // n * n].reshape(-1, n)
    nivo = np.sqrt((okviri**2).mean(1) + 1e-10)
    return np.convolve(nivo, np.hanning(7) / np.hanning(7).sum(), "same")


def govor(nivo):
    log = np.log(nivo)
    pod, vrh = np.percentile(log, 10), np.percentile(log, 97)
    return np.clip((log - pod - 0.7) / max(1.5, (vrh - pod - 0.7) / 2), 0, 1)


def nadji_granice(glas, vremena, takt):
    korak = KORAK * MREZA
    g = glas[: len(glas) // MREZA * MREZA].reshape(-1, MREZA).max(1)
    n = len(g)
    zbir = np.concatenate([[0], np.cumsum(g)]) * korak
    mesta = np.arange(n + 1)
    tisina = np.append(g, 0)
    duzine = np.diff(vremena)
    start = vremena[0] - takt * 0.2
    cena = 6 * tisina + 1.2 * ((mesta * korak - start) / takt) ** 2 + 5 * zbir / takt
    odakle = []
    for d in duzine:
        najmanje, najvise = int(d * 0.45 / korak), int(d * 1.7 / korak)
        nova, iz = np.full(n + 1, np.inf), np.zeros(n + 1, int)
        for k in range(najmanje, najvise + 1):
            if k > n:
                break
            rec = zbir[k:] - zbir[: n + 1 - k]
            c = cena[: n + 1 - k] + 2.5 * ((k * korak - d) / takt) ** 2 + 4 * np.maximum(0, 1 - rec / 0.09) + 6 * tisina[k:]
            bolje = c < nova[k:]
            nova[k:][bolje] = c[bolje]
            iz[k:][bolje] = mesta[: n + 1 - k][bolje]
        odakle.append(iz)
        cena = nova
    cena = cena + 5 * (zbir[-1] - zbir) / takt
    granice = [int(np.argmin(cena))]
    for iz in reversed(odakle):
        granice.append(int(iz[granice[-1]]))
    return [g * MREZA for g in reversed(granice)]


def iseci(zvuk, ucestanost, vremena, takt):
    nivo = jacina(zvuk, ucestanost)
    granice = nadji_granice(govor(nivo), np.array(vremena), takt)
    pod = np.percentile(nivo, 10)
    reci = []
    for a, b in zip(granice, granice[1:]):
        b = max(a + 1, min(b, len(nivo)))
        deo = nivo[a:b]
        glasno = np.flatnonzero(deo > max(pod * 1.8, deo.max() * 0.05)) if len(deo) else []
        x, y = (glasno[0], glasno[-1] + 1) if len(glasno) else (0, b - a)
        reci.append((max(a - 3, a + x - 16, 0) * KORAK, min(b + 3, a + y + 10, len(nivo)) * KORAK))
    return [(round(float(a), 3), round(float(b), 3)) for a, b in reci]
