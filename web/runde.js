export const KOMANDE = ['napred', 'nazad', 'levo', 'desno', 'stop']
export const DRUGE = ['kuća', 'voda', 'sutra', 'plavo', 'prozor', 'hleb', 'mačka', 'telefon', 'dobro', 'ponedeljak', 'lepo', 'leto', 'tesno', 'deset', 'stub', 'zapad', 'napravi', 'nared']
const POSLEDNJE = ['stefan', 'larper']
const DUGO = { napred: 'napreeed', nazad: 'nazaaad', levo: 'leeevo', desno: 'deeesno', stop: 'stooop' }

export const DELOVI = [
  { ime: 'Normalno', poruka: 'Čitaj naglas, u ritmu', tempo: [70, 74, 78], nacini: ['normalno'] },
  { ime: 'Brže', natpis: ['SAD', 'MALO', 'BRŽE'], tempo: [94, 100, 106, 112], nacini: ['brzo'] },
  { ime: 'Dugo i kratko', natpis: ['DUUUGO', 'PA', 'KRATKO'], poruka: 'Duga pločica, duga reč', tempo: [82, 84, 86, 88], duzine: [[2, 1, 1, 1, 2, 1], [1, 1, 2, 2, 1, 1], [2, 2, 1, 1, 2], [1, 2, 1, 2, 2]] },
  { ime: 'Tiho i glasno', natpis: ['TIHO', 'PA', 'GLASNO'], poruka: 'Mala slova tiho, velika glasno', tempo: [78, 82, 86], nacini: ['tiho', 'glasno'] },
  { ime: 'Druge reči', natpis: ['ZBUNI JE', 'DRUGIM', 'REČIMA'], poruka: 'Ove samo pročitaj, polako', tempo: [82, 84, 86, 88], druge: 4, duzine: Array(4).fill([2, 2, 2, 2]) },
]

const promesaj = niz => niz.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])

function natpis(rec, nacin) {
  if (nacin === 'dugo') return DUGO[rec].toUpperCase()
  if (nacin === 'tiho') return rec
  return rec.toUpperCase() + (nacin === 'glasno' ? '!' : '')
}

export function napraviRunde() {
  const broj = Object.fromEntries(KOMANDE.map(k => [k, Math.random()]))
  const druge = promesaj(DRUGE)
  function sledeca(red) {
    const moze = KOMANDE.filter(k => k !== red.at(-1)).sort((a, b) => broj[a] - broj[b])
    const rec = moze[Math.floor(Math.random() * 2)]
    broj[rec]++
    return rec
  }
  const runde = DELOVI.flatMap((d, deo) => d.tempo.map((tempo, i) => {
    const druga = i < (d.druge ?? 0)
    const duzine = d.duzine?.[i] ?? Array(8).fill(1)
    const reci = []
    let pocetak = 0
    const ploce = duzine.map((duzina, k) => {
      const rec = druga ? druge.pop() : sledeca(reci)
      reci.push(rec)
      let nacin = 'normalno'
      if (duzina === 2 && !druga) nacin = 'dugo'
      else if (d.duzine && !druga) nacin = 'kratko'
      else if (d.nacini) nacin = d.nacini[(k + i) % d.nacini.length]
      const p = { rec, natpis: natpis(rec, nacin), nacin, duzina, pocetak, znak: druga ? null : rec, boja: druga ? 5 : KOMANDE.indexOf(rec) }
      pocetak += duzina
      return p
    })
    return { deo, prva: i === 0, takt: 60 / tempo, poruka: i ? '' : d.poruka ?? '', ploce }
  }))
  const kraj = runde.at(-1).ploce.slice(-POSLEDNJE.length)
  POSLEDNJE.forEach((rec, i) => Object.assign(kraj[i], { rec, natpis: natpis(rec, 'normalno') }))
  return runde
}
