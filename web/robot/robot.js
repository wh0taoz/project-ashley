import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI
const krug = 2 * pi
const { sin, cos, abs, max, min } = Math
const ograniceno = (v, a = -1, b = 1) => max(a, min(b, v))
const vektor = (x, y, z) => new T.Vector3(x, y, z)
const strane = [-1, 1]
const poluprecnik = 158
const trag = 408

function platno(s, v, crtaj, boja = true) {
  const c = document.createElement('canvas')
  c.width = s
  c.height = v
  crtaj(c.getContext('2d'), s, v)
  const mapa = new T.CanvasTexture(c)
  if (boja) mapa.colorSpace = T.SRGBColorSpace
  mapa.anisotropy = 4
  return mapa
}

function starost() {
  let seme = 814
  const broj = () => (seme = seme * 16807 % 2147483647) / 2147483647
  const fleke = []
  for (let i = 0; i < 620; i++) {
    const x = broj() * 1024
    const ivica = [0, 512, 119, 315][i % 4]
    const y = i < 455 ? ivica + (broj() - .5) * 39 : broj() * 512
    const r = broj() ** 4 * 4 + .35
    for (let j = 0; j < 7; j++) {
      fleke.push([x + broj() * r * 3, y + broj() * r, broj() * r + .2])
    }
  }
  function sloj(reljef) {
    return platno(1024, 512, (c, s, v) => {
      const slika = c.createImageData(s, v)
      for (let i = 0; i < s * v; i++) {
        const x = i % s, y = Math.floor(i / s)
        const trag = sin(.045 * x + sin(y * .07)) * cos(.08 * y + x * .05)
        const ton = reljef ? 168 + broj() * 58 + 24 * trag : 226 + broj() * 29 + 5 * trag
        const k = i * 4
        slika.data[k] = slika.data[k + 1] = slika.data[k + 2] = ton
        slika.data[k + 3] = 255
      }
      c.putImageData(slika, 0, 0)
      for (const [x, y, r] of fleke) {
        c.fillStyle = reljef ? '#383838' : '#291f19'
        c.beginPath()
        c.ellipse(x, y, r, r * .65, -.3, 0, krug)
        c.fill()
      }
      for (let i = 0; i < 700; i++) {
        const x = broj() * s, y = broj() * v
        c.strokeStyle = i % 2 ? '#36282066' : '#ffffffcc'
        c.lineWidth = .2 + broj() * .8
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + broj() ** 4 * 35, y + broj() * 9 - 4)
        c.stroke()
      }
      for (let i = 0; i < 3500; i++) {
        c.fillStyle = i % 3 ? '#ffe3bb80' : '#996d4255'
        c.fillRect(broj() * s, broj() ** 3 * v, 1.2, 1.2)
      }
    }, !reljef)
  }
  return [sloj(false), sloj(true)]
}

function tkanina() {
  return platno(512, 512, c => {
    c.fillStyle = '#211812'
    c.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const nit = (x + y) % 2
        c.fillStyle = nit ? '#956942' : '#d3a368'
        c.fillRect(x * 4, y * 4, nit ? 2 : 5, nit ? 5 : 2)
      }
    }
  })
}

function natpis() {
  return platno(768, 176, c => {
    c.fillStyle = '#ffeac2'
    c.fillRect(0, 0, 768, 176)
    c.fillStyle = '#103b38'
    c.font = '700 110px "Barlow Semi Condensed", sans-serif'
    c.textAlign = 'center'
    'ASHLEY'.split('').forEach((slovo, i) => c.fillText(slovo, 144 + i * 96, 128))
    c.strokeStyle = '#7e4828'
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(10, 10, 748, 156, 38)
    c.stroke()
  })
}

function rdja() {
  return platno(128, 128, c => {
    const boja = c.createRadialGradient(64, 64, 18, 64, 64, 64)
    boja.addColorStop(0, '#341408')
    boja.addColorStop(.33, '#883409b0')
    boja.addColorStop(1, '#a74d1400')
    c.fillStyle = boja
    c.fillRect(0, 0, 128, 128)
  })
}

function materijali() {
  const [map, reljef] = starost()
  const metal = (color, metalness, roughness) => new T.MeshStandardMaterial({
    color, metalness, roughness, map, roughnessMap: reljef, bumpMap: reljef, bumpScale: .26
  })
  const emajl = color => new T.MeshPhysicalMaterial({
    color, map, metalness: .22, roughness: .41, roughnessMap: reljef,
    bumpMap: reljef, bumpScale: .23, clearcoat: .56, clearcoatRoughness: .25
  })
  const svetlo = (color, emissive, emissiveIntensity) => new T.MeshPhysicalMaterial({
    color, emissive, emissiveIntensity, roughness: .18, metalness: .22, clearcoat: 1
  })
  const vez = tkanina()
  return {
    zelen: emajl(0x11665f), krem: emajl(0xffe5b5), crven: emajl(0xe55221),
    bakar: metal(0xd87941, .78, .42), mesing: metal(0xf2ae54, .81, .36),
    bronza: metal(0x824023, .76, .5), celik: metal(0x5c6969, .82, .4),
    lim: metal(0x213337, .71, .46), guma: metal(0x222525, .03, .91),
    gaziste: metal(0x363938, .05, .78),
    crna: metal(0x0b1114, .1, .74),
    tkanina: new T.MeshStandardMaterial({ map: vez, bumpMap: vez, bumpScale: 1.3 }),
    ime: new T.MeshStandardMaterial({ map: natpis(), roughness: .39, metalness: .14 }),
    rdja: new T.MeshStandardMaterial({ map: rdja(), transparent: true, depthWrite: false }),
    ugasena: svetlo(0x55372c, 0x000000, 0),
    upaljena: svetlo(0xffbb41, 0xff7206, 2.2),
    zenica: svetlo(0xffad31, 0xff6405, 2.5),
    odsjaj: svetlo(0xfff9e1, 0xfff9eb, 1.6),
    staklo: new T.MeshPhysicalMaterial({
      color: 0x244754, metalness: .26, roughness: .12, clearcoat: 1,
      transparent: true, opacity: .22, depthWrite: false
    })
  }
}

function dodaj(roditelj, deo, x, y, z) {
  roditelj.add(deo)
  deo.position.set(x, y, z)
  return deo
}

function grupa(roditelj, x = 0, y = 0, z = 0) {
  return dodaj(roditelj, new T.Group(), x, y, z)
}

function deo(g, oblik, materijal, x = 0, y = 0, z = 0) {
  const mreza = new T.Mesh(oblik, materijal)
  mreza.castShadow = mreza.receiveShadow = true
  return dodaj(g, mreza, x, y, z)
}

function spoji(g) {
  const delovi = new Map()
  g.updateWorldMatrix(true, true)
  const lokalno = g.matrixWorld.clone().invert()
  g.traverse(o => {
    if (!o.isMesh) return
    const oblik = o.geometry
    oblik.applyMatrix4(new T.Matrix4().multiplyMatrices(lokalno, o.matrixWorld))
    if (!delovi.has(o.material)) delovi.set(o.material, [])
    delovi.get(o.material).push(oblik)
  })
  g.clear()
  for (const [m, oblici] of delovi) {
    deo(g, mergeGeometries(oblici), m)
    for (const oblik of oblici) oblik.dispose()
  }
  return g
}

function profil(g, m, tacke, n = 40) {
  const kriva = tacke.map(([r, y]) => new T.Vector2(r, y))
  return deo(g, new T.LatheGeometry(kriva, n), m)
}

function obruc(g, m, r, d, z, n = 36, k = 5) {
  return deo(g, new T.TorusGeometry(r, d, k, n), m, 0, 0, z)
}

function disk(g, m, r, h, z, n = 32) {
  const d = deo(g, new T.CylinderGeometry(r, r, h, n), m, 0, 0, z)
  d.rotation.x = pi / 2
  return d
}

function kugla(g, m, r, x, y, z, n = 12, k = 8) {
  return deo(g, new T.SphereGeometry(r, n, k), m, x, y, z)
}

function cev(g, m, r, tacke, n = 12, k = 6) {
  const putanja = new T.CatmullRomCurve3(tacke.map(p => vektor(...p)))
  return deo(g, new T.TubeGeometry(putanja, n, r, k), m)
}

function sraf(g, m, x, y, z, r = 5) {
  const nosac = grupa(g, x, y, z)
  nosac.rotation.z = x * .38 + y
  deo(nosac, new T.PlaneGeometry(r * 4, r * 4), m.rdja)
  disk(nosac, m.celik, r, 2, 1, 8)
  deo(nosac, new T.BoxGeometry(r * 1.6, r * .3, .7), m.crna, 0, 0, 2)
}

function kuciste(g, m) {
  const bure = grupa(g)
  bure.scale.z = .74
  profil(bure, m.zelen, [
    [0, 83], [268, 83], [313, 90], [337, 111], [349, 143],
    [353, 194], [354, 351], [351, 396], [341, 427], [319, 441], [0, 441]
  ], 64)
  profil(bure, m.krem, [
    [318, 420], [342, 426], [346, 436], [343, 447], [333, 457],
    [305, 466], [240, 475], [123, 480], [0, 480]
  ], 64)
  for (const [r, y, d, boja] of [
    [341, 119, 7, m.bakar], [347, 137, 2, m.mesing], [346, 415, 4, m.lim],
    [346, 424, 8, m.bakar], [344, 431, 2, m.mesing], [273, 471, 2, m.bronza]
  ]) {
    const prsten = obruc(bure, boja, r, d, 0, 64)
    prsten.rotation.x = pi / 2
    prsten.position.y = y
  }
  for (const strana of strane) {
    for (let i = 0; i < 6; i++) {
      const ugao = strana * (.72 + i * .108)
      const otvor = grupa(g, 351 * sin(ugao), 268, 260 * cos(ugao))
      otvor.rotation.y = Math.atan2(.74 * sin(ugao), cos(ugao))
      const h = 88 - i * 7
      kugla(otvor, m.bronza, 10, 0, 0, 0, 8, 6).scale.set(1, h / 10, .72)
      kugla(otvor, m.lim, 8, 0, 0, 4, 8, 6).scale.set(1, (h - 3) / 8, .54)
      if (i % 2 === 0) sraf(otvor, m, 0, 116, 0, 6)
    }
  }
  const ledja = grupa(g, 0, 260, -246)
  ledja.rotation.y = pi
  disk(ledja, m.bronza, 106, 28, 0)
  disk(ledja, m.zelen, 99, 8, 17)
  obruc(ledja, m.bakar, 100, 4, 19)
  for (let i = -2; i <= 2; i++) {
    kugla(ledja, m.lim, 6, 0, i * 22, 21).scale.x = 12 - i * i
  }
  for (const s of strane) sraf(ledja, m, 0, s * 82, 22)
}

function plocica(g, m) {
  const okvir = grupa(g, 0, 127, 254)
  okvir.rotation.x = .13
  const oblik = new T.Shape()
  oblik.moveTo(-100, -27)
  oblik.lineTo(100, -27)
  oblik.quadraticCurveTo(113, -27, 113, -14)
  oblik.lineTo(113, 14)
  oblik.quadraticCurveTo(113, 27, 100, 27)
  oblik.lineTo(-100, 27)
  oblik.quadraticCurveTo(-113, 27, -113, 14)
  oblik.lineTo(-113, -14)
  oblik.quadraticCurveTo(-113, -27, -100, -27)
  const lice = new T.ShapeGeometry(oblik, 4)
  const { uv, position } = lice.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 226 + .5, position.getY(i) / 54 + .5)
  deo(okvir, lice, m.ime, 0, 0, 12)
  const rub = new T.ExtrudeGeometry(oblik, { depth: 31, bevelSize: 3, bevelThickness: 3, bevelSegments: 2, curveSegments: 4 })
  rub.setIndex(Array.from({ length: rub.attributes.position.count }, (_, i) => i))
  deo(okvir, rub, m.bakar, 0, 0, -23)
  for (const s of strane) sraf(okvir, m, s * 99, 0, 12.3)
}

function zvucnik(g, m) {
  const radio = grupa(g, 0, 289, 251)
  disk(radio, m.lim, 126, 43, -3, 48)
  obruc(radio, m.bronza, 121, 8, 17, 48)
  obruc(radio, m.mesing, 124, 3, 23, 48)
  obruc(radio, m.bakar, 111, 4, 23, 48)
  deo(radio, new T.CircleGeometry(110, 48), m.tkanina, 0, 0, 20)
  for (let i = -3; i <= 3; i++) {
    const y = i * 28
    const x = Math.sqrt(112 ** 2 - y ** 2)
    cev(radio, m.bakar, 5, [[-x,y,23],[0,y,34 - i*i],[x,y,23]], 8)
  }
  for (const s of strane) sraf(radio, m, 117 * s, 0, 25, 4)
  plocica(g, m)
}

function lampice(g, m, lezista) {
  const sijalice = grupa(g)
  for (let i = 0; i < 10; i++) {
    const a = (i - 4.5) * .39
    const x = sin(a) * 152, y = 289 + cos(a) * 152
    const z = 262 * Math.sqrt(1 - (x / 352) ** 2) - max(0, y - 380) * .13
    const grlo = grupa(lezista, x, y, z)
    grlo.rotation.y = x / 475
    disk(grlo, m.bronza, 14, 14, 1, 14)
    obruc(grlo, m.mesing, 11.5, 2.6, 8, 14)
    kugla(sijalice, m.ugasena, 10, x + 9 * sin(grlo.rotation.y), y, z + 9, 12, 7)
    kugla(grlo, m.odsjaj, 1.65, -3, 4, 17, 6, 4)
  }
  let prethodno = -1
  return v => {
    const broj = Math.round(ograniceno(v, 0, 1) * 10)
    if (prethodno === broj) return
    prethodno = broj
    for (let i = 0; i < 10; i++) sijalice.children[i].material = i < broj ? m.upaljena : m.ugasena
  }
}

function tocak(g, m, s) {
  const osovina = grupa(g, s * trag, poluprecnik)
  const tocak = grupa(osovina)
  tocak.rotation.y = s * pi / 2
  const guma = profil(tocak, m.guma, [
    [111,-45],[133,-51],[147,-48],[155,-37],[158,-23],[158,23],
    [155,37],[147,48],[134,51],[111,45],[111,-45]
  ], 40)
  guma.rotation.x = pi / 2
  for (let i = 0; i < 32; i++) {
    const a = i * krug / 32
    const sar = grupa(tocak, 154.6 * sin(a), 154.6 * cos(a))
    sar.rotation.z = -a
    const gaziste = deo(sar, new T.BoxGeometry(13, 6, 72), m.gaziste)
    gaziste.rotation.y = .19 * (i % 2 ? 1 : -1)
  }
  const felna = profil(tocak, m.zelen, [[99,-35],[119,-44],[120,44],[102,44],[98,36],[99,-35]], 36)
  felna.rotation.x = pi / 2
  obruc(tocak, m.bakar, 109, 5, 44, 36)
  obruc(tocak, m.celik, 137, 1.6, 51, 36, 4)
  for (let i = 0; i < 10; i++) {
    const zbica = grupa(tocak)
    zbica.rotation.z = i * krug / 10
    deo(zbica, new T.CylinderGeometry(6, 11, 77, 7), m.bakar, 0, 67, 22).rotation.x = -.16
  }
  disk(tocak, m.lim, 28, 136, -36, 16)
  disk(tocak, m.zelen, 43, 70, 6, 24)
  obruc(tocak, m.mesing, 39, 4, 41, 24)
  disk(tocak, m.bronza, 25, 13, 47, 8)
  sraf(tocak, m, 0, 0, 54, 14)
  spoji(osovina)
  return osovina
}

function zadnjiTocak(g, m) {
  const zglob = grupa(g, 0, 47, -240)
  for (const s of strane) {
    cev(zglob, m.celik, 8, [[s*24,0,0],[s*24,46,0],[0,72,0],[0,80,30]], 6)
  }
  spoji(zglob)
  const tocak = grupa(zglob)
  const guma = obruc(tocak, m.guma, 33, 14, 0, 20, 8)
  guma.rotation.y = pi / 2
  disk(tocak, m.bakar, 24, 36, 0, 16).rotation.y = pi / 2
  disk(tocak, m.celik, 8, 65, 0, 10).rotation.y = pi / 2
  spoji(tocak)
  return (put, ugao) => {
    const bocno = -240 * ugao
    if (abs(put) + abs(bocno) < 1e-9) return
    const razlika = Math.atan2(bocno, put) - zglob.rotation.y
    zglob.rotation.y += Math.atan2(sin(2 * razlika), cos(2 * razlika)) / 2
    tocak.rotation.x += (put * cos(zglob.rotation.y) + bocno * sin(zglob.rotation.y)) / 47
  }
}

function prikljucak(cevovod, m) {
  cev(cevovod, m.bronza, 27, [[320,367,0],[390,373,0],[428,414,0],[431,478,0]], 12, 12)
  for (const y of [427, 448]) {
    const prsten = obruc(cevovod, m.mesing, 27, 4, 0, 18)
    prsten.rotation.x = pi / 2
    prsten.position.set(431, y, 0)
  }
  kugla(cevovod, m.celik, 40, 431, 478, 0)
}

function truba(g, m) {
  const zglob = grupa(g, 431, 478, 0)
  const levak = grupa(zglob)
  levak.rotation.x = pi / 2
  const linija = [[31,15],[31,40],[24,54],[23,73],[28,112],[42,146],[64,177],[94,199],[119,209]]
  profil(levak, m.bakar, linija, 48)
  profil(levak, m.bakar, linija.map(([r,y]) => [r-4,y+2]).reverse(), 48)
  disk(zglob, m.crna, 21, 3, 75, 20)
  for (const [r,d,z] of [[31,4,31],[25,3,56],[25,2,87],[118,5,211]]) {
    obruc(zglob, m.mesing, r, d, z, z > 200 ? 48 : 20)
  }
  for (let i = 0; i < 10; i++) {
    const a = i * krug / 10
    const rebro = linija.slice(4).map(([r,y]) => [(r-4)*sin(a), (r-4)*cos(a), y+2])
    cev(zglob, m.mesing, 1.6, rebro, 8, 4)
  }
  return spoji(zglob)
}

function vrat(g, m) {
  const meh = grupa(g, 0, 469, 0)
  profil(meh, m.lim, [[77,0],[77,16],[54,29],[49,129],[0,130]], 24)
  for (let i = 0; i < 6; i++) {
    const prsten = obruc(meh, i ? m.celik : m.bakar, i ? 52 : 76, 7, 0, 24)
    prsten.rotation.x = pi / 2
    prsten.position.y = 13 + i * 19
  }
  return spoji(meh)
}

function kucisteOka(g, m) {
  const poklopac = grupa(g)
  poklopac.rotation.x = pi / 2
  profil(poklopac, m.zelen, [
    [0,-148],[60,-141],[106,-121],[137,-93],[159,-56],[167,-17],[167,43],[159,60]
  ], 48)
  profil(poklopac, m.mesing, [
    [156,34],[175,39],[179,48],[179,71],[175,80],[167,84],
    [144,84],[137,79],[135,72],[135,49],[156,34]
  ], 56)
  obruc(g, m.bakar, 167, 5, -11, 48)
  obruc(g, m.bronza, 178, 3, 55, 48)
  obruc(g, m.lim, 134, 5, 77, 48)
  obruc(g, m.mesing, 164, 2, -33, 48)
  disk(g, m.crna, 143, 12, 53, 48)
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) * krug / 12
    sraf(g, m, 156 * sin(a), 156 * cos(a), 84.3, 7)
  }
  for (const s of strane) {
    const leziste = grupa(g, 158*s, 15, -10)
    leziste.rotation.y = s * pi / 2
    disk(leziste, m.bronza, 40, 29, 8, 20)
    disk(leziste, m.krem, 32, 13, 24, 20)
    sraf(leziste, m, 0, 0, 31, 12)
  }
}

function blenda(g, m) {
  const oko = grupa(g)
  for (let i = 0; i < 12; i++) {
    const list = grupa(oko, 0, 0, 63)
    list.rotation.z = i * krug / 12
    const oblik = new T.RingGeometry(43, 118, 5, 4, 0, pi / 6)
    const p = oblik.attributes.position
    for (let j = 0; j < p.count; j++) {
      const r = Math.hypot(p.getX(j), p.getY(j))
      const a = Math.atan2(p.getY(j), p.getX(j)) + (r - 43) * .009
      p.setXYZ(j, r * cos(a), r * sin(a), (r - 43) * .16 + (j % 6) * .42)
    }
    oblik.computeVertexNormals()
    deo(list, oblik, i % 2 ? m.lim : m.celik)
    const rub = [0,6,12,18,24].map(j => [p.getX(j), p.getY(j), p.getZ(j)+2])
    cev(list, m.crna, 1.6, rub, 5, 4)
  }
  obruc(oko, m.bronza, 115, 4, 77)
  obruc(oko, m.mesing, 47, 3, 68)
  obruc(oko, m.crna, 41, 5, 67)
  kugla(oko, m.zenica, 37, 0, 0, 65, 28, 12).scale.z = .55
  kugla(oko, m.odsjaj, 8, -11, 12, 84)
  return spoji(oko)
}

function socivo(g, m) {
  const staklo = deo(g, new T.SphereGeometry(136, 40, 12, 0, krug, 0, pi / 2), m.staklo, 0, 0, 59)
  staklo.rotateX(pi / 2)
  staklo.scale.y = .54
  const sjaj = kugla(g, m.odsjaj, 13, -53, 62, 119)
  sjaj.scale.set(1.6, .65, .22)
  sjaj.rotation.set(-.32, -.26, .55)
  kugla(g, m.odsjaj, 5, -29, 74, 119)
  cev(g, m.odsjaj, 1.25, [[61,-76,111],[79,-56,111],[90,-32,112]], 8, 4)
}

function kapak(g, m, s) {
  const zglob = grupa(g, 0, 0, 65)
  const lim = deo(zglob, new T.SphereGeometry(136, 16, 30, 0, pi / 2, 0, pi), m.krem)
  lim.rotation.z = -s * pi / 2
  const ivica = []
  for (let i = 0; i <= 24; i++) {
    const a = i * pi / 24
    ivica.push([136 * cos(a), 0, 136 * sin(a)])
  }
  cev(zglob, m.bronza, 3, ivica, 24, 5)
  return spoji(zglob)
}

function glava(g, m) {
  const glava = grupa(g)
  kucisteOka(glava, m)
  socivo(glava, m)
  spoji(glava)
  const oko = blenda(glava, m)
  const osovina = grupa(glava)
  osovina.scale.z = .58
  osovina.position.z = 28
  const gornji = kapak(osovina, m, 1)
  const donji = kapak(osovina, m, -1)
  return { glava, oko, osovina, gornji, donji }
}

function antena(g, m, s) {
  const osnova = grupa(g, s * 147, 63, -13)
  const zica = deo(osnova, new T.PlaneGeometry(1, 1, 6, 16), m.mesing)
  zica.frustumCulled = false
  const vrh = grupa(osnova)
  kugla(vrh, m.crven, 19, 0, 0, 0, 14, 9)
  const prsten = obruc(vrh, m.mesing, 13, 3, 0, 14)
  prsten.rotation.x = pi / 2
  prsten.position.y = -13
  const stopa = grupa(osnova)
  deo(stopa, new T.CylinderGeometry(9, 16, 40, 12), m.bronza, 0, 14, 0)
  deo(stopa, new T.CylinderGeometry(11, 11, 8, 12), m.mesing, 0, 31, 0)
  const { position, normal } = zica.geometry.attributes
  let ugao = 0, brzina = 0

  return (cilj, dt, odmah) => {
    if (odmah) {
      ugao = cilj
      brzina = 0
    }
    brzina += ((cilj - ugao) * 123 - brzina * 12) * dt
    ugao += brzina * dt
    const korak = 208 / 16
    let x = 0, y = 0
    for (let i = 0; i <= 16; i++) {
      const a = s * (.39 + ugao * (i / 16 - .12))
      if (i) {
        x += sin(a) * korak
        y += cos(a) * korak
      }
      for (let j = 0; j <= 6; j++) {
        const b = j * krug / 6
        const u = cos(b) * cos(a), v = -cos(b) * sin(a), w = sin(b)
        const k = i * 7 + j
        normal.setXYZ(k, u, v, w)
        position.setXYZ(k, x + 4 * u, y + 4 * v, 4 * w)
      }
      vrh.rotation.z = -a
    }
    stopa.rotation.z = -s * (.39 - ugao * .06)
    vrh.position.set(x, y, 0)
    position.needsUpdate = normal.needsUpdate = true
  }
}

const poze = {
  tuzan:   { visina: 661, nagib: .17, ukoso: .18, gore: .23, dole: .92, leva: 3.65, desna: 3.45, smer: .75, truba: -.38, telo: .052, dah: 1.8, skok: 0 },
  slusa:   { visina: 718, nagib: -.065, ukoso: 0, gore: 1.44, dole: 1.36, leva: -.32, desna: -.32, smer: .04, truba: .13, telo: -.02, dah: 3.2, skok: 0 },
  zbunjen: { visina: 674, nagib: -.02, ukoso: .48, gore: .63, dole: 1.18, leva: 2.85, desna: 1.08, smer: .84, truba: .31, telo: -.035, dah: 2.7, skok: 0 },
  spava:   { visina: 649, nagib: .27, ukoso: -.1, gore: 0, dole: 0, leva: 3.85, desna: 3.7, smer: .85, truba: -.44, telo: .062, dah: 1.25, skok: 0 },
  srecan:  { visina: 714, nagib: -.09, ukoso: -.07, gore: 1.18, dole: .38, leva: .62, desna: .62, smer: .52, truba: .73, telo: -.028, dah: 4, skok: 1 }
}

function gluma(telo, m) {
  const meh = vrat(telo, m)
  const rog = truba(telo, m)
  const { glava: gl, oko, osovina, gornji, donji } = glava(telo, m)
  const levo = antena(gl, m, -1), desno = antena(gl, m, 1)
  const poza = { ...poze.slusa }
  const pogled = new T.Vector2(), cilj = new T.Vector2()
  let vreme = 0, faza = 0, treptaj = 3.1, smer = 0, uzdah = 0
  let ime = 'slusa'

  function disanje(dah) {
    const skok = poza.skok * max(0, sin(vreme * 8)) ** 3
    telo.parent.position.y = poluprecnik + 2 * dah + 17 * skok - 6 * uzdah
    telo.parent.rotation.x = poza.telo + .008 * dah + .04 * uzdah
    const visina = poza.visina + 4 * dah + 6 * skok - 11 * uzdah
    const napred = (visina - 612) * .48
    meh.scale.y = (visina - 469 - 111) / 125
    meh.rotation.x = Math.atan2(napred, visina - 469)
    gl.position.set(0, visina, napred)
  }

  function izraz(dt, odmah, njihanje) {
    pogled.lerp(cilj, 1 - Math.exp(-10 * dt))
    const x = pogled.x + .12 * Math.tanh(sin(vreme * 1.7) * 9)
    const y = pogled.y + .1 * sin(vreme * 2.2)
    gl.rotation.set(poza.nagib - .105 * y + .06 * uzdah, -.97 * smer + .17 * x, poza.ukoso + .035 * njihanje, 'YXZ')
    oko.position.set(x * 10, y * 8, 0)
    osovina.rotation.z = .14 * (1 - min(1, poza.gore * 2))
    treptaj -= dt
    if (treptaj < -.12) treptaj = 3.2 + 1.4 * sin(vreme * 5)
    const otvor = odmah ? 1 : min(1, (treptaj / .12) ** 2)
    gornji.rotation.x = -poza.gore * otvor
    donji.rotation.x = poza.dole * otvor
  }

  function prikazi(dt, odmah, ugao, priprema, ugaoTrube = ugao) {
    vreme += dt
    smer = ugao
    uzdah = odmah ? 0 : max(priprema, uzdah - 10 * dt)
    const odziv = odmah ? 1 : 1 - Math.exp(-8 * dt)
    for (const k in poza) poza[k] += (poze[ime][k] - poza[k]) * odziv
    faza += dt * poza.dah
    const dah = sin(faza)
    const njihanje = poza.skok * sin(8 * vreme)
    disanje(dah)
    izraz(dt, odmah, njihanje)
    levo(poza.leva + .48 * njihanje + .034 * dah, dt, odmah)
    desno(poza.desna - .48 * njihanje + .034 * dah, dt, odmah)
    rog.rotation.set(-poza.truba + .024 * dah, poza.smer - ugaoTrube * max(0, 1 - poza.smer * 2), 0, 'YXZ')
  }

  return {
    prikazi,
    rog, gl,
    ritam(t, stav, x, y, trzaj, zamah, glas, koci, upit, fazaReci, broj, tiho) {
      ime = stav
      vreme = t
      faza = t * poze[ime].dah
      pogled.set(x, y)
      prikazi(0, true, 0, 0)
      gl.rotation.z += zamah * .24
      gl.rotation.x -= .1 * trzaj
      gl.rotation.z += upit * .49
      gl.rotation.y += upit * sin(fazaReci * pi * (2 + broj % 3)) * .28
      const trepni = upit ? min(1, (abs(fazaReci - .25 - .092 * (broj % 4)) * 11) ** 2) : 1
      const zmur = koci ? .28 : tiho ? .95 : trepni * min(1, (abs(t % 3.65 - 2.71) * 14) ** 2)
      gornji.rotation.x *= zmur
      donji.rotation.x *= zmur
      levo(poza.leva + zamah + trzaj * .55, 0, true)
      desno(poza.desna - zamah + trzaj * .55, 0, true)
      rog.rotation.y += .36 + glas * .32
      rog.rotation.x -= glas * .38 + abs(upit) * (.28 + .14 * (broj % 3))
      rog.rotation.y += upit * .17
      m.zenica.emissiveIntensity = (tiho ? 4 : 2.5) + glas * 3
    },
    get ime() { return ime },
    raspolozenje(novo, odmah = false) {
      if (!Object.hasOwn(poze, novo)) return
      ime = novo
      if (odmah) {
        treptaj = 3.1
        prikazi(0, true, smer, 0)
      }
    },
    pogled(x, y) { cilj.set(ograniceno(x), ograniceno(y)) }
  }
}

function pogon(objekat, sasija, m, glumac) {
  const levi = tocak(sasija, m, -1), desni = tocak(sasija, m, 1)
  const zadnji = zadnjiTocak(sasija, m)
  const smerovi = { napred: 0, nazad: 0, levo: -50, desno: 50 }
  let voznja

  function komanda(ime) {
    voznja = null
    if (!Object.hasOwn(smerovi, ime)) return
    const tezak = glumac.ime === 'tuzan'
    const daljina = { tuzan: 188, slusa: 390, zbunjen: 305, spava: 150, srecan: 430 }
    voznja = {
      vreme: 0, start: objekat.rotation.y, kraj: smerovi[ime] * pi / 180,
      put: (ime === 'nazad' ? -1 : 1) * daljina[glumac.ime],
      pauza: tezak ? .24 : 0, trajanje: tezak ? 1.04 : .96
    }
  }

  function pomeri(put, ugao) {
    const promena = ugao - objekat.rotation.y
    const sredina = ugao - promena / 2
    const tetiva = promena ? 2 * sin(promena / 2) / promena : 1
    objekat.position.x += .001 * put * tetiva * sin(sredina)
    objekat.position.z += .001 * put * tetiva * cos(sredina)
    levi.rotation.x += (put + trag * promena) / poluprecnik
    desni.rotation.x += (put - trag * promena) / poluprecnik
    zadnji(put, promena)
    objekat.rotation.y = ugao
  }

  function postavi(x, z, ugao) {
    const sredina = (ugao + objekat.rotation.y) / 2
    const dx = x - objekat.position.x, dz = z - objekat.position.z
    const put = 1000 * (dx * sin(sredina) + dz * cos(sredina)) / objekat.scale.x
    const promena = ugao - objekat.rotation.y
    levi.rotation.x += (put + trag * promena) / poluprecnik
    desni.rotation.x += (put - trag * promena) / poluprecnik
    zadnji(put, promena)
    objekat.position.x = x
    objekat.position.z = z
    objekat.rotation.y = ugao
  }

  function tok(t) {
    const u = ograniceno(t, 0, 1)
    return u * u * (3 - 2 * u)
  }

  return {
    komanda,
    postavi,
    kotrljaj(put, ugao) {
      levi.rotation.x = (put * 1000 + trag * ugao) / poluprecnik
      desni.rotation.x = (put * 1000 - trag * ugao) / poluprecnik
    },
    korak(dt) {
      if (!voznja) return 0
      const v = voznja
      const od = (v.vreme - v.pauza) / v.trajanje
      v.vreme += dt
      if (v.vreme < v.pauza) return sin(pi * v.vreme / v.pauza) ** 2
      const doKad = (v.vreme - v.pauza) / v.trajanje
      const ugao = v.start + (v.kraj - v.start) * tok(doKad / .62)
      const kasnjenje = v.start * v.kraj < 0 ? .32 : v.start && !v.kraj ? .62 : 0
      const predjeno = t => tok((t - kasnjenje) / (1 - kasnjenje))
      pomeri(v.put * (predjeno(doKad) - predjeno(od)), ugao)
      if (doKad >= 1) voznja = null
      return 0
    }
  }
}

export function napraviRobota() {
  const m = materijali()
  const objekat = new T.Group()
  objekat.name = 'ASHLEY'
  const sasija = grupa(objekat)
  sasija.scale.setScalar(.001)
  const ogibljenje = grupa(sasija, 0, poluprecnik)
  const telo = grupa(ogibljenje, 0, -poluprecnik)
  const radio = grupa(telo)
  kuciste(radio, m)
  zvucnik(radio, m)
  prikljucak(radio, m)
  const napunjenost = lampice(telo, m, radio)
  spoji(radio)
  const glumac = gluma(telo, m)
  const motor = pogon(objekat, sasija, m, glumac)
  glumac.raspolozenje('slusa', true)
  napunjenost(.7)
  let okret = null, glava = 0
  return {
    objekat, napunjenost, ritam: glumac.ritam, rog: glumac.rog, oko: glumac.gl, kotrljaj: motor.kotrljaj,
    komanda: motor.komanda,
    postavi: motor.postavi,
    glava(ugao) { okret = ugao },
    raspolozenje: glumac.raspolozenje,
    pogled: glumac.pogled,
    azuriraj(dt) {
      if (!Number.isFinite(dt)) return
      while (dt > 0) {
        const korak = min(dt, 1 / 90)
        const uzdah = motor.korak(korak)
        glava += ((okret ?? 0) - glava) * (1 - Math.exp(-7 * korak))
        glumac.prikazi(korak, false, okret === null ? objekat.rotation.y : -glava / .97, uzdah, okret === null ? objekat.rotation.y : -.75 * abs(glava))
        dt -= korak
      }
    }
  }
}
