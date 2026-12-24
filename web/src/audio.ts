/** Microphone in, Sakha's voice out. */
export class CallAudio {
  private ctx = new AudioContext();
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private playing = new Set<AudioBufferSourceNode>();
  private playAt = 0;
  private out: AnalyserNode;
  private wave: Uint8Array<ArrayBuffer>;
  micLevel = 0;
  muted = false;

  constructor() {
    this.out = this.ctx.createAnalyser();
    this.out.fftSize = 512;
    this.wave = new Uint8Array(this.out.fftSize);
    this.out.connect(this.ctx.destination);
  }

  async start(send: (pcm: ArrayBuffer) => void) {
    await this.ctx.resume();
    // Echo cancellation stops Sakha from hearing and interrupting itself.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    await this.ctx.audioWorklet.addModule("/mic.js");
    this.node = new AudioWorkletNode(this.ctx, "mic");
    this.node.port.onmessage = ({ data }: MessageEvent<{ pcm: ArrayBuffer; level: number }>) => {
      this.micLevel = this.muted ? 0 : data.level;
      if (!this.muted) send(data.pcm);
    };
    this.ctx.createMediaStreamSource(this.stream).connect(this.node);
  }

  play(pcm: ArrayBuffer) {
    const samples = new Int16Array(pcm);
    const buffer = this.ctx.createBuffer(1, samples.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i]! / 32768;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.out);
    this.playAt = Math.max(this.playAt, this.ctx.currentTime + 0.05);
    source.start(this.playAt);
    this.playAt += buffer.duration;
    this.playing.add(source);
    source.onended = () => this.playing.delete(source);
  }
  stopPlaying() {
    for (const s of this.playing) s.stop();
    this.playing.clear();
    this.playAt = 0;
  }
  get speaking() { return this.playing.size > 0; }
  /** Loudness from 0 to 1 of whoever is talking. */
  get level() {
    if (!this.speaking) return Math.min(1, this.micLevel * 2.5);
    this.out.getByteTimeDomainData(this.wave);
    let peak = 0;
    for (const v of this.wave) peak = Math.max(peak, Math.abs(v - 128) / 128);
    return Math.min(1, peak * 1.6);
  }
  /** A short double tone when rest is over. */
  chime() {
    for (const [i, hz] of [660, 880].entries()) {
      const osc = this.ctx.createOscillator(), gain = this.ctx.createGain(), at = this.ctx.currentTime + i * 0.18;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(at); osc.stop(at + 0.3);
    }
  }
  close() {
    this.stopPlaying();
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.ctx.close();
  }
}
