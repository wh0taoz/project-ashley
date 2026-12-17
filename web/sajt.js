import { otvoriMikrofon } from './mikrofon.js'
import { napraviMuziku } from './muzika.js'
import { Dosta, napraviRitam } from './ritam.js'

const dole = document.getElementById('dole')
const ekran = ime => document.getElementById(ime)
const pauza = s => new Promise(x => setTimeout(x, s * 1000))
const uredjaj = matchMedia('(pointer: coarse)').matches ? 'telefon' : 'komp'
const uAplikaciji = /Instagram|FBAN|FBAV|Messenger|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent)
const PRAZNO = { runda: 0, poeni: 0, niz: 0, najduzi: 0, razumela: 0, poslato: 0 }

let scena, mikrofon, ritam, neCuva = false
let stanje = procitaj()

function procitaj() {
  try {
    const s = JSON.parse(localStorage.ashley)
    return s?.kod ? { ...PRAZNO, rekord: 0, glas: 0.06, ...s, niz: 0 } : null
  } catch {
    return null
  }
}

function sacuvaj() {
  localStorage.ashley = JSON.stringify(stanje)
}

async function server(adresa, opcije) {
  const o = await fetch(adresa, opcije)
  if (!o.ok) throw new Error((await o.json().catch(() => ({}))).detail ?? o.status)
  return o.json()
}

async function posalji(snimak, opis) {
  const adresa = '/api/runda?' + new URLSearchParams({ kod: stanje.kod, ...opis })
  for (let i = 0; i < 4; i++) {
    try {
      const o = await server(adresa, { method: 'POST', body: snimak })
      neCuva = false
      return o
    } catch {
      await pauza(1 + i * 2)
    }
  }
  neCuva = true
  if (document.body.classList.contains('igra')) ritam.prekini()
  return null
}

function prikazi(html, radnje = {}) {
  dole.innerHTML = html
  for (const id in radnje) dole.querySelector('#' + id).onclick = radnje[id]
  scena.osvezi()
}

function ozivi(e, klasa) {
  e.classList.remove(klasa)
  void e.offsetWidth
  e.classList.add(klasa)
}

const broj = n => n.toLocaleString('sr-Latn-RS')
const prikaz = {
  poeni(n, niz) {
    ekran('poeni').textContent = broj(n)
    ekran('niz').textContent = niz > 3 ? `${niz} u nizu` : ''
    if (niz && niz % 8 === 0) ozivi(ekran('niz'), 'skok')
  },
  poruka(tekst) {
    const p = ekran('poruka')
    if (tekst) p.textContent = tekst
    p.classList.toggle('vidi', Boolean(tekst))
  },
  deo(ime) { ekran('citac').textContent = ime },
  razumela(n, od) {
    ekran('razumela').textContent = `Razumela ${n} od ${od}`
    ozivi(ekran('razumela'), 'mig')
  },
}

function crtajGlas() {
  const visine = Array(6).fill(0)
  setInterval(() => {
    const crte = document.querySelectorAll('#glas i')
    if (!crte.length || !mikrofon) return
    visine.unshift(Math.min(1, Math.max(0, mikrofon.nivo - 0.004) * 8) ** 0.6)
    visine.pop()
    crte.forEach((c, i) => { c.style.height = 4 + 34 * visine[Math.floor(Math.abs(i - 5.5))] + 'px' })
  }, 50)
}

async function podeli() {
  const text = stanje.rekord ? `Ashley je stigla kući sa ${broj(stanje.rekord)} poena. Ajde ti.` : 'Ashley se izgubila. Vodi je kući svojim glasom.'
  const podaci = { title: 'Ashley', text, url: location.origin + location.pathname }
  try {
    if (navigator.share) return await navigator.share(podaci)
    await navigator.clipboard.writeText(`${text} ${podaci.url}`)
    dole.querySelector('#podeli').textContent = 'Kopirano'
  } catch {}
}

async function obrisi() {
  if (!confirm('Da obrišemo sve tvoje snimke? Ovo ne može da se vrati.')) return
  try {
    await server('/api/osoba?' + new URLSearchParams({ kod: stanje.kod }), { method: 'DELETE' })
    localStorage.removeItem('ashley')
    location.reload()
  } catch {
    alert('Nije uspelo. Probaj ponovo za koji minut.')
  }
}

function greska(naslov, opis, dugme, radnja) {
  prikazi(`<p class="vazno">${naslov}</p><p class="sitno">${opis}</p><button class="dugme" id="opet">${dugme}</button>`, { opet: radnja })
}

async function kopirajLink() {
  await navigator.clipboard?.writeText(location.href).catch(() => {})
  dole.querySelector('#opet').textContent = 'Link je kopiran'
}

const kodZaBrisanje = () => `<p class="sitno">Tvoj kod za brisanje: <b style="white-space:nowrap">${stanje.kod}</b> <button class="veza" id="obrisi">Obriši moje snimke</button></p>`

async function igraj() {
  document.body.classList.add('igra')
  prikazi('')
  prikaz.poeni(stanje.poeni, 0)
  try {
    await ritam.igraj()
    kraj()
  } catch (e) {
    if (!(e instanceof Dosta)) throw e
    sacuvaj()
    document.body.classList.remove('igra')
    prikazi(`<p class="vazno">Pauza</p><p class="sitno">${neCuva ? 'Tvoj glas trenutno ne stiže do nas. Proveri internet, pa nastavi.' : 'Ashley te čeka baš ovde.'}</p><button class="dugme" id="nastavi">Nastavi</button>${kodZaBrisanje()}`, { nastavi, obrisi })
  }
}

async function nastavi() {
  await mikrofon.probudi().catch(() => {})
  return igraj()
}

function kraj() {
  const tacno = stanje.poslato ? Math.round((stanje.razumela / stanje.poslato) * 100) : null
  const novi = stanje.poeni > stanje.rekord
  stanje.rekord = Math.max(stanje.rekord, stanje.poeni)
  const { poeni, najduzi } = stanje
  Object.assign(stanje, PRAZNO)
  sacuvaj()
  document.body.classList.remove('igra')
  prikazi(`<p class="vazno">Ashley je kod kuće</p><p class="ogromno">${broj(poeni)}</p><p class="sitno">${novi ? 'Tvoj rekord. ' : ''}Najduži niz: ${najduzi}${tacno === null ? '' : `. Razumela te je ${tacno}%`}</p><button class="dugme" id="podeli">Izazovi drugara</button><button class="veza" id="ponovo">Igraj ponovo</button>`, { podeli, ponovo: () => location.reload() })
}

async function kreni() {
  const dugme = dole.querySelector('button')
  dugme.disabled = true
  try {
    mikrofon ??= await otvoriMikrofon()
  } catch {
    if (uAplikaciji || !navigator.mediaDevices) return greska('Ovde mikrofon ne radi', 'Otvori ovaj link u Safariju ili Chrome-u.', 'Kopiraj link', kopirajLink)
    return greska('Ashley te i dalje ne čuje', 'Dozvoli mikrofon u podešavanjima pregledača, pa probaj ponovo.', 'Probaj ponovo', kreni)
  }
  try {
    if (!stanje) {
      const { kod } = await server('/api/osoba?' + new URLSearchParams({ pristanak: true, uredjaj }), { method: 'POST' })
      stanje = { ...PRAZNO, kod, rekord: 0, glas: 0.06 }
      sacuvaj()
    }
  } catch {
    return greska('Veza ne radi', 'Server se ne javlja.', 'Probaj ponovo', kreni)
  }
  navigator.wakeLock?.request('screen').catch(() => {})
  document.addEventListener('visibilitychange', () => document.hidden ? ritam.prekini() : mikrofon.probudi().catch(() => {}))
  ritam = napraviRitam({ scena, mikrofon, muzika: napraviMuziku(mikrofon.zvuk), posalji, stanje, sacuvaj, prikaz })
  if (location.hostname === 'localhost') window.ashley = { scena, ritam, mikrofon, stanje }
  await igraj()
}

function pocetak() {
  scena.pocetak()
  if (stanje?.runda) {
    return prikazi(`<p class="vazno">Ashley te je čekala</p><button class="dugme" id="kreni">Nastavi</button><p class="sitno">Tvoj glas se snima dok igraš. <button class="veza" id="obrisi">Obriši snimke</button></p>`, { kreni, obrisi })
  }
  prikazi(`<button class="dugme" id="kreni">Dozvoli mikrofon</button><p class="sitno">Vodiš je kući glasom. Klikom pristaješ da te snimamo dok igraš. Snimci služe samo za treniranje našeg modela i možeš da ih obrišeš kad god hoćeš.</p>`, { kreni })
}

async function proveriKod() {
  if (!stanje) return
  const o = await fetch('/api/osoba?' + new URLSearchParams({ kod: stanje.kod })).catch(() => null)
  if (o?.status !== 404) return
  localStorage.removeItem('ashley')
  stanje = null
}

async function napredak(k) {
  ekran('ucitavanje').style.setProperty('--k', k)
  await new Promise(x => requestAnimationFrame(() => setTimeout(x)))
}

ekran('kraj').onclick = () => ritam?.prekini()
const { napraviScenu } = await import('./scena.js')
await napredak(0.15)
scena = await napraviScenu(document.body, napredak)
await proveriKod()
pocetak()
crtajGlas()
document.body.classList.add('spremno')
