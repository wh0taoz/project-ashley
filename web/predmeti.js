import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { slucajno, rdja, ploce } from './teksture.js'

const LAMPICA = 200
const r = slucajno(21)
const boja = x => new THREE.Color(x)

export const gvozdje = new THREE.MeshStandardMaterial({ map: rdja('#7c6f78', 4), roughness: 0.75, metalness: 0.45 })
const limena = new THREE.MeshStandardMaterial({ map: ploce(), roughness: 0.7, metalness: 0.15, side: THREE.DoubleSide })
const bakar = new THREE.MeshStandardMaterial({ map: rdja('#b9683f', 12), roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide })

export function sipka(a, b, d) {
  const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b)
  const g = new THREE.CylinderGeometry(d, d, u.distanceTo(v), 6)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize()))
  const s = u.add(v).multiplyScalar(0.5)
  return g.translate(s.x, s.y, s.z)
}

export function mreza(geometrije, materijal) {
  const o = new THREE.Mesh(mergeGeometries(geometrije.map(g => g.index ? g.toNonIndexed() : g)), materijal)
  o.castShadow = o.receiveShadow = true
  return o
}

function toranj(h, dole, gore, debljina) {
  const delovi = []
  const n = Math.round(h / 1.15)
  const ugao = (y, i) => {
    const a = THREE.MathUtils.lerp(dole, gore, y / h)
    return [[-a, y, -a], [a, y, -a], [a, y, a], [-a, y, a]][i % 4]
  }
  for (let k = 0; k < n; k++) {
    const y = (k / n) * h, y2 = ((k + 1) / n) * h
    for (let i = 0; i < 4; i++) {
      delovi.push(sipka(ugao(y, i), ugao(y2, i), debljina))
      delovi.push(sipka(ugao(y, i), ugao(y2, i + 1), debljina * 0.55))
      delovi.push(sipka(ugao(y2, i), ugao(y2, i + 1), debljina * 0.6))
    }
  }
  return mreza(delovi, gvozdje)
}

export function napraviPredajnik() {
  const g = new THREE.Group()
  const h = 15
  g.add(toranj(h, 1.35, 0.2, 0.05))
  g.add(mreza([sipka([0, h, 0], [0, h + 2.4, 0], 0.035)], gvozdje))
  const lampe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ fog: false }), LAMPICA)
  const ugasena = boja('#4a4456'), upaljena = boja('#ffc476').multiplyScalar(2.6), moja = boja('#ff7a3c').multiplyScalar(4)
  const m = new THREE.Object3D()
  for (let i = 0; i < LAMPICA; i++) {
    const y = 0.5 + (i / LAMPICA) * (h - 0.6)
    const a = THREE.MathUtils.lerp(1.35, 0.2, y / h) + 0.07
    const t = ((i * 0.37) % 1) * 2 - 1
    m.position.set(...[[t * a, y, a], [a, y, t * a], [t * a, y, -a], [-a, y, t * a]][i % 4])
    m.updateMatrix()
    lampe.setMatrixAt(i, m.matrix)
    lampe.setColorAt(i, ugasena)
  }
  g.add(lampe)
  return {
    objekat: g,
    upali(ljudi, imaMoja) {
      for (let i = 0; i < LAMPICA; i++) lampe.setColorAt(i, i < ljudi ? (imaMoja && i === Math.min(ljudi, LAMPICA) - 1 ? moja : upaljena) : ugasena)
      lampe.instanceColor.needsUpdate = true
    },
  }
}

export function tanjir(vel) {
  const g = new THREE.Group()
  g.add(toranj(vel * 1.25, vel * 0.34, vel * 0.16, vel * 0.02))
  const glava = new THREE.Group()
  const tacke = []
  for (let i = 0; i <= 16; i++) tacke.push(new THREE.Vector2((i / 16) * vel, (i / 16) ** 2 * vel * 0.36))
  const casa = new THREE.Mesh(new THREE.LatheGeometry(tacke, 40), limena)
  casa.castShadow = true
  glava.add(casa)
  const rebra = []
  for (let i = 0; i < 3; i++) {
    const u = (i / 3) * Math.PI * 2
    rebra.push(sipka([Math.cos(u) * vel * 0.8, vel * 0.24, Math.sin(u) * vel * 0.8], [0, vel * 0.86, 0], vel * 0.013))
  }
  rebra.push(new THREE.SphereGeometry(vel * 0.07, 12, 10).translate(0, vel * 0.86, 0))
  rebra.push(new THREE.TorusGeometry(vel, vel * 0.018, 8, 48).rotateX(Math.PI / 2).translate(0, vel * 0.36, 0))
  glava.add(mreza(rebra, gvozdje))
  glava.position.y = vel * 1.32
  glava.rotation.order = 'YXZ'
  g.add(glava)
  return { objekat: g, glava }
}

function zvucnik() {
  const t = []
  for (let i = 0; i <= 14; i++) t.push(new THREE.Vector2(0.05 + (i / 14) ** 2.2 * 0.3, (i / 14) * 0.62))
  return new THREE.Mesh(new THREE.LatheGeometry(t, 28), bakar)
}

export function stub(h, okret) {
  const g = new THREE.Group()
  g.add(mreza([sipka([0, -0.4, 0], [0, h, 0], 0.05), sipka([-0.6, h - 0.35, 0], [0.6, h - 0.35, 0], 0.03)], gvozdje))
  for (const x of [-0.5, 0.5]) {
    const z = zvucnik()
    z.castShadow = true
    z.position.set(x, h - 0.32, 0)
    z.rotation.set(Math.PI / 2 + 0.35, 0, -x * 0.9)
    g.add(z)
  }
  g.rotation.y = okret
  return g
}

export function zica(a, b) {
  const s = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5)
  s.y -= a.distanceTo(b) * 0.1
  const k = new THREE.QuadraticBezierCurve3(a, s, b)
  return new THREE.Mesh(new THREE.TubeGeometry(k, 24, 0.013, 5), gvozdje)
}

export function postoljeTable(listici) {
  const w = 2.72, h = 1.47, d = 0.1
  const g = new THREE.Group()
  const slova = new THREE.MeshStandardMaterial({ map: listici, emissiveMap: listici, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.24 })
  const lice = new THREE.Mesh(new THREE.PlaneGeometry(w, h), slova)
  lice.position.z = 0.092
  g.add(lice)
  const okvir = new THREE.MeshStandardMaterial({ color: '#2c6668', roughness: 0.48, metalness: 0.25 })
  const kutija = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z)
  g.add(mreza([
    kutija(w + d * 2, h + d * 2, 0.14, 0, 0, 0.005),
    kutija(w + d * 2, d, 0.24, 0, h / 2 + d / 2, 0.05), kutija(w + d * 2, d, 0.24, 0, -h / 2 - d / 2, 0.05),
    kutija(d, h, 0.24, -w / 2 - d / 2, 0, 0.05), kutija(d, h, 0.24, w / 2 + d / 2, 0, 0.05),
  ], okvir))
  g.add(mreza([sipka([-w * 0.36, -h / 2, -0.03], [-w * 0.36, -5, -0.03], 0.045), sipka([w * 0.36, -h / 2, -0.03], [w * 0.36, -5, -0.03], 0.045), sipka([-w * 0.36, -h / 2 - 0.3, -0.03], [w * 0.36, -h / 2 - 1.1, -0.03], 0.02)], gvozdje))
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: boja('#ffd79a').multiplyScalar(1.9) }))
    s.position.set(x, h / 2 + 0.24, 0.2)
    g.add(s, mreza([sipka([x, h / 2 + 0.08, 0.05], [x, h / 2 + 0.28, 0.2], 0.012)], gvozdje))
  }
  const svetlo = new THREE.PointLight('#ffcf92', 1.2, 5, 1.6)
  svetlo.position.set(0, h / 2 + 0.2, 0.7)
  g.add(svetlo)
  return g
}

export function telefon() {
  const g = new THREE.Group()
  const crveno = new THREE.MeshPhysicalMaterial({ color: '#c8452f', roughness: 0.32, clearcoat: 0.6 })
  const t = [[0, 0], [0.17, 0], [0.18, 0.03], [0.15, 0.09], [0.1, 0.15], [0.07, 0.17], [0, 0.17]].map(v => new THREE.Vector2(...v))
  const telo = new THREE.Mesh(new THREE.LatheGeometry(t, 36), crveno)
  telo.scale.z = 0.86
  g.add(telo)
  const broj = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.014, 32), new THREE.MeshStandardMaterial({ color: '#f0e2c6', roughness: 0.4 }))
  broj.position.set(0, 0.095, 0.112)
  broj.rotation.x = 0.82
  g.add(broj)
  for (let i = 0; i < 10; i++) {
    const u = -0.6 + i * 0.52
    const rupa = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.016, 12), new THREE.MeshStandardMaterial({ color: '#2a2023' }))
    rupa.position.set(Math.cos(u) * 0.052, 0.0012, Math.sin(u) * 0.052)
    broj.add(rupa)
  }
  const luk = new THREE.CatmullRomCurve3([[-0.2, 0.17, 0], [-0.14, 0.225, 0], [0, 0.24, 0], [0.14, 0.225, 0], [0.2, 0.17, 0]].map(v => new THREE.Vector3(...v)))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(luk, 30, 0.024, 12), crveno))
  for (const x of [-0.2, 0.2]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 0.05, 24), crveno)
    s.position.set(x, 0.155, 0)
    g.add(s)
  }
  const kabl = []
  for (let i = 0; i < 160; i++) kabl.push(new THREE.Vector3(0.17 + i * 0.0032, 0.02 + Math.sin(i * 0.9) * 0.013, -0.04 + Math.cos(i * 0.9) * 0.013 - (i / 160) ** 2 * 0.2))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kabl), 500, 0.005, 6), crveno))
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
  return g
}

const OBLICI = {
  levo: { w: 512, h: 190, v: 1.2, tacke: [[6, 95], [84, 6], [506, 6], [506, 184], [84, 184]], x: 284, y: 95, p: 150 },
  desno: { w: 512, h: 190, v: 1.2, tacke: [[506, 95], [428, 6], [6, 6], [6, 184], [428, 184]], x: 228, y: 95, p: 150 },
  napred: { w: 512, h: 260, v: 1.35, tacke: [[256, 6], [400, 78], [506, 78], [506, 254], [6, 254], [6, 78], [112, 78]], x: 256, y: 168, p: 118 },
  nazad: { w: 512, h: 260, v: 1.35, tacke: [[256, 254], [400, 182], [506, 182], [506, 6], [6, 6], [6, 182], [112, 182]], x: 256, y: 92, p: 128 },
  stop: { w: 380, h: 380, v: 1.45, tacke: [[114, 6], [266, 6], [374, 114], [374, 266], [266, 374], [114, 374], [6, 266], [6, 114]], x: 190, y: 190, p: 142, crveno: true },
}

export function napraviZnak(ime, font) {
  const o = OBLICI[ime]
  const c = document.createElement('canvas')
  c.width = o.w
  c.height = o.h
  const g = c.getContext('2d')
  const crtaj = uvuci => {
    g.beginPath()
    o.tacke.forEach(([x, y]) => g.lineTo(o.w / 2 + (x - o.w / 2) * (1 - uvuci / o.w), o.h / 2 + (y - o.h / 2) * (1 - uvuci / o.h)))
    g.closePath()
  }
  crtaj(0)
  g.fillStyle = '#f7ead0'
  g.fill()
  crtaj(26)
  g.fillStyle = o.crveno ? '#c23a28' : '#1d5a5c'
  g.fill()
  g.fillStyle = '#fff3dc'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = font.replace('#', o.p)
  const m = g.measureText('N')
  g.fillText(ime.toUpperCase(), o.x, o.y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const ploca = new THREE.Mesh(
    new THREE.PlaneGeometry(o.v, (o.v * o.h) / o.w),
    new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.1, alphaTest: 0.5, side: THREE.DoubleSide }),
  )
  ploca.castShadow = true
  const objekat = new THREE.Group()
  objekat.add(ploca)
  if (ime === 'napred') objekat.add(mreza([sipka([-0.95, -3, -0.06], [-0.95, 0.1, -0.06], 0.035), sipka([0.95, -3, -0.06], [0.95, 0.1, -0.06], 0.035), sipka([-0.95, 0.06, -0.06], [0.95, 0.06, -0.06], 0.028)], gvozdje))
  else objekat.add(mreza([sipka([0, -3, -0.06], [0, 0, -0.06], 0.035)], gvozdje))
  return { objekat, ploca }
}

const slama = new THREE.MeshStandardMaterial({ map: rdja('#d9b45c', 8), roughness: 1 })
const prucje = new THREE.MeshStandardMaterial({ color: '#8f5f30', roughness: 1 })
const platnoVetra = new THREE.MeshStandardMaterial({ color: '#ff7d3a', roughness: 0.8, side: THREE.DoubleSide })
const beloPlatno = new THREE.MeshStandardMaterial({ color: '#fff1da', roughness: 0.8, side: THREE.DoubleSide })
const kamenMat = new THREE.MeshStandardMaterial({ map: rdja('#9b8b91', 15), roughness: 1, flatShading: true })

function oblikKamena() {
  const g = new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  const pomak = {}
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join()
    pomak[k] ??= 0.75 + r() * 0.45
    p.setXYZ(i, p.getX(i) * pomak[k], p.getY(i) * pomak[k] * 0.62, p.getZ(i) * pomak[k])
  }
  g.computeVertexNormals()
  return g
}
const kamen = oblikKamena()

export function kamenje(mesta) {
  const o = new THREE.InstancedMesh(kamen, kamenMat, mesta.length)
  const m = new THREE.Object3D()
  mesta.forEach(([x, y, z, v], i) => {
    m.position.set(x, y, z)
    m.rotation.set(r(), r() * 6, r())
    m.scale.setScalar(v)
    m.updateMatrix()
    o.setMatrixAt(i, m.matrix)
  })
  o.castShadow = o.receiveShadow = true
  return o
}

export function prepreka(vrsta) {
  const g = new THREE.Group()
  if (vrsta === 'kamenje') {
    g.add(kamenje([[0, 0.25, 0, 0.62], [-0.75, 0.15, 0.1, 0.46], [0.7, 0.18, -0.05, 0.52], [0.3, 0.75, 0, 0.36], [-0.35, 0.65, 0.05, 0.34], [-0.2, 0.1, 0.55, 0.26], [0.5, 0.08, 0.5, 0.22], [1.2, 0.05, 0.2, 0.24]]))
    g.add(mreza([sipka([-0.5, 0.5, 0.2], [0.9, 1.7, -0.3], 0.03), sipka([0.2, 1.1, -0.05], [0.65, 0.95, 0.35], 0.02), sipka([0.45, 1.32, -0.14], [0.85, 1.12, 0.2], 0.02)], gvozdje))
  } else {
    for (const [x, y, z, u] of [[-0.62, 0.48, 0, 0.1], [0.62, 0.48, 0.05, -0.12], [0, 1.28, 0, 0.04]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 26), slama)
      b.rotation.set(Math.PI / 2, 0, u)
      b.position.set(x, y, z)
      b.castShadow = b.receiveShadow = true
      g.add(b)
      for (const s of [-0.28, 0.28]) {
        const k = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.012, 6, 30), gvozdje)
        k.position.set(x, y, z + s)
        g.add(k)
      }
    }
  }
  return g
}

export function vetrenjaca(h) {
  const objekat = new THREE.Group()
  objekat.add(toranj(h, 0.75, 0.16, 0.035))
  const glava = new THREE.Group()
  glava.position.y = h + 0.1
  const krila = new THREE.Group()
  krila.position.z = 0.35
  const lopatice = []
  for (let i = 0; i < 14; i++) {
    const l = new THREE.PlaneGeometry(0.24, 0.95).rotateY(0.5).translate(0, 0.82, 0).rotateZ((i / 14) * Math.PI * 2)
    lopatice.push(l)
  }
  krila.add(mreza(lopatice, limena))
  krila.add(mreza([new THREE.TorusGeometry(0.4, 0.02, 6, 30), new THREE.TorusGeometry(1.1, 0.018, 6, 40), new THREE.SphereGeometry(0.1, 12, 10)], gvozdje))
  glava.add(krila, mreza([sipka([0, 0, 0.35], [0, 0, -1.3], 0.03)], gvozdje))
  const rep = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55).rotateY(Math.PI / 2).translate(0, 0.02, -1.5), platnoVetra)
  rep.castShadow = true
  glava.add(rep)
  objekat.add(glava)
  return { objekat, glava, krila }
}

export function vreca(h) {
  const objekat = new THREE.Group()
  objekat.add(mreza([sipka([0, -0.4, 0], [0, h, 0], 0.035)], gvozdje))
  const delovi = []
  let nosi = objekat
  for (let i = 0; i < 5; i++) {
    const zglob = new THREE.Group()
    zglob.position.set(0, i ? 0 : h - 0.12, i ? 0.3 : 0)
    const a = 0.17 - i * 0.02
    const p = new THREE.Mesh(new THREE.CylinderGeometry(a - 0.02, a, 0.3, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.15), i % 2 ? beloPlatno : platnoVetra)
    p.castShadow = true
    zglob.add(p)
    nosi.add(zglob)
    nosi = zglob
    delovi.push(zglob)
  }
  return { objekat, delovi }
}

function vagon(tovar) {
  const g = new THREE.Group()
  const kutija = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z)
  g.add(mreza([kutija(4.2, 0.2, 1.7, 0, 0.62, 0), kutija(4.2, 0.55, 0.08, 0, 0.95, 0.82), kutija(4.2, 0.55, 0.08, 0, 0.95, -0.82), kutija(0.08, 0.55, 1.7, 2.06, 0.95, 0), kutija(0.08, 0.55, 1.7, -2.06, 0.95, 0)], vagonMat))
  const tockovi = []
  for (const x of [-1.4, -0.75, 0.75, 1.4]) for (const z of [-0.75, 0.75]) tockovi.push(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20).rotateX(Math.PI / 2).translate(x, 0.32, z))
  g.add(mreza(tockovi, gvozdje))
  if (tovar === 0) {
    const t = tanjir(0.95)
    t.objekat.position.set(0, 0.2, 0)
    t.glava.rotation.set(0.7, 0.6, 0)
    g.add(t.objekat)
  } else if (tovar === 1) {
    for (const x of [-1.2, 0, 1.2]) {
      const z = zvucnik()
      z.scale.setScalar(1.7)
      z.position.set(x, 0.75, 0)
      z.rotation.set(0.2, 0, x * 0.3)
      g.add(z)
    }
  } else for (const x of [-1.3, -0.1, 1.2]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85 + (x > 0 ? 0.35 : 0), 1.1), x < -1 ? limena : bakar)
    b.position.set(x, 1.25, 0)
    b.castShadow = true
    g.add(b)
  }
  return g
}
const vagonMat = new THREE.MeshStandardMaterial({ map: rdja('#a8482f', 22), roughness: 0.7, metalness: 0.25 })
const lokMat = new THREE.MeshStandardMaterial({ map: rdja('#2c6668', 23), roughness: 0.5, metalness: 0.35 })

function lokomotiva() {
  const g = new THREE.Group()
  const kutija = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z)
  g.add(mreza([kutija(4.6, 0.3, 1.8, 0, 0.65, 0), kutija(1.5, 1.7, 1.7, -1.4, 1.6, 0), new THREE.CylinderGeometry(0.68, 0.68, 2.8, 28).rotateZ(Math.PI / 2).translate(0.75, 1.4, 0)], lokMat))
  g.add(mreza([kutija(1.8, 0.1, 2, -1.4, 2.5, 0), new THREE.CylinderGeometry(0.24, 0.15, 0.8, 18).translate(1.6, 2.35, 0), new THREE.TorusGeometry(0.69, 0.035, 8, 30).rotateY(Math.PI / 2).translate(0.2, 1.4, 0), new THREE.TorusGeometry(0.69, 0.035, 8, 30).rotateY(Math.PI / 2).translate(1.3, 1.4, 0)], bakar))
  const tockovi = []
  for (const x of [-1.5, -0.4, 0.7, 1.7]) for (const z of [-0.78, 0.78]) tockovi.push(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24).rotateX(Math.PI / 2).translate(x, 0.44, z))
  g.add(mreza(tockovi, gvozdje))
  const far = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: boja('#ffe2a0').multiplyScalar(2.2) }))
  far.position.set(2.2, 1.45, 0)
  const prozor = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ color: boja('#ffcf8a').multiplyScalar(1.3) }))
  prozor.position.set(-1.4, 1.95, 0.86)
  g.add(far, prozor)
  return g
}

export function napraviVoz() {
  const g = new THREE.Group()
  g.add(lokomotiva())
  for (let i = 0; i < 6; i++) {
    const v = vagon(i % 3)
    v.position.x = -5 - i * 4.7
    g.add(v)
  }
  return g
}

export function napraviKotrljane() {
  const delovi = []
  for (let i = 0; i < 16; i++) {
    const t = new THREE.TorusGeometry(0.5 + r() * 0.14, 0.024, 4, 22, 3 + r() * 3)
    t.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)))
    delovi.push(t)
  }
  const oblik = mergeGeometries(delovi)
  const g = new THREE.Group()
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Mesh(oblik, prucje)
    o.castShadow = true
    o.position.set(-i * 2.6 - r() * 1.4, 0, (r() - 0.5) * 2)
    o.scale.setScalar(0.8 + r() * 0.7)
    o.userData = { faza: r() * 6, z: o.position.z }
    g.add(o)
  }
  return g
}

export function napraviRampu(pruga) {
  const g = new THREE.Group()
  const stubici = []
  for (const x of [-1.5, 1.5]) stubici.push(sipka([x, -0.3, 0], [x, 1.15, 0], 0.07))
  g.add(mreza(stubici, gvozdje))
  const ruke = [-1, 1].map(s => {
    const z = new THREE.Group()
    z.position.set(s * 1.5, 0.95, 0.06)
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.05), i % 2 ? beloPlatno : crvenaBoja)
      b.position.x = -s * (0.14 + i * 0.28)
      b.castShadow = true
      z.add(b)
    }
    g.add(z)
    return { z, s }
  })
  const svetla = [-1.5, 1.5].map(x => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: '#4a1a16' }))
    s.position.set(x, 1.3, 0.05)
    g.add(s)
    return s
  })
  if (pruga) {
    const sine = [], pragovi = []
    for (const z of [-0.75, 0.75]) sine.push(new THREE.BoxGeometry(110, 0.12, 0.09).translate(0, 0.07, -2.3 + z))
    for (let x = -55; x < 55; x += 0.75) pragovi.push(new THREE.BoxGeometry(0.26, 0.08, 2.3).translate(x, 0, -2.3))
    g.add(mreza(sine, gvozdje), mreza(pragovi, pragMat))
  }
  return { objekat: g, ruke, svetla }
}
const crvenaBoja = new THREE.MeshStandardMaterial({ color: '#d23f2a', roughness: 0.5 })
const pragMat = new THREE.MeshStandardMaterial({ map: rdja('#5b453d', 9), roughness: 1 })

export function napraviNovine(font) {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = '#f1e6cf'
  g.fillRect(0, 0, 384, 512)
  g.fillStyle = '#2c2522'
  g.textAlign = 'center'
  g.font = font.replace('#', 84)
  g.fillText('VETAR', 192, 92)
  g.fillRect(24, 112, 336, 5)
  g.font = font.replace('#', 34)
  g.fillText('ODNEO NOVINE', 192, 158)
  g.fillStyle = '#8d8172'
  g.fillRect(24, 182, 160, 120)
  for (let i = 0; i < 22; i++) g.fillRect(i < 8 ? 204 : i % 2 ? 24 : 204, i < 8 ? 184 + i * 15 : 322 + ((i - 8) >> 1) * 24, 130 + r() * 26, 6)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const p = new THREE.PlaneGeometry(0.62, 0.82, 12, 14)
  const a = p.attributes.position
  for (let i = 0; i < a.count; i++) a.setZ(i, -(a.getX(i) ** 2) * 1.3 - Math.max(0, -a.getY(i)) ** 2 * 0.5 + Math.sin(a.getY(i) * 14) * 0.012)
  p.computeVertexNormals()
  const o = new THREE.Mesh(p, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }))
  o.castShadow = true
  o.visible = false
  return o
}
