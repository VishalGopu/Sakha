/** Microphone in, Sakha's voice out. */
export class CallAudio {
  private mic = new AudioContext();
  private out = new AudioContext({ sampleRate: 24000 }); // Bulbul's rate, so nothing is resampled piece by piece
  private stream: MediaStream | null = null;
  private player: AudioWorkletNode | null = null;
  private voiceLevel = 0;
  private micLevel = 0;
  private noise = 0.02;
  speaking = false;
  muted = false;

  async start(send: (pcm: ArrayBuffer) => void) {
    await Promise.all([this.mic.resume(), this.out.resume(), this.out.audioWorklet.addModule("/player.js")]);
    this.player = new AudioWorkletNode(this.out, "player", { numberOfInputs: 0, outputChannelCount: [1] });
    this.player.port.onmessage = ({ data }: MessageEvent<{ active: boolean; peak: number }>) => {
      this.speaking = data.active;
      this.voiceLevel = data.peak;
    };
    this.player.connect(this.out.destination);
    // Echo cancellation stops Sakha from hearing and interrupting itself.
    this.stream = await navigator.mediaDevices.getUserMedia({
      // Automatic gain would make a far-away voice as loud as the member, so it is off.
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 },
    });
    await this.mic.audioWorklet.addModule("/mic.js");
    const node = new AudioWorkletNode(this.mic, "mic");
    node.port.onmessage = ({ data }: MessageEvent<{ pcm: ArrayBuffer; level: number }>) => {
      // Learn the steady background level (a fan, for example) so the plate only moves for a voice.
      this.noise += (data.level - this.noise) * (data.level < this.noise ? 0.3 : 0.01);
      this.micLevel = this.muted ? 0 : Math.max(0, data.level - this.noise * 1.8);
      if (!this.muted) send(data.pcm);
    };
    this.mic.createMediaStreamSource(this.stream).connect(node);
  }

  play(pcm: ArrayBuffer) {
    this.speaking = true;
    this.player?.port.postMessage(new Int16Array(pcm), [pcm]);
  }
  stopPlaying() {
    this.player?.port.postMessage("stop");
  }
  /** Loudness from 0 to 1 of whoever is talking. */
  get level() {
    return Math.min(1, this.speaking ? this.voiceLevel * 1.6 : this.micLevel * 2.5);
  }
  /** A short double tone when rest is over. */
  chime() {
    for (const [i, hz] of [660, 880].entries()) {
      const osc = this.out.createOscillator(), gain = this.out.createGain(), at = this.out.currentTime + i * 0.18;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      osc.connect(gain).connect(this.out.destination);
      osc.start(at); osc.stop(at + 0.3);
    }
  }
  close() {
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.mic.close();
    void this.out.close();
  }
}
