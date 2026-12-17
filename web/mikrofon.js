const PAMTI = 12
const UCESTANOST = 16000
const NAJVISE_HZ = 7000
const GUSTO = 256

function wav(zvuk, ucestanost) {
  const v = new DataView(new ArrayBuffer(44 + zvuk.length * 2))
  const tekst = (mesto, t) => [...t].forEach((s, i) => v.setUint8(mesto + i, s.charCodeAt(0)))
  tekst(0, 'RIFF')
  v.setUint32(4, 36 + zvuk.length * 2, true)
  tekst(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, ucestanost, true)
  v.setUint32(28, ucestanost * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  tekst(36, 'data')
  v.setUint32(40, zvuk.length * 2, true)
  zvuk.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
  return new Blob([v.buffer], { type: 'audio/wav' })
}

async function smanji(zvuk, ucestanost) {
  const korak = ucestanost / UCESTANOST, pola = Math.ceil(ucestanost / 360)
  const rez = (2 * Math.min(NAJVISE_HZ, ucestanost * 0.45)) / ucestanost
  const jezgro = Float32Array.from({ length: 2 * pola * GUSTO + 1 }, (_, i) => {
    const x = i / GUSTO - pola, u = Math.PI * rez * x, v = (Math.PI * x) / pola
    return rez * (x ? Math.sin(u) / u : 1) * (0.42 + 0.5 * Math.cos(v) + 0.08 * Math.cos(2 * v))
  })
  const novi = new Float32Array(Math.floor(zvuk.length / korak))
  for (let i = 0; i < novi.length; i++) {
    const sredina = i * korak
    const od = Math.max(0, Math.ceil(sredina - pola)), dokle = Math.min(zvuk.length - 1, Math.floor(sredina + pola))
    let zbir = 0
    for (let j = od, k = Math.round((od - sredina + pola) * GUSTO); j <= dokle; j++, k += GUSTO) zbir += zvuk[j] * jezgro[k]
    novi[i] = zbir
    if (i % 4000 === 3999) await new Promise(x => setTimeout(x))
  }
  return wav(novi, UCESTANOST)
}

const jacina = blok => Math.sqrt(blok.reduce((z, x) => z + x * x, 0) / blok.length)

export async function otvoriMikrofon() {
  const zvuk = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
  const budi = zvuk.resume()
  const modul = zvuk.audioWorklet.addModule('snimac.js')
  modul.catch(() => {})
  const uslovi = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }
  let tok = await navigator.mediaDevices.getUserMedia(uslovi)
  await budi
  await modul
  const cvor = new AudioWorkletNode(zvuk, 'snimac', { numberOfInputs: 2, numberOfOutputs: 1 })
  const odDole = new BiquadFilterNode(zvuk, { type: 'highpass', frequency: 180 })
  const odGore = new BiquadFilterNode(zvuk, { type: 'lowpass', frequency: 3800 })
  const jos = new BiquadFilterNode(zvuk, { type: 'lowpass', frequency: 3800 })
  const tiho = new GainNode(zvuk, { gain: 0 })
  odDole.connect(odGore).connect(jos).connect(cvor, 0, 1)
  cvor.connect(tiho).connect(zvuk.destination)
  const blokovi = []
  let izvor, nivo = 0, naBlok = () => {}

  function prikljuci() {
    izvor?.disconnect()
    izvor = zvuk.createMediaStreamSource(tok)
    izvor.connect(cvor, 0, 0)
    izvor.connect(odDole)
  }
  prikljuci()

  cvor.port.onmessage = ({ data }) => {
    const b = { t: data.t, traje: 1024 / zvuk.sampleRate, zvuk: data.zvuk, nivo: jacina(data.cist) }
    nivo = b.nivo
    blokovi.push(b)
    while (blokovi[0].t < b.t - PAMTI) blokovi.shift()
    naBlok(b)
  }

  return {
    zvuk,
    get nivo() { return nivo },
    naSvakiBlok(f) { naBlok = f },
    async probudi() {
      if (zvuk.state !== 'running') await zvuk.resume()
      if (tok.getAudioTracks()[0].readyState === 'live') return
      tok = await navigator.mediaDevices.getUserMedia(uslovi)
      prikljuci()
    },
    async uzmi(od, dokle) {
      const delovi = blokovi.filter(b => b.t >= od && b.t < dokle)
      if (!delovi.length) return null
      const sve = new Float32Array(delovi.length * 1024)
      delovi.forEach((b, i) => sve.set(b.zvuk, i * 1024))
      return { pocetak: delovi[0].t, wav: await smanji(sve, zvuk.sampleRate) }
    },
  }
}
