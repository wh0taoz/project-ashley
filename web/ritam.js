import { DELOVI, napraviRunde } from './runde.js'

const ULAZ = 0.04
const PAD = 8.5
const NAJAVA = 8
const VOZNJA = 4
const ODBROJ = 4
const RANIJE = 0.5
const TISINA = 0.1
const PRE = 0.95

const NE_CUJE = 'Ne razumem te. Priđi bliže i čitaj glasnije'

export class Dosta extends Error {}

export function napraviRitam({ scena, mikrofon, muzika, posalji, stanje, sacuvaj, prikaz }) {
  const { zvuk } = mikrofon
  const runde = napraviRunde()
  const slanja = []
  let kasni = 0, cekaci = [], tekuca = null, dosta = false, nivo = 0, tihi = [], tisina = 1, meta = 0, neCuje = false
  let prag = 0.006

  const sat = () => zvuk.currentTime - kasni

  function izmeriKasnjenje() {
    const novo = Math.min(0.35, zvuk.outputLatency || zvuk.baseLatency || 0.02)
    if (Math.abs(novo - kasni) > 0.02) kasni = novo
  }

  function doTrenutka(t) {
    if (dosta) return Promise.reject(new Dosta())
    return new Promise((gotovo, odbij) => cekaci.push({ t, gotovo, odbij }))
  }

  const VREDI = { nista: 0, dobro: 60, odlicno: 100 }

  function pogodak(r, i, ocena) {
    const pre = r.ocene[i]
    r.ocene[i] = ocena
    if (ocena === 'nista') stanje.niz = 0
    else if (!pre) {
      stanje.niz++
      stanje.najduzi = Math.max(stanje.najduzi, stanje.niz)
    }
    stanje.poeni += (VREDI[ocena] - (pre ? VREDI[pre] : 0)) * Math.min(5, 1 + Math.floor(stanje.niz / 8))
    scena.pogodak(i, ocena)
    scena.niz(stanje.niz)
    prikaz.poeni(stanje.poeni, stanje.niz)
  }

  function kako(r, i, b, jako) {
    const { nacin, pocetak } = r.ploce[i]
    const m = r.mere[i]
    m.vrh = Math.max(m.vrh, jako)
    m.glasnih++
    if (nacin === 'dugo') return m.glasnih * r.blok >= r.takt * 0.85
    if (nacin === 'glasno') return m.vrh > stanje.glas * 1.5
    if (nacin === 'tiho') return false
    return b - pocetak < 0.5
  }

  mikrofon.naSvakiBlok(blok => {
    nivo = blok.nivo
    const r = tekuca
    if (!r) return
    r.blok = blok.traje
    const b = (blok.t - kasni - ULAZ - r.t0) / r.takt
    if (b < -0.5 || b > PAD) return
    tihi.push(blok.nivo)
    if (tihi.length > 900) tihi.shift()
    if (tihi.length % 20 === 0) {
      const pod = [...tihi].sort((x, y) => x - y)[Math.floor(tihi.length * 0.12)]
      prag = Math.max(0.004, pod * 2.4)
    }
    if (blok.nivo < prag) {
      tisina += blok.traje
      return
    }
    const na = ranije => r.ploce.findLastIndex(p => b >= p.pocetak - ranije)
    const sad = na(0.12)
    if (tisina >= TISINA) meta = r.ocene[sad] || sad < 0 ? na(RANIJE) : sad
    tisina = 0
    const i = Math.max(meta, sad)
    if (i < 0) return
    const { nacin } = r.ploce[i]
    if (blok.nivo > prag * 2 && nacin !== 'tiho' && nacin !== 'glasno') stanje.glas += (blok.nivo - stanje.glas) * 0.02
    if (r.ocene[i] === 'odlicno' || r.ocene[i] === 'nista') return
    const odlicno = kako(r, i, b, blok.nivo)
    if (odlicno) pogodak(r, i, 'odlicno')
    else if (!r.ocene[i]) pogodak(r, i, 'dobro')
  })

  scena.svakogKadra(() => {
    const s = sat()
    const glasno = Math.max(0, nivo - prag * 0.6) / (stanje.glas * 2.5)
    scena.glas(tekuca && s > tekuca.t0 - 0.3 ? Math.min(1, glasno) : 0)
    if (tekuca) {
      const r = tekuca, b = (s - r.t0) / r.takt
      r.ploce.forEach((p, i) => {
        if (b < p.pocetak + p.duzina + 0.02) return
        if (!r.ocene[i]) pogodak(r, i, 'nista')
        if (p.nacin === 'tiho' && r.ocene[i] === 'dobro' && r.mere[i].vrh < stanje.glas) pogodak(r, i, 'odlicno')
      })
    }
    const spremni = cekaci.filter(c => s >= c.t)
    if (!spremni.length) return
    cekaci = cekaci.filter(c => s < c.t)
    spremni.forEach(c => c.gotovo())
  })

  function upozori() {
    neCuje = true
    if (tekuca && sat() < tekuca.t0 - 1.5 * tekuca.takt) prikaz.poruka(NE_CUJE)
  }

  async function snimi(r) {
    const od = r.t0 - PRE * r.takt + kasni + ULAZ, dokle = r.t0 + (PAD - 0.05) * r.takt + kasni + ULAZ
    const s = await mikrofon.uzmi(od, dokle)
    if (!s) return
    const glasni = r.ocene.filter(o => o !== 'nista').length
    if (!glasni) return upozori()
    const o = await posalji(s.wav, {
      rec: r.ploce.map(p => p.rec), nacin: r.ploce.map(p => p.nacin), pocetak: r.ploce.map(p => p.pocetak), deo: r.deo, broj: r.broj,
      takt: r.takt.toFixed(4), prvi: (r.t0 + kasni + ULAZ - s.pocetak).toFixed(4),
    })
    if (!o || o.razumela === null) return
    if (!o.razumela) upozori()
    stanje.razumela += o.razumela
    stanje.poslato += r.ploce.length
    prikaz.razumela(o.razumela, r.ploce.length)
  }

  function pripremi(broj, pocetak, nastavlja) {
    const r = { ...runde[broj], broj, pocetak, ocene: [], mere: runde[broj].ploce.map(() => ({ vrh: 0, glasnih: 0 })), blok: 0.02 }
    r.najava = r.prva && nastavlja
    r.voznja = !r.prva && nastavlja
    r.start = pocetak + (r.najava ? NAJAVA * r.takt : 0)
    r.t0 = r.start + (ODBROJ + (r.voznja ? VOZNJA : 0)) * r.takt
    if (r.najava) muzika.uvod(r.deo, pocetak, r.takt)
    muzika.runda(r.deo, broj, r.start, r.t0, r.takt)
    return r
  }

  async function odigraj(r) {
    if (r.najava) {
      await doTrenutka(r.pocetak)
      tekuca = null
      scena.deo(r.deo, false)
      scena.najava(true)
      scena.pise(DELOVI[r.deo].natpis)
      prikaz.deo(DELOVI[r.deo].ime)
      await doTrenutka(r.start - 0.5 * r.takt)
      scena.pise([])
      scena.najava(false)
      prikaz.deo('')
    } else if (!r.voznja) scena.deo(r.deo, true)
    scena.runda({ ploce: r.ploce, t0: r.t0, takt: r.takt, sat, voznja: r.voznja, napredak: r.broj / runde.length })
    prikaz.poruka(neCuje ? NE_CUJE : r.poruka)
    neCuje = false
    tisina = 1
    meta = -1
    tekuca = r
    await doTrenutka(r.t0 - 0.6 * r.takt)
    prikaz.poruka('')
    const kraj = r.t0 + PAD * r.takt
    const sledeca = r.broj + 1 < runde.length ? pripremi(r.broj + 1, kraj, true) : null
    if (!sledeca) muzika.kraj(r.deo, kraj)
    await doTrenutka(kraj - 0.12)
    stanje.runda = r.broj + 1
    sacuvaj()
    setTimeout(() => slanja.push(snimi(r).catch(() => {})), 250)
    if (!sledeca) await doTrenutka(kraj)
    return sledeca
  }

  return {
    sat,
    runde,
    get broj() { return runde.length },
    get tekuca() { return tekuca },
    prekini() {
      dosta = true
      muzika.ugasi()
      cekaci.forEach(c => c.odbij(new Dosta()))
      cekaci = []
    },
    async igraj() {
      dosta = false
      izmeriKasnjenje()
      let r = pripremi(stanje.runda, zvuk.currentTime + 0.1, false)
      while (r) {
        izmeriKasnjenje()
        r = await odigraj(r)
      }
      tekuca = null
      scena.kraj()
      await Promise.race([Promise.allSettled(slanja), new Promise(x => setTimeout(x, 6000))])
    },
  }
}
