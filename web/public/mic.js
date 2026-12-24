// Turns microphone audio into 16 kHz PCM16 chunks of 100 ms.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.out = new Int16Array(1600); this.len = 0; this.level = 0; }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const x of input) {
      this.sum += x; this.n++; this.pos++;
      if (this.pos < this.step) continue;
      this.pos -= this.step;
      const v = Math.max(-1, Math.min(1, this.sum / this.n));
      this.sum = 0; this.n = 0;
      this.level = Math.max(this.level, Math.abs(v));
      this.out[this.len++] = v * 32767;
      if (this.len === this.out.length) {
        const pcm = this.out.slice();
        this.port.postMessage({ pcm: pcm.buffer, level: this.level }, [pcm.buffer]);
        this.len = 0; this.level = 0;
      }
    }
    return true;
  }
}
registerProcessor("mic", Mic);
