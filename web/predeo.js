import * as T from 'three'
import { slucajno, prasina } from './teksture.js'

const { sin, cos, abs, min, max, PI } = Math
const r = slucajno(77)
const palete = [
  ['#071c38', '#285372', '#ff9b69', '#b97a65', '#594648', '#52713a', '#ffc193', 2.6, 1.35, 0.42],
  ['#1c70ab', '#6bbfd2', '#fff1be', '#fae4b7', '#dfa75b', '#f7c852', '#ffe09a', 3.7, 1.9, 0],
  ['#02132c', '#10445b', '#d28d65', '#3f737a', '#535349', '#196754', '#ff9851', 2.1, 1.1, 0.66],
  ['#020c20', '#0b3552', '#639da3', '#315475', '#253943', '#247377', '#8ad8ff', 2.6, 1.1, 1],
  ['#020c26', '#11516a', '#b75635', '#b67562', '#605046', '#3d7773', '#ff9e4a', 3.3, 1.4, 1],
  ['#113637', '#f17c42', '#ffcf81', '#e99863', '#ad7144', '#987e2f', '#ffb061', 3.9, 1.55, 0.38],
  ['#2764a1', '#71c7d9', '#ffd786', '#e3c09a', '#a49b4b', '#96b530', '#ffda83', 3.6, 1.8, 0],
  ['#010306', '#01070b', '#08171a', '#061016', '#101314', '#102620', '#62baa4', 0.18, 0.15, 0.04],
  ['#061221', '#172a35', '#66878b', '#384c55', '#314544', '#42706c', '#a0d8ff', 1.9, 1.2, 0.18],
].map(p => p.map(x => (typeof x === 'string' ? new T.Color(x) : x)))

function svod() {
  const u = {}
  for (const k of ['a', 'b', 'c', 'sunce']) u[k] = { value: new T.Color() }
  for (const k of ['t', 'sjaj', 'noc', 'zvezde', 'visina', 'mesec', 'oluja', 'udar']) u[k] = { value: 0 }
  const m = new T.ShaderMaterial({
    uniforms: u,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 smer;
      void main(){
        smer=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 smer;
      uniform vec3 a,b,c,sunce;
      uniform float t,sjaj,noc,zvezde,visina,mesec,oluja,udar;
      float h(vec2 p){
        vec3 n=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        n+=dot(n,n.yzx+33.33);
        return fract((n.x+n.y)*n.z);
      }
      float sum(vec2 q){
        vec2 i=floor(q),f=fract(q);
        f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
      }
      void main(){
        vec3 p=normalize(smer);
        float y=p.y;
        vec3 k=mix(c,b,smoothstep(-.06,.185,y));
        k=mix(k,a,smoothstep(.09,.46,y));
        vec2 v=p.xz/(abs(y)+.18)*vec2(1.6,4.1)+vec2(t*(.019+oluja*.16),0.);
        float s=sum(v)*.55+sum(v*2.3)*.29+sum(v*4.7)*.16;
        float oblaci=smoothstep(.52-oluja*.24,.82,s);
        k=mix(k,mix(c*.85+b*.38,a*.45,oluja),oblaci*smoothstep(.0,.16,y)*(.31-.23*noc+.5*oluja));
        vec2 q=p.xy*vec2(115.,115.);
        float z=h(floor(q));
        k+=vec3(.8,.94,1.)*zvezde*step(.935,z)*(1.-smoothstep(.02,.17,length(fract(q)-.5)))*(.62+.33*sin(t*2.+z*603.));
        float d=distance(p,normalize(vec3(-mesec,.079+.004*noc,sign(p.z))));
        float r=.027+.024*noc;
        float disk=1.-smoothstep(r-.001,r+.001,d);
        k+=sunce*sjaj*(disk*(1.7-.64*noc)+.57*exp(-d*22.)+.21*exp(-d*5.));
        if(d<r && noc>.55) k*=.72+.35*sum(p.xy*65.);
        k+=udar*vec3(.68,.86,1.);
        k=mix(k,b*.42,smoothstep(.06,.6,-y)*visina);
        gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
      }`,
  })
  const o = new T.Mesh(new T.SphereGeometry(150, 36, 20), m)
  o.renderOrder = 5
  return o
}

function grebeni() {
  const brda = new T.Group()
  for (let k = 0; k < 3; k++) {
    const p = [],
      i = []
    for (let j = 0; j <= 256; j++) {
      const a = (j * PI) / 128
      const v = 1.1 + k * 1.85 + sin(a * 7 + k) * 1.12 + sin(a * 12 + 2 * k) * 0.55 + sin(a * 24 + k) * 0.24 + r() * 0.18
      for (const y of [-24, v]) p.push(56 * sin(a), y, 56 * cos(a))
      const l = 2 * j
      if (j) i.push(l - 2, l - 1, l, l, l - 1, l + 1)
    }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)).setIndex(i)
    const o = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }))
    o.scale.setScalar(1 + 0.32 * k)
    brda.add(o)
  }
  return brda
}

function putanja(z, put) {
  const d = max(0, abs(z) - 3)
  return sin(d * 0.215 + (put * PI) / 16) * min(4, d * d * 0.019)
}

function visina(x, z) {
  return min(1, max(0, (abs(x) - 1.53) * 0.21)) * (0.46 + 0.4 * cos(x * 0.58 + z * 0.19635) + 0.29 * sin(z * 0.3927))
}
function slikaStaze() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const g = c.getContext('2d')
  const q = g.createLinearGradient(0, 0, 256, 0)
  for (const [m, a] of [
    [0, 0],
    [0.16, 0.55],
    [0.3, 0.85],
    [0.7, 0.85],
    [0.84, 0.55],
    [1, 0],
  ])
    q.addColorStop(m, `rgba(236,205,166,${a})`)
  g.fillStyle = q
  g.fillRect(0, 0, 256, 512)
  for (const x of [70, 186]) {
    const k = g.createLinearGradient(x - 20, 0, x + 20, 0)
    k.addColorStop(0, 'rgba(112,78,58,0)')
    k.addColorStop(0.5, 'rgba(112,78,58,.55)')
    k.addColorStop(1, 'rgba(112,78,58,0)')
    g.fillStyle = k
    g.fillRect(x - 20, 0, 40, 512)
    for (let y = 0; y < 512; y += 16) {
      g.fillStyle = 'rgba(80,54,42,.22)'
      g.fillRect(x - 13, y, 26, 7)
    }
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(90,64,52,.28)' : 'rgba(255,240,214,.3)'
    g.fillRect(40 + r() * 176, r() * 512, 1 + r() * 4, 1 + r() * 4)
  }
  const t = new T.CanvasTexture(c)
  t.wrapT = T.RepeatWrapping
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function zemljiste(scena) {
  const pod = new T.PlaneGeometry(94, 96, 94, 96).rotateX(-PI / 2)
  const p = pod.attributes.position,
    v = pod.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, visina(x - putanja(z, 0), z) - 0.022)
    v.setXY(i, x / 4, z / 4)
  }
  pod.computeVertexNormals()
  const t = prasina(22)
  const zemlja = new T.Mesh(pod, new T.MeshLambertMaterial({ map: t }))
  zemlja.receiveShadow = true
  scena.add(zemlja)
  const podloga = slikaStaze()
  const traka = new T.PlaneGeometry(2.62, 92, 1, 184).rotateX(-PI / 2)
  const g = traka.attributes.position
  podloga.repeat.y = 46
  const drum = new T.Mesh(traka, new T.MeshLambertMaterial({ map: podloga, transparent: true, depthWrite: false }))
  drum.receiveShadow = true
  drum.renderOrder = -3
  scena.add(drum)
  const most = new T.Mesh(traka, new T.MeshPhongMaterial({ map: t, color: 0x45616b, specular: 0xffaf65, shininess: 15, side: T.DoubleSide }))
  most.receiveShadow = true
  scena.add(most)
  const sine = new T.InstancedMesh(new T.BoxGeometry(0.064, 0.108, 0.56), new T.MeshBasicMaterial({ color: 0xffbd68 }), 368)
  sine.frustumCulled = false
  scena.add(sine)
  const m = new T.Object3D()
  const cvetovi = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial(), 500)
  const cvet = []
  const boja = new T.Color()
  const nasumicno = slucajno(73)
  for (let i = 0; i < 500; i++) {
    const x = (1.18 + nasumicno() ** 1.7 * 6) * (i % 2 ? 1 : -1),
      z = nasumicno() * 32 - 16
    cvet.push({ x, z, y: visina(x, z) + 0.14 + nasumicno() * 0.23, v: 0.015 + nasumicno() * 0.037 })
    cvetovi.setColorAt(i, boja.setHex([0xffcb47, 0xfff7d8, 0xe85a2f, 0xffc896][i % 4]))
  }
  cvetovi.frustumCulled = false
  scena.add(cvetovi)
  const trava = new T.InstancedBufferGeometry()
  trava.setAttribute('position', new T.Float32BufferAttribute([-0.035, 0, 0, 0.035, 0, 0, -0.017, 0.19, 0.02, 0.032, 0.19, 0.02, 0.033, 0.34, 0.071], 3))
  trava.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  const polja = []
  for (let j = 0; j < 4900; j++) {
    const x = (j % 2 ? 1 : -1) * (0.93 + r() ** 1.85 * 10),
      z = r() * 32 - 16
    for (let i = 0; i < 4; i++) {
      const a = x + (r() - 0.5) * 0.2,
        b = z + r() * 0.2
      polja.push(a, visina(a, b) - 0.028, b, 0.31 + r() ** 2 * 1.1)
    }
  }
  for (let i = 0; i < 48; i++) {
    const x = (i % 2 ? 1 : -1) * (0.49 + r() * 0.49),
      z = 0.75 + r() * 1.83
    for (let j = 0; j < 5; j++) polja.push(x + (r() - 0.5) * 0.094, -0.023, z + r() * 0.09, -(0.15 + r() ** 1.4 * 0.57))
  }
  const kamenje = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshLambertMaterial(), 140)
  const kamen = []
  for (let i = 0; i < 140; i++) {
    const x = (i % 2 ? 1 : -1) * (0.36 + r() * 0.76),
      z = 0.67 + r() * 1.94
    kamen.push({ x, z, v: 0.007 + r() ** 4 * (abs(x) > 0.49 ? 0.053 : 0.026) })
    kamenje.setColorAt(i, boja.setHex([0x805d48, 0xaa7b5e, 0xb68d6d, 0xeac897][i % 4]))
  }
  kamenje.frustumCulled = false
  scena.add(kamenje)
  trava.setAttribute('koren', new T.InstancedBufferAttribute(new Float32Array(polja), 4))
  const u = { boja: { value: new T.Color() } }
  for (const k of ['put', 'glas', 't', 'vetar', 'talas', 'kolicina', 'puls']) u[k] = { value: 0 }
  const bilje = new T.Mesh(
    trava,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: u,
      vertexShader: `attribute vec4 koren;
      uniform float put,glas,t,vetar,talas,kolicina,puls;
      uniform vec3 boja;
      varying vec3 ton;
      void main(){
        float z=mod(koren.z-put+16.,32.)-16.;
        float d=max(0.,abs(z)-3.);
        float x=koren.x+sin(d*.215+put*.19634954)*min(4.,d*d*.019);
        float l=length(vec2(x,z));
        float udar=1.-smoothstep(.0,1.2,abs(l-talas));
        float f=sin(x*1.4+z*.73+t*4.)*.5+.5;
        float visina=position.y*abs(koren.w)*(koren.w<0.? (.86+.18*kolicina)*smoothstep(.46,1.06,z) : kolicina*smoothstep(.82,1.39,abs(koren.x)));
        float luk=(-.12+f*vetar+glas*sin(l*3.-t*12.)+.2*puls);
        vec3 p=vec3(x,koren.y,z);
        p.y+=visina*(1.-.63*udar);
        float blizu=1.-step(0.,koren.w);
        p.x+=position.x*(1.-.73*blizu)+visina*luk*(.54-.28*blizu)+sin(koren.w*17.)*visina*.46;
        p.z+=position.z+visina*cos(koren.w*9.)*.5;
        p.xz+=p.xz/l*visina*udar*1.6;
        ton=boja*(.26+position.y*2.64)*(.64+f*.4+abs(koren.w)*.26)+udar*vec3(.9,.42,.07)*position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `varying vec3 ton;
      void main(){
        gl_FragColor=vec4(ton,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  bilje.frustumCulled = false
  scena.add(bilje)
  let prethodno = -1,
    visoko = -1
  return (s, boje) => {
    const put = s.put,
      uzlet = s.uzlet
    zemlja.visible = bilje.visible = uzlet < 0.99
    kamenje.visible = zemlja.visible && uzlet < 0.1
    if (kamenje.visible)
      for (let i = 0; i < kamen.length; i++) {
        const q = kamen[i],
          z = q.z - put + 32 * Math.round(put / 32)
        m.position.set(q.x, 0.005, z)
        m.scale.set(q.v, q.v * 0.48, q.v * 0.69)
        m.rotation.set(0.17 * i, i * 0.9, 0.14)
        m.updateMatrix()
        kamenje.setMatrixAt(i, m.matrix)
      }
    kamenje.instanceMatrix.needsUpdate = kamenje.visible
    cvetovi.visible = zemlja.visible && !s.sapat && s.deo !== 3
    if (cvetovi.visible) {
      const k = s.deo === 1 ? 1.7 : 1
      for (let i = 0; i < cvet.length; i++) {
        const q = cvet[i],
          z = ((q.z + 48 - put) % 32) - 16
        const dx = sin(z * 0.73 + s.t * 4 + q.x * 1.4) * (0.04 + s.glas * 0.09)
        m.position.set(q.x + putanja(z, put) + dx, q.y * k - uzlet * 13, z)
        m.scale.set(q.v, q.v * 0.49, q.v * 0.86)
        m.rotation.set(i * 0.32, 0, dx * 2)
        m.updateMatrix()
        cvetovi.setMatrixAt(i, m.matrix)
      }
      cvetovi.instanceMatrix.needsUpdate = true
    }
    zemlja.position.set(0, -uzlet * 13, 0)
    t.offset.y = put / 4
    bilje.position.y = -uzlet * 13
    zemlja.material.color.copy(boje[4])
    u.boja.value.copy(boje[5]).multiplyScalar((0.47 + s.puls * 0.14 + s.glas * 0.38 + s.blesak) * s.svetlost)
    u.put.value = put
    u.glas.value = s.glas
    u.t.value = s.t
    u.puls.value = s.puls
    u.vetar.value = s.vika ? 2.4 : s.deo === 1 ? 1.3 : 0.4
    u.kolicina.value = s.deo === 1 ? 1.8 : 1
    u.talas.value = s.talas
    most.visible = sine.visible = uzlet > 0.015
    podloga.offset.y = put * 0.5
    drum.material.opacity = 1 - uzlet * 0.85
    if (put === prethodno && uzlet === visoko) return
    prethodno = put
    visoko = uzlet
    if (zemlja.visible)
      for (let j = 0; j < p.count; j++) {
        const z = p.getZ(j)
        p.setY(j, visina(p.getX(j) - putanja(z, put), z + put) - 0.022)
      }
    p.needsUpdate = true
    for (let i = 0; i <= 184; i++) {
      const z = i * 0.5 - 46,
        x = putanja(z, put)
      const y = uzlet * sin(z * 0.32 + (put * PI) / 16) * min(1, max(0, abs(z) - 3) * 0.09)
      for (let j = 0; j < 2; j++) {
        const l = i * 2 + j,
          a = x + (j ? 1 : -1) * 1.31
        g.setXYZ(l, a, y + 0.007, z)
        if (i === 184 || !sine.visible) continue
        const dx = putanja(z + 0.5, put) - x
        const dy = uzlet * sin((z + 0.5) * 0.32 + (put * PI) / 16) * min(1, max(0, abs(z + 0.5) - 3) * 0.09) - y
        const duzina = Math.hypot(0.5, dx, dy)
        m.position.set(a + dx * 0.5, y + dy * 0.5, z + 0.25)
        m.scale.set(1, 1, (duzina + 0.03) / 0.56)
        m.rotation.set(-Math.asin(dy / duzina), Math.atan2(dx, 0.5), 0, 'YXZ')
        m.updateMatrix()
        sine.setMatrixAt(l, m.matrix)
      }
    }
    g.needsUpdate = true
    sine.instanceMatrix.needsUpdate = true
    most.position.y = -0.012
  }
}

function oblaci(scena) {
  const o = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: 0xfff3de, flatShading: true }), 340)
  const m = new T.Object3D()
  for (let j = 0; j < 68; j++) {
    const x = (r() - 0.5) * 72,
      z = (r() - 0.5) * 88,
      y = -9 + r() * 4
    for (let i = 0; i < 5; i++) {
      m.position.set(x + r() * 6, y + r() * 2, z + r() * 3)
      m.scale.set(3 + r() * 4, 1 + r() * 1.7, 3 + r() * 4)
      m.updateMatrix()
      o.setMatrixAt(j * 5 + i, m.matrix)
    }
  }
  scena.add(o)
  return o
}

export function napraviPredeo(scena) {
  const nebo = svod(),
    u = nebo.material.uniforms,
    brda = grebeni(),
    oblak = oblaci(scena)
  const sunce = new T.DirectionalLight(),
    kljuc = new T.DirectionalLight(),
    vazduh = new T.HemisphereLight()
  sunce.position.set(-5, 6, -7)
  kljuc.position.set(3, 4, 5)
  sunce.castShadow = true
  sunce.shadow.mapSize.set(1024, 1024)
  Object.assign(sunce.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 26 })
  sunce.shadow.normalBias = 0.012
  sunce.shadow.bias = -0.00033
  scena.fog = new T.FogExp2(0x665544, 0.048)
  const odsjaj = new T.PointLight(0xffa946, 0, 1.42, 1.7)
  scena.add(nebo, brda, sunce, kljuc, vazduh, odsjaj)
  const tlo = zemljiste(scena)
  const boje = palete[0].map(x => (x.isColor ? x.clone() : x))
  const bakar = new T.Color(0xff6825),
    led = new T.Color(0x88cdee)
  return (s, kamera) => {
    const i = s.kraj ? 5 : s.sapat ? 7 : s.vika ? 8 : s.deo
    const iz = palete[s.od],
      doBoje = palete[i]
    const k = s.sapat || s.vika ? 1 : s.prelaz
    const zora = i === 0 && !s.naslov ? min(1, s.napredak * 5.5) : 0
    for (let j = 0; j < 10; j++) {
      if (j < 7) boje[j].copy(iz[j]).lerp(doBoje[j], k).lerp(palete[6][j], zora)
      else boje[j] = T.MathUtils.lerp(T.MathUtils.lerp(iz[j], doBoje[j], k), palete[6][j], zora)
    }
    const g = s.grom,
      energija = s.blesak + s.glas * 0.24 + s.puls * 0.18
    s.svetlost = s.sapat ? 0.11 : i === 3 ? 0.42 : i === 2 ? 0.68 : 1
    u.a.value.copy(boje[0])
    u.b.value.copy(boje[1]).lerp(bakar, s.sapat ? 0 : s.vatra * 0.06)
    u.c.value
      .copy(boje[2])
      .lerp(bakar, s.sapat ? 0 : s.vatra * 0.48)
      .multiplyScalar(1 + energija)
    u.sunce.value.copy(boje[6])
    u.t.value = s.t
    u.sjaj.value = s.sapat ? 0 : s.vika ? 0.24 : s.deo === 4 ? 0.46 : 1
    u.mesec.value = min(0.32, 0.138 * kamera.aspect)
    u.noc.value = +(s.deo === 3 && !s.kraj)
    u.oluja.value = +s.vika
    u.udar.value = g
    u.visina.value = s.uzlet
    u.zvezde.value = boje[9]
    nebo.position.copy(kamera.position)
    brda.position.y = -s.uzlet * 32
    for (let j = 0; j < 3; j++)
      brda.children[j].material.color
        .copy(boje[3])
        .lerp(boje[1], 0.25 + j * 0.2)
        .multiplyScalar(0.26 + j * 0.21 + energija * 0.16)
    oblak.visible = s.uzlet > 0.01
    oblak.position.set(0, -22 * (1 - s.uzlet), -sin((s.put * PI) / 16) * 2)
    scena.fog.color.copy(boje[3]).multiplyScalar(1 + energija * 0.52)
    scena.fog.density = s.sapat ? 0.099 : s.uzlet > 0.5 ? 0.032 : 0.046
    sunce.color.copy(boje[6]).lerp(led, g)
    sunce.intensity = s.sapat ? 2.25 : boje[7] * (1 + energija) + g * 5
    vazduh.color.copy(led).lerp(boje[2], 0.21)
    vazduh.groundColor.copy(boje[3])
    vazduh.intensity = boje[8] + g
    kljuc.color.set(0xffe9c9).lerp(led, i === 3 ? 0.53 : 0.12)
    kljuc.intensity = s.sapat ? 0.46 : 1.85 + energija + g * 2
    scena.environmentIntensity = s.sapat ? 0.29 : 0.58 + s.vatra * 0.26 + energija * 0.21
    odsjaj.position.set(-0.31, 0.87, 0.66)
    odsjaj.intensity = s.sapat ? 0.31 : 0.24 * s.udah + 0.68 * s.izlet + 0.11 * s.glas + 0.32 * s.vatra
    tlo(s, boje)
  }
}

export { putanja }
