import * as THREE from 'three'

export function slucajno(seme) {
  let a = seme
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function platno(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function tekstura(c, boja = true) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (boja) t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function prasina(seme) {
  const r = slucajno(seme)
  const n = 1024
  const [c, g] = platno(n, n)
  g.fillStyle = '#a99a92'
  g.fillRect(0, 0, n, n)
  for (let i = 0; i < 260; i++) {
    const x = r() * n, y = r() * n, p = 30 + r() * 150
    const b = r() < 0.5 ? '74,66,78' : '226,206,190'
    for (const dx of [-n, 0, n]) {
      for (const dy of [-n, 0, n]) {
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, p)
        q.addColorStop(0, `rgba(${b},.13)`)
        q.addColorStop(1, `rgba(${b},0)`)
        g.fillStyle = q
        g.fillRect(x + dx - p, y + dy - p, p * 2, p * 2)
      }
    }
  }
  for (let i = 0; i < 15000; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(52,44,56,${0.12 + r() * 0.3})` : `rgba(250,232,214,${0.08 + r() * 0.25})`
    const p = 0.6 + r() * r() * 3.4
    g.fillRect(r() * (n - 5), r() * (n - 5), p, p * (0.5 + r()))
  }
  return tekstura(c)
}

export function ploce() {
  const r = slucajno(31)
  const w = 2048, h = 512
  const [c, g] = platno(w, h)
  g.fillStyle = '#ddd2c0'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 4; j++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '120,110,118' : '255,248,232'},${r() * 0.16})`
      g.fillRect((i * w) / 20, (j * h) / 4, w / 20, h / 4)
    }
  }
  g.fillStyle = 'rgba(70,56,62,.55)'
  for (let i = 0; i < 20; i++) g.fillRect((i * w) / 20, 0, 5, h)
  for (let j = 1; j < 4; j++) g.fillRect(0, (j * h) / 4, w, 4)
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * 20) * (w / 20), y = Math.floor(r() * 4) * (h / 4), d = 30 + r() * 90
    const q = g.createLinearGradient(0, y + d, 0, y)
    q.addColorStop(0, 'rgba(150,78,42,0)')
    q.addColorStop(1, `rgba(150,78,42,${0.2 + r() * 0.35})`)
    g.fillStyle = q
    g.fillRect(x + r() * 60, y, 6 + r() * 26, d)
  }
  return tekstura(c)
}

export function krug(unutra, spolja) {
  const [c, g] = platno(256, 256)
  const q = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  q.addColorStop(0, unutra)
  q.addColorStop(0.35, spolja)
  q.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = q
  g.fillRect(0, 0, 256, 256)
  return tekstura(c)
}

function uklopi(g, font, w, h) {
  let p = 170
  let m
  do {
    p -= 2
    g.font = font.replace('#', p)
    m = g.measureText('Š')
  } while (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > h * 0.84 || g.measureText('N').width > w * 0.82)
  return (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
}

export function napraviTablu(font) {
  const W = 1024, H = 552, REDOVA = 3
  const AZBUKA = 'ABCČĆDĐEFGHIJKLMNOPRSŠTUVZŽ'
  const [c, g] = platno(W, H)
  const t = tekstura(c)
  let kolone = 0, polja = [], linija = 0, vreme = 0

  function plocica(i, j, slovo, naglaseno) {
    const p = W / kolone, v = H / REDOVA
    const x = i * p + 5, y = j * v + 7, w = p - 10, h = v - 14
    g.fillStyle = '#14181b'
    g.fillRect(i * p, j * v, p, v)
    const q = g.createLinearGradient(0, y, 0, y + h)
    q.addColorStop(0, '#2b3337')
    q.addColorStop(0.49, '#222a2e')
    q.addColorStop(0.51, '#30393d')
    q.addColorStop(1, '#262e32')
    g.fillStyle = q
    g.beginPath()
    g.roundRect(x, y, w, h, 8)
    g.fill()
    if (slovo !== ' ') {
      g.fillStyle = naglaseno ? '#ffc56b' : '#f7ead0'
      g.fillText(slovo, x + w / 2, y + h / 2 + linija)
    }
    g.fillStyle = 'rgba(8,10,12,.85)'
    g.fillRect(x, y + h / 2 - 2, w, 4)
  }

  function podesi(n) {
    kolone = n
    linija = uklopi(g, font, W / n - 10, H / REDOVA - 14)
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    polja = Array.from({ length: n * REDOVA }, () => ({ slovo: ' ', cilj: ' ', koraka: 0 }))
    polja.forEach((_, k) => plocica(k % n, Math.floor(k / n), ' '))
    t.needsUpdate = true
  }

  podesi(8)
  return {
    tekstura: t,
    pise(redovi) {
      const n = Math.max(8, ...redovi.map(x => x.length))
      if (n !== kolone) podesi(n)
      polja.forEach((polje, k) => {
        const red = redovi[Math.floor(k / n)] ?? ''
        const slovo = red[(k % n) - Math.floor((n - red.length) / 2)] ?? ' '
        if (slovo !== polje.cilj || polje.koraka) polje.koraka = 3 + (k % n) + Math.floor(Math.random() * 3)
        polje.cilj = slovo
      })
    },
    azuriraj(dt) {
      vreme += dt
      if (vreme < 0.04) return
      vreme = 0
      polja.forEach((polje, k) => {
        if (!polje.koraka) return
        polje.koraka--
        polje.slovo = polje.koraka ? AZBUKA[Math.floor(Math.random() * AZBUKA.length)] : polje.cilj
        const red = Math.floor(k / kolone)
        plocica(k % kolone, red, polje.slovo, red === 1)
        t.needsUpdate = true
      })
    },
  }
}

export function rdja(boja, seme) {
  const r = slucajno(seme)
  const [c, g] = platno(512, 512)
  g.fillStyle = boja
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 420; i++) {
    const x = r() * 512, y = r() * 512, p = 2 + r() * r() * 46
    g.fillStyle = ['rgba(122,62,34,.22)', 'rgba(60,40,36,.2)', 'rgba(255,240,220,.12)'][i % 3]
    g.beginPath()
    g.ellipse(x, y, p, p * (0.4 + r()), r() * 3, 0, 7)
    g.fill()
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(110,52,28,${0.08 + r() * 0.16})`
    g.fillRect(r() * 512, r() * 512, 1 + r() * 6, 40 + r() * 200)
  }
  return tekstura(c)
}
