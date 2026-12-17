const LESTVICA = [0, 1, 4, 5, 7, 8, 10]
const OSNOVA = [50, 52, 50, 48, 55]
const _ = null
const AKORDI = [0, 1, 0, -1]
const PESME = [
  [[0, _, 2, _, 4, _, 2, 1], [4, _, 5, 4, 2, _, 1, _], [0, 2, 4, 2, 5, 4, 2, 1]],
  [[4, 4, _, 5, 4, 2, 1, _], [7, _, 6, 5, 4, _, 2, 4], [0, 1, 2, 4, 5, 4, 5, 7]],
  [[7, _, 4, _, 7, 8, 7, 4], [5, 4, 2, 1, _, 1, 2, _], [0, 4, 1, 5, 2, 6, 4, 7]],
  [[0, _, _, 1, 0, _, _, _], [2, _, 1, _, 0, _, -1, _], [4, _, _, 5, 4, _, 2, 1]],
  [[7, 8, 9, 8, 7, 5, 4, 5], [4, 5, 7, 9, 11, 9, 7, 5], [7, 7, 8, 7, 5, 5, 4, 2]],
]

const visina = (osnova, stepen) => {
  const okt = Math.floor(stepen / 7)
  return 440 * 2 ** ((osnova + okt * 12 + LESTVICA[((stepen % 7) + 7) % 7] - 69) / 12)
}

export function napraviMuziku(zvuk) {
  const pritisak = new DynamicsCompressorNode(zvuk, { threshold: -14, ratio: 5, attack: 0.004, release: 0.12 })
  const glavni = new GainNode(zvuk, { gain: 0.4 })
  const meko = new WaveShaperNode(zvuk, { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(i / 256 - 2) * 0.96) })
  const stisaj = new GainNode(zvuk, { gain: 1 })
  stisaj.connect(pritisak).connect(glavni).connect(meko).connect(zvuk.destination)
  const visoko = new GainNode(zvuk, { gain: 0.4 })
  let sloj = visoko
  for (const Q of [0.51, 0.6, 0.9, 2.56]) sloj = sloj.connect(new BiquadFilterNode(zvuk, { type: 'highpass', frequency: 9500, Q: 20 * Math.log10(Q) }))
  sloj.connect(zvuk.destination)
  const sum = zvuk.createBuffer(1, zvuk.sampleRate, zvuk.sampleRate)
  const d = sum.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  let zivi = [], red = []

  setInterval(() => {
    const dokle = zvuk.currentTime + 1
    const sad = red.filter(x => x.t < dokle)
    if (!sad.length) return
    red = red.filter(x => x.t >= dokle)
    sad.forEach(x => x.f(Math.max(x.t, zvuk.currentTime)))
  }, 100)

  const kad = (t, f) => red.push({ t, f })

  function pusti(izvor, g, t, traje) {
    izvor.connect(g)
    izvor.start(t)
    izvor.stop(t + traje + 0.02)
    zivi.push(izvor)
    izvor.onended = () => { zivi = zivi.filter(x => x !== izvor) }
  }

  function ovojnica(t, jacina, traje, kuda = stisaj, ulaz = 0.004) {
    const g = zvuk.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(jacina, t + ulaz)
    g.gain.exponentialRampToValueAtTime(0.0001, t + traje)
    g.connect(kuda)
    return g
  }

  function bubanj(t, jacina = 1) {
    const o = zvuk.createOscillator()
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11)
    pusti(o, ovojnica(t, jacina, 0.26), t, 0.26)
  }

  function sumi(t, jacina, traje, tip, ucestanost, kuda = stisaj) {
    const s = zvuk.createBufferSource()
    s.buffer = sum
    s.loop = true
    const f = new BiquadFilterNode(zvuk, { type: tip, frequency: ucestanost, Q: 0.8 })
    f.connect(ovojnica(t, jacina, traje, kuda))
    pusti(s, f, t, traje)
  }

  function dobos(t, jacina = 0.5) {
    sumi(t, jacina, 0.14, 'bandpass', 1900)
    const o = new OscillatorNode(zvuk, { type: 'triangle', frequency: 210 })
    pusti(o, ovojnica(t, jacina * 0.6, 0.09), t, 0.09)
  }

  function duvac(t, f0, traje, jacina, rez, oblik = 'sawtooth') {
    const f = new BiquadFilterNode(zvuk, { type: 'lowpass', frequency: rez, Q: 1.4 })
    f.frequency.setValueAtTime(rez * 0.5, t)
    f.frequency.linearRampToValueAtTime(rez, t + 0.04)
    f.frequency.linearRampToValueAtTime(rez * 0.45, t + traje)
    f.connect(ovojnica(t, jacina, traje, stisaj, 0.014))
    for (const raz of [-5, 5]) {
      const o = new OscillatorNode(zvuk, { type: oblik, frequency: f0, detune: raz })
      o.detune.setValueAtTime(raz - 60, t)
      o.detune.linearRampToValueAtTime(raz, t + 0.03)
      pusti(o, f, t, traje)
    }
  }

  function takt4(deo, broj, t, takt, { akord = 0, melodija = false, odbroj = false } = {}) {
    const osnova = OSNOVA[deo], s = takt / 4
    const pesma = PESME[deo][broj % PESME[deo].length]
    const bas = (i, stepen, traje) => kad(t + i * s, x => duvac(x, visina(osnova - 12, akord + stepen), traje * s, 0.34, 760, 'square'))
    for (let i = 0; i < 16; i++) {
      const x = t + i * s
      if (i % 4 === 0) kad(x, t => bubanj(t, i % 8 ? 0.8 : 1))
      if ([3, 6, 11, 14].includes(i)) kad(x, t => dobos(t, i === 6 || i === 14 ? 0.42 : 0.28))
      kad(x, t => sumi(t, i % 4 === 2 ? 0.15 : i % 2 ? 0.05 : 0.08, 0.035, 'highpass', 7000))
      if (i % 4 === 2) for (const n of [2, 4]) kad(x, t => duvac(t, visina(osnova, akord + n), s * 1.1, 0.085, 1500))
      if (melodija && i % 2 === 0 && pesma[i / 2] !== null) kad(x, t => duvac(t, visina(osnova + 12, pesma[i / 2]), takt * (pesma[i / 2 + 1] === null ? 0.85 : 0.44), 0.26, 2600))
      if (odbroj && i % 4 === 0 && i < 12) kad(x, t => duvac(t, visina(osnova + 12, [0, 2, 4][i / 4]), takt * 0.34, 0.3, 2200))
      if (odbroj && i > 7 && i < 12) kad(x, t => dobos(t, 0.16 + (i - 7) * 0.08))
    }
    for (const [i, stepen, traje] of [[0, 0, 2.4], [3, 0, 1.6], [6, 4, 1.6], [8, 0, 2.4], [11, 4, 1.6], [14, 7, 1.4]]) bas(i, stepen, traje)
  }

  function tanko(t, takt) {
    for (let i = -4; i < 32; i++) {
      const naUdar = i % 4 === 0, sinkopa = [3, 6, 11, 14].includes((i + 16) % 16)
      kad(t + (i * takt) / 4, x => sumi(x, naUdar ? 1 : sinkopa ? 0.6 : 0.22, naUdar ? 0.09 : sinkopa ? 0.06 : 0.03, 'highpass', 9000, visoko))
    }
    kad(t + 8 * takt, x => {
      const g = ovojnica(x, 0.7, takt * 0.5, visoko, takt * 0.47)
      const s = new AudioBufferSourceNode(zvuk, { buffer: sum, loop: true })
      pusti(s, g, x, takt * 0.5)
    })
  }

  function tresak(t) {
    sumi(t, 0.35, 0.9, 'highpass', 4500)
    bubanj(t, 1)
  }

  return {
    uvod(deo, t, takt) {
      kad(t, tresak)
      for (let i = 0; i < 2; i++) takt4(deo, i, t + i * 4 * takt, takt, { akord: AKORDI[i], melodija: i === 1 })
    },
    runda(deo, broj, pocetak, t0, takt) {
      kad(pocetak, t => {
        dobos(t, 0.6)
        tresak(t)
      })
      if (t0 - pocetak > 7 * takt) takt4(deo, broj, t0 - 8 * takt, takt, { melodija: true })
      takt4(deo, broj, t0 - 4 * takt, takt, { akord: AKORDI[1], odbroj: true })
      kad(t0 - 1.04 * takt, t => stisaj.gain.setTargetAtTime(0, t, 0.012))
      kad(t0 + 8.4 * takt, t => stisaj.gain.setValueAtTime(1, t))
      tanko(t0, takt)
    },
    kraj(deo, t) {
      kad(t, tresak)
      for (let i = 0; i < 4; i++) takt4(deo, i, t + i * 2.2, 0.55, { akord: AKORDI[i], melodija: true })
      ;[0, 4, 7, 11].forEach((n, i) => kad(t + 8.8 + i * 0.14, x => duvac(x, visina(62, n), 1.5, 0.22, 2400)))
    },
    ugasi() {
      red = []
      zivi.forEach(x => { try { x.stop() } catch {} })
      zivi = []
      stisaj.gain.cancelScheduledValues(0)
      stisaj.gain.value = 1
    },
  }
}
