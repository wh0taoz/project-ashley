import * as T from 'three'
import { slucajno, krug } from './teksture.js'

const { sin, cos, PI, abs, min, max, floor } = Math
const bela = 0xfff3b6,
  zuta = 0xffb43b,
  rumena = 0xff5320,
  nebo = 0x77d3ff
const ceo = x => max(0, min(1, x))
const deo = x => x - floor(x)

export function napraviVarnice(scena, robot) {
  const g = new T.BufferGeometry()
  const polozaji = new T.BufferAttribute(new Float32Array(2048 * 3), 3)
  const nijanse = new T.BufferAttribute(new Float32Array(2048 * 3), 3)
  const jacina = new T.BufferAttribute(new Float32Array(2048 * 2), 2)
  g.setAttribute('position', polozaji)
  g.setAttribute('nijansa', nijanse)
  g.setAttribute('sjaj', jacina)
  const visina = { value: 1 }
  const tacke = new T.Points(
    g,
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      uniforms: { visina },
      vertexShader: `attribute vec3 nijansa;
      attribute vec2 sjaj;
      uniform float visina;
      varying vec4 boja;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(sjaj.x*2.8*visina*projectionMatrix[1][1]/max(.15,-p.z),1.,230.);
        boja=vec4(nijansa,sjaj.y);
      }`,
      fragmentShader: `varying vec4 boja;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        if(d>1.) discard;
        float telo=1.-smoothstep(.013,.042,d);
        float oreol=(1.-d)*(1.-d)/(.94+33.*d);
        gl_FragColor=vec4(mix(boja.rgb,vec3(1.,.88,.54),telo*.68),boja.a*(telo+oreol*.57));
      }`,
    }),
  )
  tacke.frustumCulled = false
  tacke.renderOrder = 3
  scena.add(tacke)
  let n = 0
  const boja = new T.Color()
  function svetlo(x, y, z, r, b, j) {
    if (j < 0.01 || r < 0.001 || n >= 2048) return
    polozaji.setXYZ(n, x, y, z)
    boja.setHex(b, T.LinearSRGBColorSpace)
    nijanse.setXYZ(n, boja.r, boja.g, boja.b)
    jacina.setXY(n++, r, j)
  }
  const senka = new T.Mesh(
    new T.PlaneGeometry(1.9, 1.14),
    new T.MeshBasicMaterial({ map: krug('#130d0a', '#130d0ade'), transparent: true, depthWrite: false }),
  )
  senka.rotation.x = -PI / 2
  senka.renderOrder = -2
  scena.add(senka)
  const r = slucajno(482)
  const semenke = Array.from({ length: 220 }, () => ({ a: r(), b: r(), c: r(), d: r() }))
  const tragovi = []
  const sjaj = krug('#ffe28c', '#ff710ba8')
  const tragMat = new T.MeshBasicMaterial({ map: sjaj, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  for (let j = 0; j < 2; j++) {
    const trag = new T.Mesh(new T.PlaneGeometry(1, 1), tragMat)
    trag.rotation.x = -PI / 2
    trag.renderOrder = -1
    scena.add(trag)
    tragovi.push(trag)
  }
  const krugovi = []
  for (let j = 0; j < 4; j++) {
    const o = new T.Mesh(
      new T.RingGeometry(0.961, 1, 60),
      new T.MeshBasicMaterial({
        color: j === 3 ? 0xffb648 : 0xffd070,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    o.material.forceSinglePass = true
    scena.add(o)
    krugovi.push(o)
  }
  const magla = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: krug('#fffdf7d6', '#ffdfbc94'),
      transparent: true,
      depthWrite: false,
      opacity: 0.74,
    }),
    46,
  )
  magla.frustumCulled = false
  scena.add(magla)
  const munje = new T.Group()
  for (const str of [-1, 1]) {
    const p = []
    for (let j = 0; j < 19; j++) p.push(new T.Vector3(str * 2.04 + r() * 0.54 + sin(j) * 0.17, j * 0.46, -7))
    munje.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 35, 0.019, 4), new T.MeshBasicMaterial({ color: 0xe5feff, fog: false })))
  }
  scena.add(munje)
  const kolo = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, map: krug('#fff', '#ffffffaa') }),
    180,
  )
  const m = new T.Object3D()
  kolo.frustumCulled = false
  kolo.setColorAt(0, boja)
  scena.add(kolo)
  const orijentacija = new T.Matrix4(),
    pravac = new T.Vector3(),
    vrh = new T.Vector3(),
    oko = new T.Vector3()
  function prikazi(s, kamera, h) {
    visina.value = h
    const o = robot.objekat,
      p = o.position,
      t = s.t
    senka.position.set(p.x, 0.021, p.z + 0.095 * (1 - s.brzina))
    senka.material.opacity = (s.sapat ? 0.24 : 0.87) * max(0.23, 1 - p.y * 3)
    senka.scale.set(1 + p.y, 1.42 + p.y, 1)
    o.updateMatrixWorld()
    oko.set(0, 0, 150).applyMatrix4(robot.oko.matrixWorld)
    vrh.set(0, 0, 225).applyMatrix4(robot.rog.matrixWorld)
    pravac.set(0, 0, 1).transformDirection(robot.rog.matrixWorld)
    svetlo(oko.x, oko.y, oko.z, 0.119 + s.glas * 0.076 + s.udah * 0.086, zuta, s.sapat ? 0.95 : 0.34 + 0.25 * s.glas + 0.61 * s.udah)
    const nalet = s.voznja && s.mirno === 1 && s.odjek > 0.84 && s.odjek < 2.8
    magla.visible = nalet && s.deo === 4
    if (magla.visible) {
      for (let j = 0; j < 46; j++) {
        const q = semenke[j],
          z = 20 - s.put + (q.b - 0.5) * 5.6
        const kraj = min(1, max(0, (z + 5) * 0.65))
        const x = (j % 2 ? 1 : -1) * (0.94 + q.c * 1.6)
        m.position.set(x, q.a * 2.3 - 0.28, z)
        m.scale.setScalar((1.84 + q.d * 2.29) * kraj)
        m.quaternion.copy(kamera.quaternion)
        m.updateMatrix()
        magla.setMatrixAt(j, m.matrix)
      }
      magla.instanceMatrix.needsUpdate = true
    }
    if (nalet && s.deo === 3) {
      for (let j = 0; j < 218; j++) {
        const q = semenke[j],
          z = 20 - s.put + q.c * 11 - 5.5
        const ugao = q.d * 6.28 + z * 0.56 + t * 2.4
        const l = 0.92 + q.a * 1.1
        svetlo(
          cos(ugao) * l,
          1.18 + sin(ugao) * l * 0.77,
          z,
          0.037 + q.b * 0.062,
          j % 3 ? bela : 0x91ffb9,
          (0.84 + 0.38 * cos(j + t * 6)) * min(1, (z + 4) * 0.54),
        )
      }
    }
    munje.visible = s.grom > 0.12
    for (let j = 0; j < 3; j++) {
      const u = deo(t * 2.7 - j / 3)
      const prsten = krugovi[j]
      prsten.visible = s.glas > 0.023
      prsten.position.copy(vrh).addScaledVector(pravac, u * (0.12 + 0.56 * s.glas))
      prsten.quaternion.setFromRotationMatrix(orijentacija.extractRotation(robot.rog.matrixWorld))
      prsten.scale.setScalar(0.112 + u * (0.19 + 0.36 * s.glas))
      prsten.material.opacity = (1 - u) * s.glas
    }
    const udar = krugovi[3]
    udar.visible = s.odjek < 1.8 || s.vika
    udar.rotation.x = -PI / 2
    udar.position.set(0, 0.088, s.voznja ? -s.put : 0)
    udar.scale.setScalar(0.24 + s.talas)
    udar.material.opacity = 0.85 * (1 - ceo(s.vika ? s.f : s.odjek / 1.8)) * s.mirno
    const cestice = s.deo === 3 || s.sapat || s.kraj
    for (let j = 0; j < (cestice ? 182 : 56); j++) {
      const q = semenke[j]
      const x = (q.a - 0.5) * 12 + 0.27 * sin(t + q.d * 9),
        y = q.b ** 2 * 3.1 + 0.145 + 0.15 * sin(2 * t + q.c * 22)
      const z = ((q.c * 15 + 32 - s.put) % 15) - 11
      svetlo(
        x,
        y,
        z,
        cestice ? 0.03 + 0.042 * q.d : 0.018,
        cestice && j % 4 === 0 ? 0x97ffcb : bela,
        (0.53 + 0.43 * sin(t * 3.3 + j)) * (cestice ? 1 : 0.56),
      )
    }
    const f = s.f
    const plamen = s.vatra * s.svetlost + 0.22 * s.udah + 0.57 * s.izlet
    const duzina = 0.68 + plamen * 1.65 + s.brzina * 3.7
    tragMat.opacity = min(1, plamen * 1.5 + s.brzina * 0.7 + (s.izvodi && !s.sapat ? 0.24 : 0))
    for (let j = 0; j < 2; j++) {
      const trag = tragovi[j]
      trag.position.set(p.x + (j ? 0.41 : -0.41), 0.031, p.z + duzina * (0.21 - 0.53 * s.brzina))
      trag.scale.set(0.22 + plamen * 0.26, duzina, 1)
      trag.rotation.z = o.rotation.z * 0.74
      trag.visible = tragMat.opacity > 0.01
    }
    const dim = s.izvodi && !s.koci && !s.sapat ? f : 1
    let br = 0
    for (let j = 0; j < 92; j++) {
      const q = semenke[j],
        str = j % 2 ? 1 : -1
      const z = deo(t * (1.15 + q.c) + q.d)
      const x = p.x + str * (0.407 + z * (q.a - 0.2) * 0.55)
      const y = 0.044 + sin(z * PI) * 0.39 * q.c
      svetlo(x, y, p.z + z * (1.27 - s.brzina * 5.27), 0.037 + q.a * 0.027, j % 3 ? zuta : rumena, (1 - z) * (plamen + s.brzina) * 1.24)
      if (j < 36 && (dim < 0.86 || s.brzina > 0.01)) {
        const k = s.brzina > 0.01 ? z : dim
        const l = (1 - k) * (0.16 + 0.16 * q.b)
        m.position.set(p.x + str * (0.42 + k * q.b * 0.56), 0.038 + k * 0.33 * q.d, p.z + k * (0.65 - s.brzina * 3.05) * q.a)
        m.scale.set(l * 1.55, l, 1)
        m.quaternion.copy(kamera.quaternion)
        m.updateMatrix()
        kolo.setMatrixAt(br, m.matrix)
        kolo.setColorAt(br++, boja.setHex(0xd39458))
      }
      if (s.izvodi && !s.sapat && !s.koci && j < 38) {
        const u = ceo(f * 1.23 - q.d * 0.31)
        svetlo(
          p.x + str * (0.39 + u * (q.c - 0.32) * 0.4),
          0.038 + sin(u * PI) * q.b * 0.18,
          p.z + 0.12 + u * (0.65 + 0.89 * q.a),
          0.014 + q.d * 0.02,
          j % 3 ? zuta : rumena,
          (1 - u) * (0.38 + s.glas * 0.43 + s.vatra * 0.51),
        )
      }
      if (s.rafal < 0.76 && j < 44) {
        const u = s.rafal,
          a = q.a * PI * 2,
          l = 0.55 + u * q.c * 1.04
        svetlo(
          p.x + cos(a) * l,
          p.y + 0.44 + sin(a) * l + u * (0.95 - u),
          p.z - 0.21 + q.d * 0.3,
          0.036 * (1 - u),
          s.pad < 0.76 ? rumena : j % 3 ? bela : zuta,
          (1.01 - u) * s.mirno,
        )
      }
    }
    if (s.brzina > 0.18 || s.vika || s.deo === 1) {
      for (let j = 0; j < 92; j++) {
        const q = semenke[j],
          k = max(s.brzina, s.vika ? 0.85 : 0.32) * s.mirno
        m.position.set((q.a - 0.5) * 9, q.b * 3.35, deo(q.c - t * 0.31 - s.put * 0.065) * 16 - 11)
        m.scale.set(0.016, k * (0.44 + q.d * 1.14), 1)
        m.rotation.set(s.vika ? 0.06 : PI / 2, 0, s.vika ? -0.56 : s.brzina > 0.18 ? 0.003 : 1.4)
        m.updateMatrix()
        kolo.setMatrixAt(br, m.matrix)
        kolo.setColorAt(br++, boja.setHex(s.vika ? nebo : bela))
      }
    }
    kolo.count = br
    kolo.instanceMatrix.needsUpdate = true
    if (kolo.instanceColor) kolo.instanceColor.needsUpdate = true
    if ((s.deo === 4 || s.kraj) && !s.sapat) {
      for (let j = 0; j < 6; j++) {
        const u = deo(t * 0.52 + j * 0.37)
        const x = (j % 2 ? 1 : -1) * (1.38 + j * 0.86),
          y = 2.2 + 1.54 * sin(j * 5.8) + 1.4
        for (let i = 0; i < 52; i++) {
          const q = semenke[i]
          const a = i * 2.4,
            l = (1 - (1 - u) ** 3) * (q.c + 0.48) * 1.89
          svetlo(
            x + cos(a) * l,
            y + sin(a) * l - u * u * 1.7,
            (j % 3 ? 1 : -1) * (9 + q.b * 1.5),
            0.091,
            j % 3 === 0 ? rumena : j % 3 === 1 ? bela : nebo,
            (1 - u) * 1.3 * s.mirno,
          )
        }
      }
    }
    g.setDrawRange(0, n)
    polozaji.needsUpdate = nijanse.needsUpdate = jacina.needsUpdate = true
    n = 0
  }
  return { svetlo, prikazi }
}
