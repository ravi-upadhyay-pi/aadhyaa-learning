/** The recordings listed in `audio/phonemes.json`. Each one loads when it is first needed. */

// Said on their own, these sounds must be short. A recording that rings on turns "b" into "buh".
const SHORT_SOUNDS = new Set(['b', 'c', 'd', 'g', 'j', 'k', 'p', 'q', 't']);
const SHORT_SECONDS = 0.14;

export class Clips {
  private context: AudioContext;
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private files: Record<string, string> | null = null;

  constructor(context: AudioContext) {
    this.context = context;
  }

  /** Returns the recording as an `AudioBuffer`, or null when there is none. */
  async get(name: string): Promise<AudioBuffer | null> {
    if (!this.loading.has(name)) this.loading.set(name, this.load(name));
    try {
      return await this.loading.get(name)!;
    } catch {
      // The connection may be back the next time this is needed.
      this.loading.delete(name);
      return null;
    }
  }

  private async load(name: string): Promise<AudioBuffer | null> {
    if (!this.files) {
      const data = await (await fetch('./audio/phonemes.json')).json() as { clips: Record<string, string> };
      this.files = data.clips;
    }
    const file = this.files[name];
    if (!file) return null;
    const response = await fetch(`./audio/${file}`);
    if (!response.ok) return null;
    const recording = await this.context.decodeAudioData(await response.arrayBuffer());
    return SHORT_SOUNDS.has(name) ? shorten(this.context, recording) : recording;
  }
}

/** Removes the silence at the start, and fades out before a vowel can follow. */
function shorten(context: AudioContext, recording: AudioBuffer): AudioBuffer {
  const { sampleRate, numberOfChannels } = recording;
  const firstLoud = recording.getChannelData(0).findIndex((sample) => Math.abs(sample) > 0.015);
  const start = Math.max(0, firstLoud - Math.floor(sampleRate * 0.004));
  const length = Math.min(Math.floor(sampleRate * SHORT_SECONDS), recording.length - start);
  const fadeIn = Math.floor(sampleRate * 0.004);
  const fadeOut = Math.floor(sampleRate * 0.022);
  const short = context.createBuffer(numberOfChannels, length, sampleRate);
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const samples = short.getChannelData(channel);
    samples.set(recording.getChannelData(channel).subarray(start, start + length));
    for (let i = 0; i < length; i++) {
      samples[i] *= Math.min(1, i / fadeIn, (length - 1 - i) / fadeOut);
    }
  }
  return short;
}
