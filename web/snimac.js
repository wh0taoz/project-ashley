class Snimac extends AudioWorkletProcessor {
  constructor() {
    super()
    this.zvuk = new Float32Array(1024)
    this.cist = new Float32Array(1024)
    this.n = 0
  }

  process([zvuk, cist]) {
    if (!zvuk[0]) return true
    if (this.n === 0) this.t = currentTime
    for (let i = 0; i < zvuk[0].length; i++) {
      this.zvuk[this.n] = zvuk[0][i]
      this.cist[this.n++] = cist[0] ? cist[0][i] : zvuk[0][i]
      if (this.n === 1024) {
        this.port.postMessage({ t: this.t, zvuk: this.zvuk.slice(), cist: this.cist.slice() })
        this.n = 0
        this.t = currentTime + (i + 1) / sampleRate
      }
    }
    return true
  }
}

registerProcessor('snimac', Snimac)
