import * as T from 'three'
import { slucajno, krug } from './teksture.js'
import { putanja } from './predeo.js'
import { tanjir, vetrenjaca, mreza, sipka, gvozdje, stub } from './predmeti.js'

const { sin, cos, PI, max, min, abs } = Math
const par = [-1, 1],
  pun = PI * 2
const r = slucajno(827)
const zlatna = 0xffbe55,
  bela = 0xffecab,
  crvena = 0xff5424,
  plava = 0x5de0cd
const kutija = (x, y, z, w, h, d) => new T.BoxGeometry(w, h, d).translate(x, y, z)
const boja = color => new T.MeshLambertMaterial({ color, side: T.DoubleSide })
const toplota = new T.MeshBasicMaterial({ color: 0xffc05b })
const tamno = boja(0x143d3e),
  lim = boja(0xa83918),
  krem = boja(0xffdb91)

function serija(scena, model, n) {
  const niz = []
  model.traverse(o => {
    if (!o.isMesh) return
    const skup = new T.InstancedMesh(o.geometry, o.material, n)
    skup.frustumCulled = false
    scena.add(skup)
    niz.push({ o, skup })
  })
  return (i, x, y, z, ugao, vel) => {
    model.position.set(x, y, z)
    model.rotation.y = ugao
    model.scale.setScalar(vel)
    model.updateMatrixWorld()
    for (let j = 0; j < niz.length; j++) {
      const { skup, o } = niz[j]
      skup.setMatrixAt(i, o.matrixWorld)
      if (i === n - 1) skup.instanceMatrix.needsUpdate = true
    }
  }
}

function vasar(scena) {
  const tocak = new T.Group(),
    nosac = new T.Group()
  const sipke = [],
    okvir = []
  for (const s of par) {
    okvir.push(sipka([s * 2.3, 0, 0.3], [0, 4.4, 0.3], 0.132), sipka([s * 2.3, 0, -0.3], [0, 4.4, -0.3], 0.132))
    for (const v of [3.28, 3.58]) sipke.push(new T.TorusGeometry(v, 0.058, 5, 60).translate(0, 0, s * 0.19))
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8,
      x = 3.59 * cos(a),
      y = 3.59 * sin(a)
    sipke.push(sipka([0, 0, 0], [x, y, 0.19], 0.042), sipka([x, y, -0.19], [3.59 * cos(a + 0.3927), 3.59 * sin(a + 0.3927), 0.19], 0.033))
  }
  tocak.add(mreza(sipke, krem), mreza([new T.CylinderGeometry(0.52, 0.52, 0.72, 16).rotateX(PI / 2)], lim))
  tocak.position.y = 4.4
  nosac.add(tocak, mreza(okvir, tamno))
  const noge = mreza([sipka([-2.3, -1.8, 0], [-2.3, 0.2, 0], 0.2), sipka([2.3, -1.8, 0], [2.3, 0.2, 0], 0.2)], tamno)
  nosac.add(noge)
  const kabine = new T.InstancedMesh(new T.CylinderGeometry(0.36, 0.26, 0.38, 8), lim, 16)
  kabine.frustumCulled = false
  nosac.add(kabine)
  const ringispil = new T.Group(),
    stubovi = [],
    platno = [[], []]
  for (let i = 0; i < 18; i++) {
    const a = (i * pun) / 18
    stubovi.push(sipka([2 * cos(a), 0.1, 2 * sin(a)], [2 * cos(a), 2.8, 2 * sin(a)], 0.042))
    platno[i % 2].push(new T.CylinderGeometry(0.09, 2.73, 1.15, 2, 1, true, a, pun / 18).translate(0, 3.24, 0))
    platno[i % 2].push(new T.CylinderGeometry(2.72, 2.72, 0.33, 2, 1, true, a, pun / 18).translate(0, 2.5, 0))
  }
  ringispil.add(
    mreza(platno[0], lim),
    mreza(platno[1], krem),
    mreza(stubovi, krem),
    mreza([new T.CylinderGeometry(2.46, 2.55, 0.32, 32), new T.CylinderGeometry(0.18, 0.36, 4.35, 12)], tamno),
  )
  const sedista = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), krem, 9)
  const ljuljanje = new T.Object3D()
  for (let j = 0; j < 9; j++) sedista.setColorAt(j, new T.Color(j % 2 ? 0x2ac7c0 : 0xff562c))
  sedista.frustumCulled = false
  ringispil.add(sedista)
  const girlande = [],
    sijalice = []
  for (const s of par) {
    for (let i = 0; i <= 60; i++) {
      const z = i * 0.54 - 15,
        y = 2.55 + 0.58 * cos((i * PI) / 10)
      if (i % 20 === 0) girlande.push(sipka([s * 2.6, 0, z], [s * 2.6, 3.26, z], 0.05))
      const a = [s * 2.6, y, z]
      if (i) girlande.push(sipka(sijalice[sijalice.length - 1], a, 0.021))
      sijalice.push(a)
    }
  }
  const kabl = mreza(girlande, gvozdje)
  const m = new T.Matrix4()
  scena.add(nosac, ringispil, kabl)
  scena.traverse(o => (o.castShadow = false))
  return (s, svetlo, a) => {
    const z = -16 + ((48 - s.put) % 32)
    const polozaj = z > 9 ? z - 32 : z
    const prolaz = s.voznja && s.odjek > 0.86 && s.odjek < 2.79 && s.mirno === 1
    if (prolaz) nosac.position.set(putanja(20 - s.put, s.put) * 0.38, 1.67, 20 - s.put)
    else nosac.position.set(-min(7, 3.35 + a * 1.2), -0.1, polozaj - 12)
    noge.visible = prolaz
    nosac.rotation.y = 0.29
    tocak.rotation.z = s.t * 0.157
    const strana = prolaz ? -1 : 1
    const x = nosac.position.x,
      daljina = nosac.position.z,
      y = scena.position.y,
      vrh = 4.4 + nosac.position.y + y
    for (let j = 0; j < 96; j++) {
      const u = (j * pun) / 96 + tocak.rotation.z
      const dx = cos(u) * 3.58,
        dy = sin(u) * 3.58
      svetlo(x + dx * 0.958 + 0.083 * strana, vrh + dy, daljina - dx * 0.286 + 0.28 * strana, 0.108, j % 3 ? bela : crvena, 1.2 + s.puls)
      if (j % 6 === 0) {
        kabine.setMatrixAt(j / 6, m.makeTranslation(dx, 4.04 + dy, 0.24))
        for (let k = 1; k <= 5; k++)
          svetlo(
            x + (dx * 0.958 * k) / 6 + 0.073 * strana,
            vrh + (dy * k) / 6,
            daljina - (dx * 0.286 * k) / 6 + 0.26 * strana,
            0.075,
            k % 2 ? zlatna : plava,
            0.86,
          )
      }
    }
    kabine.instanceMatrix.needsUpdate = true
    ringispil.position.set(3.15 + a * 0.83 + s.luk, 0, polozaj - 6.2)
    ringispil.rotation.y = s.t * 0.63
    for (let j = 0; j < 9; j++) {
      const a = (j * pun) / 9
      ljuljanje.position.set(2 * sin(a), 1.06 + 0.21 * sin(j + s.t * 3.1), 2 * cos(a))
      ljuljanje.rotation.set(0, a, 0.15 * sin(j + s.t * 3.1))
      ljuljanje.scale.set(0.51, 0.16, 0.22)
      ljuljanje.updateMatrix()
      sedista.setMatrixAt(j, ljuljanje.matrix)
    }
    sedista.instanceMatrix.needsUpdate = true
    for (let j = 0; j < 60; j++) {
      const u = (j * pun) / 60 + s.t * 0.63
      svetlo(ringispil.position.x + 2.74 * cos(u), 2.4 + y, ringispil.position.z + 2.74 * sin(u), 0.104, j % 2 ? crvena : bela, 1.4)
      svetlo(ringispil.position.x + 2.54 * cos(u), 0.18 + y, ringispil.position.z + 2.54 * sin(u), 0.082, zlatna, 1)
    }
    kabl.scale.x = 1 + s.luk / 2.6
    kabl.position.z = -s.put % 10.8
    for (let j = 0; j < sijalice.length; j++) {
      const p = sijalice[j]
      svetlo(
        p[0] * kabl.scale.x,
        p[1] - 0.088 + y,
        p[2] + kabl.position.z,
        0.11,
        j % 3 === 0 ? plava : j % 3 === 1 ? crvena : bela,
        1 + s.glas + s.puls * 0.56,
      )
    }
  }
}

function dom(scena) {
  const g = new T.Group(),
    daske = [],
    krov = [],
    lajsne = [],
    prozori = [],
    rogovi = []
  for (let i = 0; i < 19; i++) {
    const w = i < 12 ? 4.25 : (19 - i) * 0.6
    daske.push(kutija(0, 0.104 + i * 0.21, 0, w, 0.204, 2.37))
  }
  for (const s of par) {
    krov.push(new T.BoxGeometry(3.12, 0.17, 2.96).rotateZ(-s * 0.588).translate(1.22 * s, 3.23, 0))
    lajsne.push(sipka([s * 2.53, 2.36, 1.48], [0, 4.08, 1.48], 0.095))
    for (let i = 0; i < 11; i++) rogovi.push(kutija(s * (0.1 + i * 0.224), 4.13 - i * 0.15, 0, 0.24, 0.067, 3))
    prozori.push(kutija(s * 1.36, 1.36, 1.21, 0.9, 1, 0.05))
    lajsne.push(
      kutija(s * 1.36, 1.36, 1.26, 0.061, 1.1, 0.07),
      kutija(s * 1.36, 1.36, 1.26, 1, 0.067, 0.07),
      kutija(s * 1.36, 0.81, 1.28, 1.12, 0.12, 0.24),
    )
    for (const j of par) lajsne.push(kutija(s * 1.36 + j * 0.49, 1.36, 1.26, 0.081, 1.1, 0.09))
    lajsne.push(kutija(s * 2.11, 1.25, 1.21, 0.133, 2.55, 0.16))
    daske.push(kutija(s * 1.67, 0.18, 1.72, 1.47, 0.3, 0.94))
  }
  daske.push(kutija(1.47, 3.59, -0.42, 0.48, 1.83, 0.59))
  for (let i = 0; i < 7; i++) lajsne.push(kutija(1.47, 3.22 + i * 0.185, -0.42, 0.49, 0.026, 0.605))
  krov.push(kutija(1.47, 4.52, -0.42, 0.61, 0.16, 0.71))
  prozori.push(new T.CylinderGeometry(0.365, 0.365, 0.12, 32).rotateX(PI / 2).translate(0, 3, 1.22), kutija(0, 1.02, 1.21, 0.94, 2.04, 0.08))
  lajsne.push(new T.TorusGeometry(0.38, 0.059, 6, 32).translate(0, 3, 1.295), kutija(0, 3, 1.3, 0.068, 0.7, 0.08))
  for (let i = 0; i < 3; i++) lajsne.push(kutija(0, i * 0.092, 2.22 - i * 0.33, 1.9, 0.15, 0.43))
  g.add(mreza(daske, boja(0xa74c24)), mreza(lajsne, krem), mreza(krov, tamno), mreza(rogovi, lim), mreza(prozori, toplota))
  const dim = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: krug('#ffeccbaf', '#fff7eb59'), transparent: true, opacity: 0.58, depthWrite: false }),
    14,
  )
  const oblak = new T.Object3D()
  dim.frustumCulled = false
  g.add(dim)
  g.traverse(o => (o.castShadow = false))
  scena.add(g)
  return (s, svetlo, a) => {
    g.visible = s.kraj
    if (!g.visible) return
    const v = min(1.18, a * 1.23)
    g.scale.setScalar(v)
    g.position.set(a < 0.9 ? 0 : -1.12, 0.02, -3.42 - 14 * (1 - s.prelaz))
    for (let i = 0; i < 14; i++) {
      const t = (i / 14 + s.t * 0.26) % 1
      oblak.position.set(1.47 - 0.94 * t * t + 0.13 * sin(9 * t + s.t) * t, 4.61 + 2.4 * t, -0.42)
      oblak.scale.setScalar((0.23 + 1.29 * t) * sin(PI * t) ** 0.54)
      oblak.rotation.z = t * 4
      oblak.updateMatrix()
      dim.setMatrixAt(i, oblak.matrix)
    }
    dim.instanceMatrix.needsUpdate = true
    toplota.color.setHex(0xffbd5c).multiplyScalar(1 + 0.104 * sin(s.t * 3) + 0.052 * cos(s.t * 7.1))
    const x = g.position.x,
      z = g.position.z
    for (let j = 0; j < s.skupljeno; j++) {
      const u = (s.t - 1.12 - (2.82 * j) / max(1, s.skupljeno - 1)) / 0.91
      if (u < 0) break
      const f = min(1, u),
        k = f * f * (3 - 2 * f),
        luk = sin(f * PI)
      const red = Math.floor(j / 34),
        q = (j % 34) / 33
      const dx = (q - 0.5) * (red ? 4.28 : 4.97)
      const y = red ? 2.71 - red * 0.334 - 0.25 * sin(PI * q) : 3.96 - abs(dx) * 0.672
      const boja = j % 5 === 1 ? crvena : j % 5 === 2 ? plava : bela
      const str = j % 2 ? 1 : -1
      svetlo(
        (x + dx * v) * k + str * luk * v * (1.56 + 0.31 * cos(j)),
        0.42 * (1 - k) + y * v * k + luk * v * (1.92 + 0.47 * sin(j)),
        0.39 * (1 - k) + (z + v * 1.59) * k,
        0.081 * v * (1 + 0.41 * luk),
        boja,
        0.97 + sin(s.t * 3 + j) * 0.21 + luk * 0.5,
      )
    }
    for (const j of par)
      svetlo(
        x + (1.36 * j + 0.092 * cos(s.t * 2.47 + j)) * v,
        (1.36 + 0.04 * sin(s.t * 2.2)) * v,
        z + v * 1.34,
        0.53 * v,
        zlatna,
        0.54 + 0.09 * sin(s.t * 3.2 + j),
      )
    svetlo(x, 3 * v, z + v * 1.34, 0.4 * v, zlatna, 0.56)
  }
}

export function napraviStanice(scena) {
  const grupe = Array.from({ length: 5 }, () => new T.Group())
  scena.add(...grupe)
  const satelit = tanjir(1.6),
    mlin = vetrenjaca(3.4)
  const antene = serija(grupe[0], satelit.objekat, 10)
  const mlinovi = serija(grupe[1], mlin.objekat, 12)
  const luk = new T.Group(),
    klatno = satelit.glava.clone()
  luk.add(
    klatno,
    mreza(
      [
        sipka([-2.16, 0, 0], [-2.16, 3.87, 0], 0.094),
        sipka([-2.16, 3.81, 0], [0.23, 3.81, 0], 0.072),
        sipka([-2.16, 2.71, 0], [-1.08, 3.81, 0], 0.051),
        sipka([0, 3.81, 0], [0, 3.13, 0], 0.068),
      ],
      gvozdje,
    ),
  )
  luk.traverse(o => (o.castShadow = false))
  klatno.position.set(0, 3.15, 0)
  grupe[0].add(luk)
  const trube = serija(grupe[0], stub(2.15, 0), 6)
  const zabava = vasar(grupe[2]),
    kuca = dom(scena)
  const postolja = new T.InstancedMesh(new T.CylinderGeometry(0.065, 0.086, 0.13, 8), gvozdje, 64)
  const m = new T.Matrix4()
  postolja.frustumCulled = false
  scena.add(postolja)
  const stubovi = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.045, 2, 7), gvozdje, 26)
  stubovi.frustumCulled = false
  grupe[3].add(stubovi)
  let sklon = null
  return (s, svetlo, a) => {
    const tabla = +(a > 0.9 && (s.naslov || s.najava))
    sklon = sklon === null ? tabla : sklon + (tabla - sklon) * 0.06
    for (let i = 0; i < 5; i++) {
      const deo = grupe[i]
      const k = i === s.deo ? s.prelaz : i === s.od ? 1 - s.prelaz : 0
      deo.visible = k > 0 && !s.kraj && !s.sapat
      if (!deo.visible) continue
      deo.position.y = -12 * (1 - k)
      if (i === 0) {
        luk.visible = s.voznja && s.odjek > 0.82 && s.odjek < 2.87 && s.mirno === 1
        if (luk.visible) {
          const z = 20 - s.put,
            x = putanja(z, s.put) * 0.38
          luk.position.set(x, 0, z)
          klatno.rotation.set(PI - 0.33, 0.09, 0.54 * sin((s.odjek - 2.1) * 4.5))
          for (let j = 0; j < 14; j++) svetlo(x - 2.16 + j * 0.18, 3.71, z, 0.085, j % 2 ? bela : crvena, 1.3)
        }
      }
      if (i === 1) {
        for (let j = 0; j < 2; j++) {
          const str = j ? 1 : -1,
            z = s.voznja && s.mirno === 1 ? 20 - s.put : 23
          mlin.krila.rotation.z = str * (s.t * 5.72 + s.odjek * 0.62)
          mlinovi(10 + j, putanja(z, s.put) * 0.45 + str * 1.38, 0, z, PI - str * 0.16, 0.88)
        }
      }
      if (i === 2) zabava(s, svetlo, a)
      if (i === 0 || i === 1) {
        for (let j = 0; j < 10; j++) {
          const str = j % 2 ? 1 : -1
          const z = ((42 - j * 3.2 - s.put + 64) % 32) - 16
          const x =
            str * ((j % 3 === 0 ? 4.3 : 2.65) + s.brzina * 1.12 * max(0, 1 - abs(z + s.put - 20) / 7)) + putanja(z, s.put) * 0.45 + (str > 0 ? s.luk : z > -6 ? -6 * sklon : 0)
          const vel = 0.72 + 0.21 * (1 + sin(j * 38))
          if (i === 0) {
            satelit.glava.rotation.set(0.95 + 0.19 * s.puls + 0.22 * s.glas * sin(34 * s.t), -0.66 * str + 0.3 * sin(s.t * 1.6 + j) + s.glas * 0.28, 0)
            antene(j, x, -0.12, z, 0, vel)
          } else {
            mlin.krila.rotation.z = s.t * (j % 2 ? 2.7 : 3.3) + j + s.glas * 0.34
            mlinovi(j, x, 0, z, -str * 0.42, vel * 0.68)
          }
        }
        if (i === 0)
          for (let j = 0; j < 6; j++) {
            const z = ((38 - j * 5.35 - s.put + 64) % 32) - 16
            trube(j, putanja(z, s.put) + (j % 2 ? 2 + s.luk : z > -6 ? -2 - 6 * sklon : -2), 0, z, sin(j * 14), 0.8)
          }
      }
      if (i === 3) {
        for (let j = 0; j < 26; j++) {
          const z = ((j * 1.23 + 32 - s.put) % 32) - 16,
            x = putanja(z, s.put) + (j % 2 ? s.luk : 0) + (j % 2 ? 1 : -1) * (1.9 + sin(j * 31) * 0.58)
          const y = 0.66 + 0.52 * cos(j * 7.4)
          stubovi.setMatrixAt(j, m.makeTranslation(x, y - 1, z))
          svetlo(x, y + 0.1 + deo.position.y, z, 0.16, bela, 0.9 + s.glas)
        }
        stubovi.instanceMatrix.needsUpdate = true
      }
    }
    postolja.visible = !s.sapat
    postolja.count = s.brzina > 0.03 ? 64 : 32
    if (!s.sapat)
      for (let j = 0; j < postolja.count; j++) {
        const z = ((j * 2 + 32 + (j >= 32 ? 1 : 0) - s.put) % 32) - 16
        const x = putanja(z, s.put) + (j % 32 < 16 ? 1 : -1) * (1.04 + s.uzlet * 0.24 - s.brzina * 0.18)
        const y = s.uzlet * sin(z * 0.32 + (s.put * PI) / 16) * min(1, max(0, abs(z) - 3) * 0.09)
        postolja.setMatrixAt(j, m.makeTranslation(x, y + 0.046, z))
        const k = 0.71 + 0.46 * s.puls + 1.42 * s.glas + s.vatra * 0.62 + max(0, 1 - abs(s.talas - abs(z)))
        svetlo(x, y + 0.18, z, 0.135, zlatna, (k + s.udah * 0.72) * (j < 32 ? 1 : s.brzina))
      }
    postolja.instanceMatrix.needsUpdate = true
    kuca(s, svetlo, a)
  }
}
