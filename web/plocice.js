import * as T from 'three'
import { slucajno, krug } from './teksture.js'
import { mreza, sipka } from './predmeti.js'

const { sin, cos, PI, min, max, floor, exp } = Math
const reci = ['napred', 'nazad', 'levo', 'desno', 'stop']
const boje = ['#087565', '#344f75', '#ad451e', '#12628a', '#a12124', '#ffe388', '#293839', '#fbeaca']
const font = '700 112px "Barlow Semi Condensed", sans-serif'
const ceo = x => max(0, min(1, x))

function crtez(w, h, crtaj) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  crtaj(c.getContext('2d'))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

function emajl(boja, sija) {
  return crtez(384, 384, g => {
    const r = slucajno(701)
    g.fillStyle = boja
    g.fillRect(0, 0, 384, 384)
    const odsjaj = g.createLinearGradient(120, 0, 250, 384)
    for (const [x, b] of [
      [0, '#fff8df50'],
      [0.16, '#fffef209'],
      [0.49, '#06151215'],
      [0.495, '#07170f28'],
      [1, '#1a080453'],
    ])
      odsjaj.addColorStop(x, b)
    g.fillStyle = odsjaj
    g.globalAlpha = sija ? 0.25 : 1
    g.fillRect(0, 0, 384, 384)
    g.globalAlpha = 1
    for (const [d, w, b] of [
      [3, 9, '#331808'],
      [6, 6, '#e8af63'],
      [11, 5, '#632d16'],
      [18, 3, sija ? '#b85414' : '#ffe0a6cd'],
    ]) {
      g.beginPath()
      g.roundRect(d, d, 384 - 2 * d, 384 - 2 * d, 36 - d)
      g.strokeStyle = b
      g.lineWidth = w
      g.stroke()
    }
    for (let i = 0; i < 2200; i++) {
      const x = 384 * r(),
        y = r() ** 5 * 190
      g.fillStyle = i % 2 ? '#ffe5ac33' : '#290d0522'
      g.fillRect(x, i % 3 ? y : 384 - y, 0.4 + 4 * r(), 1 + r())
    }
    for (let i = 0; i < 116; i++) {
      const x = r() * 384,
        y = r() ** 2 * 18
      g.fillStyle = i % 3 ? '#501f0fb0' : '#ffebafad'
      g.fillRect(x, y, 1 + r() * 10, r() * 6)
      g.translate(384, 0)
      g.rotate(PI / 2)
    }
    for (const x of [37, 347])
      for (const y of [37, 347]) {
        const q = g.createLinearGradient(x - 4, y - 9, x + 3, y + 10)
        for (const [p, c] of [
          [0, '#592f20'],
          [0.2, '#fff5cb'],
          [0.6, '#be7c42'],
          [1, '#4c240b'],
        ])
          q.addColorStop(p, c)
        g.fillStyle = q
        g.strokeStyle = '#31230d'
        g.beginPath()
        g.arc(x, y, 9, 0, 7)
        g.stroke()
        g.fill()
        g.beginPath()
        g.moveTo(x - 5, y + 3)
        g.lineTo(x + 5, y - 3)
        g.lineWidth = 2.5
        g.stroke()
      }
  })
}

function slova(natpis, tiho) {
  const visina = tiho ? 'x' : 'H'
  let odnos = 1
  const mapa = crtez(448, 208, g => {
    g.font = font
    g.textAlign = 'center'
    g.fillStyle = '#fff'
    const sirina = g.measureText(natpis).width
    const h = g.measureText(visina).actualBoundingBoxAscent
    odnos = sirina / h
    g.translate(224, 142)
    g.scale(422 / sirina, 80 / h)
    g.fillText(natpis, 0, 0)
  })
  return { mapa, odnos }
}

function oznaka(ime) {
  return crtez(384, 384, g => {
    g.fillStyle = '#fff'
    g.translate(192, 128)
    if (ime === 'stop') {
      g.beginPath()
      g.moveTo(-40, 58)
      g.lineTo(-77, 4)
      g.quadraticCurveTo(-84, -22, -62, -12)
      g.lineTo(-42, 10)
      for (let i = 0; i < 4; i++) {
        const x = i * 26 - 42,
          y = [-48, -68, -57, -35][i]
        g.lineTo(x, y)
        g.bezierCurveTo(x, y - 15, x + 21, y - 15, x + 21, y)
        g.lineTo(x + 21, -5)
      }
      g.quadraticCurveTo(58, 32, 40, 60)
      g.lineTo(40, 73)
      g.lineTo(-30, 73)
      g.fill()
    } else {
      g.rotate([0, PI, -PI / 2, PI / 2][reci.indexOf(ime)])
      g.beginPath()
      for (const [x, y] of [
        [0, -73],
        [75, -2],
        [49, 24],
        [22, -1],
        [22, 69],
        [-22, 69],
        [-22, -1],
        [-49, 24],
        [-75, -2],
      ])
        g.lineTo(x, y)
      g.closePath()
      g.lineJoin = 'round'
      g.strokeStyle = '#fff'
      g.lineWidth = 6
      g.stroke()
      g.fill()
    }
  })
}

function oblik() {
  const s = new T.Shape()
  s.moveTo(-0.41, -0.5)
  s.lineTo(0.41, -0.5)
  s.quadraticCurveTo(0.5, -0.5, 0.5, -0.41)
  s.lineTo(0.5, 0.41)
  s.quadraticCurveTo(0.5, 0.5, 0.41, 0.5)
  s.lineTo(-0.41, 0.5)
  s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.41)
  s.lineTo(-0.5, -0.41)
  s.quadraticCurveTo(-0.5, -0.5, -0.41, -0.5)
  return s
}

function lice(g, teksture) {
  const uniforms = {
    lak: { value: teksture[0] },
    znak: { value: null },
    rec: { value: null },
    svetlo: { value: 0 },
    tama: { value: 0 },
    krug: { value: 0 },
    format: { value: 1 },
    slova: { value: new T.Vector3() },
    golo: { value: 0 },
    mera: { value: 1 },
    drzi: { value: -1 },
    naboj: { value: 0 },
  }
  const m = new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 p;
      void main(){
        p = uv + .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 p;
      uniform sampler2D lak,znak,rec;
      uniform float svetlo,tama,krug,format,golo,mera,drzi,naboj;
      uniform vec3 slova;
      void main(){
        vec2 q = (p-vec2(.5,.68))*vec2(format,1.)/mera;
        float r = length(q);
        float ugao = .5+atan(q.x,-q.y)/6.283185;
        vec2 uv=p;
        uv.x=.5+sign(p.x-.5)*max(.0,.5-min(1.92,format)*(1.-abs(p.x-.5)*2.)*.5);
        vec3 boja = texture2D(lak,mix(p,uv,step(1.86,format))).rgb;
        vec2 ikona=q+vec2(.5,.6667);
        vec2 tekst=(p-vec2(.5,slova.z))*slova.xy+vec2(.5,66./208.);
        float tinta=max(texture2D(znak,ikona).a*(1.-golo),texture2D(rec,tekst).a);
        float senka=max(texture2D(znak,ikona+vec2(0.,.014)).a*(1.-golo),texture2D(rec,tekst+vec2(0.,.019)).a);
        boja *= 1.-senka*.43;
        boja += svetlo*vec3(.48,.38,.18)*(1.-length(p-.5));
        if (golo>.5) boja=mix(boja,vec3(1.,.41,.032),svetlo*.8);
        float prsten=1.-smoothstep(.008,.022,abs(r-.235));
        boja=mix(boja,vec3(1.,.81,.42),(1.-golo)*prsten*(.15+.85*step(ugao,krug)));
        float nit=1.-smoothstep(.009,.024,abs(p.y-.117));
        float deo=clamp((p.x-.09)/.82,0.,1.);
        nit*=step(.09,p.x)*step(p.x,.91);
        if (drzi>=0.) {
          float u=1.-smoothstep(drzi-.02,drzi+.02,deo);
          boja*=mix(vec3(1.,.76,.48),vec3(1.1,1.08,1.),u);
          boja=mix(boja,mix(vec3(.36,.16,.016),vec3(1.,.34,.005),u),nit);
          boja+=vec3(.93,.48,.09)*exp(-abs(deo-drzi)*46.);
          boja+=vec3(1.,.97,.69)*(1.-smoothstep(.012,.047,length(vec2((p.x-.09-.82*drzi)*format,p.y-.117))));
        } else if (golo>.5) {
          boja=mix(boja,vec3(.82,.28,.03),nit*step(deo,krug)*step(.001,krug));
        }
        boja+=naboj*vec3(.64,.34,.07)*pow(max(abs(p.x-.5),abs(p.y-.5))*2.,4.);
        boja=mix(boja,mix(vec3(1.,.918,.74),vec3(.018,.032,.026),max(svetlo,golo*step(tama,.7))),tinta);
        gl_FragColor=vec4(boja*(1.-tama),1.);
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(g, m)
}

export function napraviPloce() {
  const scena = new T.Scene(),
    kamera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 10)
  kamera.position.z = 3
  const lak = boje.map((b, i) => emajl(b, i === 5))
  const stampano = new Map(),
    znak = reci.map(oznaka)
  const tablice = [],
    nosaci = new T.Group()
  const oblikLica = new T.ShapeGeometry(oblik(), 5)
  const telo = new T.ExtrudeGeometry(oblik(), { depth: 0.075, bevelSize: 0.013, bevelThickness: 0.014, bevelSegments: 2, curveSegments: 4 })
  telo.translate(0, -0.018, -0.094)
  const metal = new T.MeshPhongMaterial({ color: 0x985128, specular: 0xffca88, shininess: 23 })
  const gvozdje = new T.MeshPhongMaterial({ color: 0x314342, specular: 0xc5a981 })
  const sunce = new T.DirectionalLight(0xffdfaa, 3)
  sunce.position.set(-2, 5, 3)
  scena.add(nosaci, sunce, new T.AmbientLight(0xfff2dc, 1.2))
  const sjaj = krug('rgba(255,230,143,1)', 'rgba(255,132,12,.44)')
  const zrak = new T.Sprite(new T.SpriteMaterial({ map: sjaj, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))
  scena.add(zrak)
  const lanci = [],
    cevi = []
  for (let j = 0; j < 2; j++) {
    const y = -j * 1.116
    cevi.push(sipka([-2.07, y + 0.535, -0.14], [2.07, y + 0.535, -0.14], 0.04))
    for (const s of [-1, 1]) cevi.push(sipka([s * 1.93, y + 0.535, -0.14], [s * 1.93, y - 0.59, -0.14], 0.03))
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        const x = (i - 1.5) * 1.08 + s * 0.32
        for (let k = -3; k < 5; k++) {
          lanci.push(new T.TorusGeometry(0.031, 0.009, 4, 8).scale(k % 2 ? 0.35 : 0.9, 1.5, 1).translate(x, y + 0.47 + k * 0.061, -0.064))
        }
      }
  }
  lanci.push(sipka([-2.08, 0.77, -0.07], [2.08, 0.77, -0.07], 0.03))
  for (const str of [-1, 1]) {
    lanci.push(new T.SphereGeometry(0.058, 10, 8).translate(str * 2.086, 0.77, -0.07))
    cevi.push(sipka([str * 1.94, 0.525, -0.15], [str * 2.53, 1.37, -0.15], 0.014))
    lanci.push(sipka([str * 1.93, 0.77, -0.07], [str * 2.68, 1.39, -0.07], 0.016))
    cevi.push(new T.SphereGeometry(0.065, 10, 8).translate(str * 2.067, 0.535, -0.145))
  }
  const lanac = mreza(lanci, metal),
    ram = mreza(cevi, gvozdje)
  nosaci.add(lanac, ram)
  const r = slucajno(553)
  const parcici = new T.InstancedMesh(new T.BoxGeometry(1, 1, 0.24), new T.MeshBasicMaterial(), 8 * 32)
  const deo = new T.Object3D()
  const podaci = []
  for (let i = 0; i < 256; i++) {
    podaci.push({ a: r() * 6.28, k: r(), z: r(), v: r() })
    parcici.setColorAt(i, new T.Color([0xffdf83, 0xfffaf0, 0xff692c, 0x53d1b9, 0xffb62b][i % 5]))
  }
  parcici.frustumCulled = false
  scena.add(parcici)
  for (let i = 0; i < 8; i++) {
    const g = new T.Group(),
      ploca = lice(oblikLica, lak)
    g.add(new T.Mesh(telo, metal), ploca)
    scena.add(g)
    tablice.push({ g, u: ploca.material.uniforms })
  }
  const brojevi = ['Sad', 1, 2, 3].map(n =>
    crtez(192, 192, g => {
      g.fillStyle = '#102e30'
      g.beginPath()
      g.arc(96, 96, 88, 0, 7)
      g.fill()
      g.strokeStyle = '#ebac58'
      g.lineWidth = 9
      g.stroke()
      g.fillStyle = '#fff1cf'
      g.font = '700 136px "Barlow Semi Condensed", sans-serif'
      g.textAlign = 'center'
      if (n === 'Sad') g.font = font.replace('112', '80')
      g.fillText(n, 96, 96 + g.measureText(String(n)).actualBoundingBoxAscent / 2, 142)
    }),
  )
  const sijalice = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: krug('#fffce5', '#ff9d2ebd'), blending: T.AdditiveBlending, transparent: true, depthWrite: false }),
    72,
  )
  sijalice.frustumCulled = false
  scena.add(sijalice)
  const broj = new T.Sprite(new T.SpriteMaterial({ map: brojevi[0] }))
  scena.add(broj)
  let w, h, vrh
  function osvezi(a) {
    kamera.left = -a / 2
    kamera.right = a / 2
    kamera.updateProjectionMatrix()
    w = min(0.221 * a, 0.221)
    h = min(0.138, max(0.1, w * 1.075))
    vrh = 0.5 - (0.133 + max(0, 0.138 - h) * 0.23) - h * 0.5
  }
  function upisi(ploce, crtac) {
    for (const p of ploce) {
      if (stampano.has(p.natpis)) continue
      const natpis = slova(p.natpis, p.nacin === 'tiho')
      crtac.initTexture(natpis.mapa)
      stampano.set(p.natpis, natpis)
    }
  }
  function prikazi(s) {
    const b = s.b,
      pad = ceo((b + 4.83) * 1.25),
      d = s.odjek,
      red = s.mirno
    const leti = d < 1.18 && s.otpust.length > 0
    const niz = leti ? s.otpust : s.ploce
    scena.visible = leti || (s.igra && b < 8.5 && pad > 0)
    if (!scena.visible) return
    const sada = floor(b),
      f = b - sada
    broj.visible = !leti && b >= -4 && b < 0
    if (broj.visible) {
      broj.material.map = brojevi[-sada - 1]
      broj.scale.setScalar(0.062 + 0.014 * exp(-7 * f) * red)
      broj.position.set(0, vrh - h * 1.65 - 0.045, 0.04)
    }
    lanac.visible = s.deo >= 2
    ram.visible = !lanac.visible
    const y = vrh + (1 - pad) ** 3 * 0.68
    nosaci.position.set(0, y, 0)
    nosaci.scale.set(w, h, w)
    nosaci.visible = !leti
    zrak.visible = false
    let n = 0,
      br = 0
    for (let i = 0; i < 8; i++) {
      const { g, u } = tablice[i],
        p = niz[i]
      g.visible = !!p && (!leti || d < 0.54)
      if (!p) continue
      const tiho = p.nacin === 'tiho',
        glasno = p.nacin === 'glasno',
        siroko = p.duzina === 2,
        dugo = p.nacin === 'dugo',
        golo = p.znak === null
      const ocena = s.ocene[i],
        mrtva = !leti && ocena === 'nista',
        od = b - s.kad[i]
      const sija = !leti && s.izvodi && i === s.i && !mrtva
      const pre = b - p.pocetak + 1,
        drzi = (b - p.pocetak) / p.duzina
      const x = ((p.pocetak % 4) - 1.5 + (p.duzina - 1) * 0.5) * w * 1.08
      const yy = (leti ? vrh : y) - floor(p.pocetak / 4) * h * 1.116 - (tiho ? 0.062 * h : 0)
      const trzaj = sija ? exp(-7 * (b - p.pocetak)) : 0
      const sirina = w * (siroko ? 2.08 : tiho ? 0.84 : glasno ? 1.037 : 1)
      const visina = h * (tiho ? 0.824 : glasno ? 1.048 : 1)
      if (g.visible) {
        const natpis = stampano.get(p.natpis)
        const k = sija ? 1.016 + red * (dugo || glasno ? 0.016 : 0.037) * trzaj : mrtva ? 0.925 : 1
        const ugao = lanac.visible ? (sin(s.t * (s.vika ? 8 : 3) + i) * red * (s.vika ? 0.046 : 0.026)) / (siroko ? 2 : 1) : 0
        const drhti = sin(87 * b + i * 3.7) * s.udah
        const vreme = leti ? ceo((d - 0.012 * (i % 4)) / 0.48) : 0
        const dubina = 1 / (1 - 0.964 * vreme ** 1.13)
        const smer = x > 0 ? 1 : -1
        const odlet = leti ? vreme * red : 0
        g.visible = !leti || vreme < 0.99
        g.position.set(
          x + ugao * h * 0.2 + drhti * w * 0.023 + odlet * smer * (0.023 + vreme * 0.17) * dubina,
          yy + h * (0.009 * sin(i + 4 * s.t) * red + 0.015 * drhti) + odlet * ((p.pocetak < 4 ? 0.178 : -0.054) - vreme * 0.1) * dubina,
          leti ? 0.05 + vreme * 1.4 : sija ? 0.04 : 0,
        )
        g.rotation.set(
          odlet ** 2 * (i % 2 ? 4 : -3.5),
          odlet * smer * (1.21 + vreme * 2.05),
          (mrtva ? (i % 2 ? 1 : -1) * 0.118 : ugao) + drhti * 0.032 + odlet * smer * 1.5,
        )
        const rast = leti ? 1 + (dubina - 1) * red : 1
        g.scale.set(sirina * k * rast, visina * k * rast, w * rast)
        const format = sirina / visina
        const veliko = tiho ? 0.184 : glasno ? 0.245 : dugo ? 0.238 : golo ? max(0.208, min(siroko ? 0.5 : 0.386, (0.87 * format) / natpis.odnos)) : 0.2
        const sirinaReci = min(glasno || golo ? 0.876 : 0.846, (veliko * natpis.odnos) / format)
        u.slova.value.set(0.942 / sirinaReci, 80 / 208 / veliko, golo ? 0.5 - veliko * 0.5 : tiho ? 0.175 : glasno ? 0.168 : 0.194)
        u.format.value = format
        u.mera.value = tiho ? 0.79 : glasno ? 0.92 : 1
        u.golo.value = +golo
        u.rec.value = natpis.mapa
        u.znak.value = znak[max(0, reci.indexOf(p.znak))]
        u.lak.value = lak[sija ? 5 : mrtva ? 6 : golo ? 7 : p.boja]
        u.svetlo.value = +sija
        u.naboj.value = leti ? 1 : s.udah
        u.tama.value = leti ? 0 : mrtva ? 0.73 : sija ? 0 : (drzi >= 1 ? 0.54 : tiho ? 0.32 : 0) * (1 - s.udah)
        u.krug.value = pre >= 0 && pre < 1 && niz[i - 1]?.nacin !== 'dugo' ? pre : 0
        u.drzi.value = sija && dugo ? drzi : -1
        if (sija) {
          zrak.visible = true
          zrak.position.set(x, yy, -0.04)
          zrak.scale.set(sirina * 2.6, visina * 2.6, 1)
          zrak.material.opacity = 0.76 + 0.25 * trzaj
        }
      }
      if (!leti && (!(ocena === 'odlicno' || mrtva) || od < 0 || od > 0.66)) continue
      const t = leti ? d : od * 1.7
      for (let j = 0; j < (leti ? 32 : 16); j++) {
        const q = podaci[i * 32 + j]
        if (leti && j < 9) {
          const f = ceo((d - 0.14 - q.k * 0.27) / 0.58)
          if (f >= 1) continue
          const k = f * f * (3 - 2 * f)
          const luk = sin(f * PI) * red
          const a = q.a + f * 4
          const l = (0.04 + 0.086 * q.z) * red
          deo.position.set(
            (x + cos(a) * l) * (1 - k) + s.meta.x * k * kamera.right + luk * x * 0.59,
            (yy + sin(a) * l) * (1 - k) + s.meta.y * k * 0.5 + luk * (0.12 + 0.12 * q.v),
            0.28,
          )
          deo.rotation.set(0, 0, 0)
          deo.scale.setScalar((0.021 + 0.028 * q.v) * min(1, (1 - f) * 6) * ceo((d - 0.075) * 8))
          deo.updateMatrix()
          sijalice.setMatrixAt(br++, deo.matrix)
          continue
        }
        const l = (leti ? 0.04 + t * (0.32 + q.k * 0.72) : (0.47 + t * q.k * 0.6) * sirina) * red
        const vel = w * (0.025 + 0.066 * q.z) * (1 - ceo(t * 0.86))
        deo.position.set(x + l * cos(q.a), yy + l * sin(q.a) - (leti ? t * t * 0.45 : 0.05 * t * t), leti ? 0.02 : -0.025)
        deo.rotation.set(t * 9 * q.z, t * 7, q.a + t * 6 * q.v)
        deo.scale.set(vel * (leti ? 2.6 : 1.9), vel * (leti ? 1.5 : 0.45), vel)
        deo.updateMatrix()
        parcici.setMatrixAt(n++, deo.matrix)
      }
    }
    sijalice.count = br
    sijalice.instanceMatrix.needsUpdate = br > 0
    parcici.instanceMatrix.needsUpdate = n > 0
    parcici.count = n
  }
  return { scena, kamera, osvezi, prikazi, upisi, teksture: [...lak, ...znak, ...brojevi, sjaj, sijalice.material.map] }
}
