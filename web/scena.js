import * as T from 'three'
import { napraviRobota } from './robot/robot.js'
import { napraviTablu } from './teksture.js'
import { postoljeTable } from './predmeti.js'
import { napraviPloce } from './plocice.js'
import { napraviPredeo } from './predeo.js'
import { napraviStanice } from './stanice.js'
import { napraviVarnice } from './varnice.js'

const { min, max, abs, floor, sin, cos, PI, exp } = Math
const ceo = x => max(0, min(1, x))
const meko = x => ceo(x) ** 2 * (3 - 2 * ceo(x))
const izmedju = T.MathUtils.lerp
const sad = () => performance.now() * 0.001
const otkucaj = (r, t) => {
  const b = (t - r.t0) / r.takt
  const i = Math.round(b * 2) / 2
  return abs(i - b) < 1e-9 ? i : b
}
const naslov = ['ASHLEY', 'SE', 'IZGUBILA']
const font = '"Barlow Semi Condensed", sans-serif'

function odraz(crtac) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d'),
    q = g.createLinearGradient(0, 0, 0, 256)
  for (const [p, b] of [
    [0, '#87bbd7'],
    [0.33, '#b8e0f5'],
    [0.47, '#ffe5be'],
    [0.5, '#734932'],
    [0.58, '#422f26'],
    [1, '#cc8e53'],
  ])
    q.addColorStop(p, b)
  g.fillStyle = q
  g.fillRect(0, 0, 512, 256)
  for (const x of [20, 185, 315, 438]) {
    g.fillStyle = '#13262d'
    g.fillRect(x, 63, 51, 96)
    g.fillStyle = '#fff7d1'
    g.fillRect(x + 52, 57, 11, 80)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  const generator = new T.PMREMGenerator(crtac)
  const mapa = generator.fromEquirectangular(t)
  generator.dispose()
  t.dispose()
  return mapa.texture
}

function prilagodi(crtac, kamera, ploce) {
  const nivoi = [2, 1.5, 1.25, 1, 0.84]
  let kvalitet = matchMedia('(pointer: coarse)').matches ? 1 : 0
  let proslo = 0,
    zbir = 0,
    n = 0,
    dosta = false,
    pre = 0
  function osvezi() {
    kamera.aspect = innerWidth / innerHeight
    crtac.setPixelRatio(min(devicePixelRatio, nivoi[kvalitet]))
    crtac.setSize(innerWidth, innerHeight)
    ploce.osvezi(kamera.aspect)
  }
  function meri(dt) {
    if (document.hidden || dosta || dt > 0.2 || !dt) return
    zbir += dt
    if (++n < 75) return
    const kadar = zbir / n
    zbir = n = 0
    if (proslo && kadar > proslo * 0.88) {
      kvalitet = pre
      dosta = true
    } else if (kadar > 0.024 && kvalitet < 4) {
      pre = kvalitet
      proslo = kadar
      do kvalitet++
      while (kvalitet < 4 && nivoi[kvalitet] >= devicePixelRatio)
    } else {
      proslo = 0
      return
    }
    osvezi()
  }
  osvezi()
  addEventListener('resize', osvezi)
  return {
    osvezi,
    meri,
    get kvalitet() {
      return kvalitet
    },
  }
}

function pokret(s, robot, kamera, tabla) {
  const a = kamera.aspect,
    telefon = a < 0.9,
    m = s.mirno
  const d = s.voznja ? s.odjek : 4
  const u = ceo(d / 4)
  const brzina = (s.brzina = meko((d - 0.32) / 0.83) * (1 - meko((d - 2.68) / 1.23)))
  const okret = meko((d - 0.29) / 0.95) - meko((d - 2.68) / 1.2)
  s.put = 32 * meko((d - 0.56) / 2.97)
  const ploca = s.izvodi ? s.ploce[s.i] : null
  const rec = ploca?.znak ? ploca.rec : ''
  const kratko = ploca?.nacin === 'kratko' || ploca?.nacin === 'brzo'
  const dugo = ploca?.nacin === 'dugo'
  const zbunjena = ploca?.znak === null
  let broj = 1
  for (let j = s.i - 1; j >= 0 && rec && s.ploce[j].rec === rec; j--) broj++
  const snaga = (s.sapat ? 0.34 : s.vika ? 1.34 : 1) * min(s.vika ? 1.05 : 1.36, 1 + (broj - 1) * 0.14)
  const levo = rec === 'levo' ? -1 : rec === 'desno' ? 1 : 0
  const napred = rec === 'napred' ? 1 : rec === 'nazad' ? -1 : 0
  const f = kratko ? ceo(s.f * (ploca.nacin === 'kratko' ? 1.82 : 1.46)) : s.f
  const skok = dugo ? meko(f / 0.39) * (1 - meko((f - 0.57) / 0.43)) : meko(f * 4.5) * (1 - meko((f - 0.34) * 1.84))
  const v = s.koci ? 0 : sin(PI * ceo(f / (dugo ? 1 : 0.8))) ** 1.4
  const doskok = dugo ? 0 : sin(ceo((f - 0.69) * 3.24) * PI * 2)
  const udar = s.izvodi ? (skok - 0.083 * doskok) * snaga : 0
  const upit = zbunjena ? skok * (s.i % 2 ? 1 : -1) * (0.73 + (s.i % 3) * 0.17) : 0
  const p = robot.objekat
  const pad = s.pad < 0.7 ? sin(s.pad * 18) * (1 - s.pad / 0.7) : 0
  const rad = s.izvodi ? 1 : 0
  const z = napred * udar * (napred > 0 ? 0.46 : 0.94)
  const sledeca = s.igra ? s.ploce[s.i + 1]?.rec : null
  const priprema = s.koci ? 0 : meko((s.f - 0.79) * 5) * m
  const x = levo * udar * min(0.78, max(0.085, a * 1.66 - 0.565)) + upit * 0.04
  const veselje = s.kraj ? 0.045 * max(0, sin(s.t * 7)) ** 2 : 0
  const nagib = levo * udar * 0.133 + pad * 0.28 - upit * 0.08
  const skoci = v * (s.vika ? 0.17 : levo ? 0.145 : napred > 0 ? 0.12 : 0.048) * snaga * rad
  const trzaj = sin(f * PI * 4) * exp(-f * 2.5) * rad * snaga
  const stezanje = s.koci
    ? -0.135 * snaga
    : rad * ((dugo ? 0.09 : 0.05) * v - (dugo ? 0.062 * exp(-f * 20) : 0.085 * s.puls) - 0.044 * doskok) +
      0.018 * sin(4 * s.t) -
      0.11 * s.udah +
      0.07 * s.izlet
  const skala = min(1, a * 2.37) * (s.naslov ? 1.105 : s.kraj ? 1.1 : 1)
  p.scale.set(skala * (1 - stezanje * 0.5), skala * (1 + stezanje), skala)
  p.position.set(x, skoci + abs(nagib) * 0.34 + veselje + 0.054 * brzina * abs(sin(s.t * 13)), z)
  const glava = s.naslov ? -0.19 : s.kraj ? -0.14 : levo * udar * 0.29 + 0.032 * sin(s.t * 2)
  p.rotation.set(-0.14 * napred * udar + 0.064 * trzaj, glava + brzina * 0.21 * sin(6 * u), nagib, 'YXZ')
  robot.kotrljaj(s.put + z, glava)
  robot.ritam(
    s.t,
    s.naslov ? 'tuzan' : s.kraj ? 'srecan' : pad ? 'zbunjen' : 'slusa',
    levo * udar + priprema * (sledeca === 'desno' ? 1 : sledeca === 'levo' ? -1 : 0),
    s.kraj ? 0.42 : napred * udar + 0.34,
    trzaj + v * rad - 0.4 * priprema,
    nagib * 3 + trzaj,
    s.glas,
    s.koci,
    upit,
    zbunjena ? f : 0,
    s.i,
    s.sapat,
  )
  robot.napunjenost(s.kraj ? 1 : s.naslov ? 0 : 0.12 + s.vatra * 0.6 + s.glas * 0.36 + s.puls * 0.21)
  const udarac = s.koci ? 0 : exp(-s.rafal * 10) * m
  const talas = s.koci ? 0 : s.puls * m
  const ugao = (m < 1 ? okret * 0.18 : okret * PI) + (sin(u * PI * 2) * 0.19 * brzina + 0.026 * sin(s.t * 1.5)) * m
  const fov = 46 + brzina * 20 * m + talas * 1.32 + s.blesak * 4 - s.udah * 2.4
  let razmak = 4.35 - brzina * 0.99 * m - 0.09 * talas + s.izlet * 0.41
  let visina = 1.18 - brzina * (0.35 + 0.05 * sin(PI * u)) * m
  let pomak = 0,
    cilj = telefon ? 0.842 : 0.817
  if (s.naslov || s.najava) {
    razmak = telefon ? 4.1 : 3.72
    visina = telefon ? 0.78 : 0.89
    cilj = telefon ? 0.681 : 0.792
    pomak = telefon ? 0.03 : -0.205
  } else if (s.kraj) {
    razmak = telefon ? 5.05 : 4.7
    visina = telefon ? 0.92 : 1.07
    cilj = telefon ? 0.562 : 0.745
    pomak = telefon ? 0 : -0.144
  }
  if (s.kraj) {
    const pad = 1 - s.prelaz
    razmak += pad * 0.81
    visina += pad * 0.5
    cilj += pad * 0.16
    p.position.y += 0.32 * pad
  }
  const vid = 2 * Math.tan((fov * PI) / 360)
  kamera.position.set(sin(ugao) * razmak + udarac * sin(s.t * 130) * 0.048, visina + udarac * 0.046 * cos(s.t * 132), cos(ugao) * razmak)
  s.luk = max(0, kamera.position.x - 0.23)
  kamera.rotation.set(0.032 * brzina * m, ugao, m * (brzina * sin(u * PI * 2) * (0.107 + 0.128 * s.uzlet) + levo * talas * 0.025 + pad * 0.024), 'YXZ')
  kamera.fov = fov
  const horizont = izmedju(cilj - visina / (vid * razmak), 0.528, brzina)
  kamera.setViewOffset(innerWidth, innerHeight, pomak * innerWidth, (0.5 - horizont) * innerHeight, innerWidth, innerHeight)
  if (tabla.visible) {
    const daljina = razmak + 1.66
    const sirina = min(telefon ? a * 0.845 : min(0.825, a * 0.437), telefon ? 0.428 : 0.697)
    const centar = telefon ? 0.236 : 0.315
    const h = daljina * vid
    tabla.scale.setScalar((sirina * h) / 2.92)
    tabla.position.set(telefon ? 0.03 * a * h : -0.436 * a * h, (horizont - centar) * h + visina + s.padTable * h, -1.66)
    tabla.rotation.y = telefon ? 0 : 0.16
  }
}

export async function napraviScenu(okvir, napredak) {
  await document.fonts.load('700 40px ' + font, 'ABCabcČŠŽĆĐčšžćđ').catch(() => {})
  await napredak(0.27)
  const crtac = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  crtac.shadowMap.enabled = true
  crtac.shadowMap.type = T.PCFShadowMap
  crtac.autoClear = false
  okvir.prepend(crtac.domElement)
  const scena = new T.Scene(),
    kamera = new T.PerspectiveCamera(46, 1, 0.065, 200)
  const predeo = napraviPredeo(scena)
  const stanice = napraviStanice(scena)
  await napredak(0.44)
  const robot = napraviRobota()
  const senke = new T.Group()
  for (const deo of [
    new T.CylinderGeometry(0.34, 0.34, 0.4, 14).translate(0, 0.27, 0),
    new T.SphereGeometry(0.18, 12, 8).translate(0, 0.7, 0.04),
    new T.BoxGeometry(0.91, 0.28, 0.23).translate(0, 0.15, 0),
  ]) {
    const o = new T.Mesh(deo, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
    o.castShadow = true
    senke.add(o)
  }
  robot.objekat.traverse(o => {
    o.castShadow = false
  })
  robot.objekat.add(senke)
  scena.add(robot.objekat)
  const efekti = napraviVarnice(scena, robot)
  const natpis = napraviTablu('700 #px ' + font)
  const tabla = postoljeTable(natpis.tekstura)
  const lampa = tabla.children.find(x => x.isLight)
  tabla.remove(lampa)
  tabla.children[0].material.emissiveIntensity = 0.82
  tabla.traverse(o => {
    o.castShadow = false
  })
  scena.add(tabla)
  await napredak(0.61)
  const ploce = napraviPloce(),
    prikaz = prilagodi(crtac, kamera, ploce)
  const mirno = matchMedia('(prefers-reduced-motion: reduce)')
  const s = {
    deo: 0,
    od: 0,
    naslov: true,
    najava: false,
    kraj: false,
    igra: false,
    glas: 0,
    nivo: 0,
    vatra: 0,
    napredak: 0,
    skupljeno: 0,
    ocene: Array(8).fill(null),
    kad: new Float64Array(8),
    ploce: [],
    sapat: false,
    vika: false,
    otpust: [],
    meta: new T.Vector3(),
  }
  let svaki = () => {},
    r = null,
    promena = -10,
    poruka = -10,
    ceka = null,
    zatvaranje = null,
    poslednja = [],
    pomeraj = 0
  let pocetni = sad(),
    prethodni = pocetni,
    vremeTable = 0
  let satPromene = null
  function promeni(trenutno) {
    satPromene = r?.sat ?? zatvaranje?.sat
    promena = trenutno ? -Infinity : satPromene ? satPromene() : sad()
  }
  function pise(redovi) {
    tabla.visible = !!redovi.length
    poruka = sad()
    vremeTable = 0
    if (!tabla.visible) return
    natpis.pise(redovi.map(x => x.toUpperCase()))
    if (s.naslov) for (let i = 0; i < 36; i++) natpis.azuriraj(0.05)
  }
  function pocetak() {
    r = null
    s.naslov = true
    s.kraj = s.najava = false
    s.deo = s.od = s.napredak = s.skupljeno = s.nivo = s.vatra = 0
    pocetni = sad()
    promeni(true)
    ceka = zatvaranje = null
    poslednja = s.ploce = s.otpust = []
    pise(naslov)
  }
  function deo(i, instant) {
    s.od = s.deo
    s.deo = i
    promeni(instant || s.od === i)
    if (s.naslov) tabla.visible = false
    s.naslov = s.kraj = false
  }
  function runda(nova) {
    ploce.upisi(nova.ploce, crtac)
    if (nova.sat() < nova.t0 - 8 * nova.takt - 1e-9) ceka = nova
    else pocni(nova)
  }
  function pocni(nova) {
    ceka = zatvaranje = null
    poslednja = r?.ploce ?? []
    if (r && nova.sat === r.sat) {
      for (const p of r.ploce) if (p.rec === 'stop') pomeraj -= r.takt * p.duzina
      pomeraj -= 0.42 * r.takt
    } else pomeraj = 0
    if (!satPromene && Number.isFinite(promena)) {
      promena = nova.sat() - (sad() - promena)
      satPromene = nova.sat
    }
    r = nova
    s.naslov = s.kraj = s.najava = tabla.visible = false
    s.ploce = r.ploce
    s.napredak = r.napredak
    s.ocene.fill(null)
    s.kad.fill(-100)
  }
  function pogodak(i, ocena) {
    if (!r || !r.ploce[i]) return
    const pre = s.ocene[i]
    if (pre && !(pre === 'dobro' && ocena === 'odlicno')) return
    s.ocene[i] = ocena
    s.kad[i] = otkucaj(r, r.sat())
    if (!pre && ocena !== 'nista') s.skupljeno++
  }
  function zavrsi() {
    zatvaranje = r
    poslednja = r?.ploce ?? []
    ceka = r = null
    s.nivo = 0
  }
  function kraj() {
    pocetni = sad()
    zavrsi()
    s.kraj = true
    s.vatra = 0
    s.od = s.deo
    s.naslov = s.najava = tabla.visible = false
    promeni(!zatvaranje)
  }
  function azuriraj(vreme) {
    if (ceka && otkucaj(ceka, ceka.sat()) >= -8) pocni(ceka)
    s.igra = !!r && !s.najava && !tabla.visible
    const sat = r ? r.sat() : vreme - pocetni
    const b = (s.b = r ? otkucaj(r, sat) : -10)
    const krajTakta = zatvaranje ? max(0, otkucaj(zatvaranje, zatvaranje.sat()) - 8.5) : 16
    s.odjek = s.igra ? (b >= 8.5 ? b - 8.5 : b >= -8 && b < -4 && r.voznja !== false ? b + 8 : 16) : krajTakta
    s.voznja = s.igra && s.odjek < 4
    s.otpust = b >= 8.5 ? s.ploce : poslednja
    s.mirno = mirno.matches ? 0.22 : 1
    s.udah = s.igra && b >= 8 && b < 8.5 ? meko((b - 8) * 2) * s.mirno : 0
    s.izlet = exp(-s.odjek * 5) * s.mirno
    s.izvodi = s.igra && b >= 0 && b < 8
    s.i = -1
    if (s.igra) while (s.i + 1 < s.ploce.length && b >= s.ploce[s.i + 1].pocetak) s.i++
    const p = s.izvodi ? s.ploce[s.i] : null
    s.sapat = p?.nacin === 'tiho'
    s.vika = p?.nacin === 'glasno'
    s.koci = p?.rec === 'stop'
    s.f = s.koci ? 0 : p ? (b - p.pocetak) / p.duzina : b - floor(b)
    let t = sat + (r ? pomeraj - r.takt * 0.42 * ceo((b - 8) * 2) : 0)
    s.rafal = s.pad = 10
    if (r)
      for (let j = 0; j < s.ploce.length; j++) {
        const q = s.ploce[j]
        if (q.rec === 'stop') t -= r.takt * min(q.duzina, max(0, b - q.pocetak))
        const od = max(0, b - s.kad[j])
        if (s.ocene[j] === 'nista') s.pad = min(s.pad, od)
        if (s.ocene[j] === 'odlicno' || s.ocene[j] === 'nista') s.rafal = min(s.rafal, od)
      }
    s.t = s.kraj && zatvaranje ? krajTakta * zatvaranje.takt : t
    if (s.koci) s.rafal = s.pad = 10
    s.glas = s.koci || !s.igra || b >= 8 ? 0 : s.nivo
    s.puls = s.igra && b < 8 ? exp(-6.8 * (s.koci ? 0 : b - floor(b))) * s.mirno : 0
    s.blesak = (exp(-s.odjek * 3.6) * 1.66 + (s.vika ? 0.78 * exp(-s.f * 4.4) : 0)) * s.mirno + 0.42 * s.udah
    s.talas = s.vika ? (s.koci ? 1.24 : 8 * s.f) : s.odjek * 11
    s.grom = s.vika && s.deo === 3 ? 0.49 * exp(-(b - p.pocetak) * 9) * s.mirno : 0
    s.prelaz = meko(((satPromene ? satPromene() : vreme) - promena) / 2)
    s.uzlet = izmedju(+(s.od === 4), +(s.deo === 4 && !s.kraj), s.prelaz)
    s.padTable = s.naslov ? 0 : (1 - meko((vreme - poruka - (zatvaranje ? 0.34 : 0)) / 0.54)) * 0.76
    if (tabla.visible && !s.naslov) {
      const cilj = min(50, floor((vreme - poruka) * 23))
      while (vremeTable < cilj) {
        natpis.azuriraj(0.05)
        vremeTable++
      }
    }
    pokret(s, robot, kamera, tabla)
    predeo(s, kamera)
    stanice(s, efekti.svetlo, kamera.aspect)
    efekti.prikazi(s, kamera, crtac.domElement.height)
    if (s.odjek < 1.25) {
      kamera.updateMatrixWorld()
      s.meta.set(0, 310, 280).applyMatrix4(robot.rog.parent.matrixWorld).project(kamera)
    }
    ploce.prikazi(s)
  }
  function crtaj() {
    crtac.clear()
    crtac.render(scena, kamera)
    if (ploce.scena.visible) {
      crtac.clearDepth()
      crtac.render(ploce.scena, ploce.kamera)
    }
  }
  pocetak()
  scena.environment = odraz(crtac)
  azuriraj(pocetni)
  await napredak(0.77)
  const mape = new Set(ploce.teksture)
  scena.traverse(o => {
    if (!o.material) return
    for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) mape.add(o.material[k])
  })
  for (const t of mape) crtac.initTexture(t)
  const skriveni = [],
    odsecanje = []
  for (const sloj of [scena, ploce.scena]) {
    sloj.traverse(o => {
      if (!o.visible) skriveni.push(o)
      if (o.frustumCulled) odsecanje.push(o)
      o.visible = true
      o.frustumCulled = false
    })
  }
  await Promise.all([crtac.compileAsync(scena, kamera), crtac.compileAsync(ploce.scena, ploce.kamera)])
  crtac.setViewport(0, 0, 1, 1)
  crtaj()
  crtac.setViewport(0, 0, innerWidth, innerHeight)
  for (const o of skriveni) o.visible = false
  for (const o of odsecanje) o.frustumCulled = true
  await napredak(0.93)
  crtaj()
  await napredak(1)
  prethodni = sad()
  crtac.setAnimationLoop(() => {
    const vreme = sad(),
      dt = max(0, vreme - prethodni)
    prethodni = vreme
    prikaz.meri(dt)
    svaki(min(0.05, dt))
    azuriraj(vreme)
    crtaj()
  })
  return {
    osvezi: prikaz.osvezi,
    pocetak,
    deo,
    runda,
    pogodak,
    pise,
    kraj,
    glas(n) {
      s.nivo = ceo(n)
    },
    niz(n) {
      s.vatra = ceo(n / 16)
    },
    najava(da) {
      s.najava = da
      if (da) {
        s.naslov = s.kraj = false
        zavrsi()
      }
    },
    svakogKadra(f) {
      svaki = f
    },
    get kvalitet() {
      return prikaz.kvalitet
    },
  }
}
