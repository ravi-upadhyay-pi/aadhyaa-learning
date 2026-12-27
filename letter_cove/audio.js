/**
 * Letter Cove's voice, procedural foley, and 6-biome ambient soundscapes, in three tiers:
 *   1. Recordings listed in `audio/phonemes.json` (phonics, words, numbers, phrases).
 *   2. The browser's speech voice as a fallback when a clip isn't loaded or is missing.
 *   3. A Web Audio synth that is always there: formant vowels, hummed nasals,
 *      hissed fricatives, clipped stops (<= 0.14 s), plus tactile foley and 6 biome soundscapes.
 */
export const ANCHORS = {
  a: 'apple', b: 'bug', c: 'cat', d: 'dog', e: 'egg', f: 'fox', g: 'gift', h: 'hat', i: 'igloo', j: 'jet',
  k: 'kite', l: 'lollipop', m: 'moon', n: 'net', o: 'octopus', p: 'pig', q: 'queen', r: 'ring', s: 'sun',
  t: 'turtle', u: 'umbrella', v: 'van', w: 'wig', x: 'box', y: 'yo-yo', z: 'zebra',
};

export const PHRASES = {
  great_job: 'Great job!',
  you_did_it: 'You did it!',
  awesome: 'Awesome!',
  hooray: 'Hooray!',
  way_to_go: 'Way to go!',
  try_again: 'Try again!',
  almost_listen_closely: 'Almost, listen closely!',
  find_the_sound: 'Find the sound!',
  spell_the_word: 'Spell the word!',
  find_the_missing_letter: 'Find the missing letter!',
  find_all_the_words_that_start_with: 'Find all the words that start with',
  how_many_do_you_see: 'How many do you see?',
  what_is: 'What is',
  plus: 'plus',
  minus: 'minus',
  equals: 'equals',
  // Mystery Crates (DECODE)
  decode_the_word: 'Read the word and pick the matching crate!',
  sound_it_out: 'Sound it out!',
  thats: "That's",
  ends_with: 'ends with',
  starts_with: 'starts with',
  middle_sound: 'has the middle sound',
  look_closely: 'Look closely at every letter!',
  listen_and_blend: 'Listen and blend!',
  // Star-Grid (STARGRID)
  peek_closely: 'Peek closely at the stars!',
  how_many_stars: 'How many stars did you see?',
  fill_the_pod: 'Load the star pod!',
  fill_to_ten: 'Fill the pod to ten!',
  peek_again: 'Let us peek again!',
  keep_stars_open: "Let's keep the stars open to count!",
  // Rocket Numberblocks & Bounce (ROCKET)
  build_the_rocket: 'Build the rocket booster!',
  split_the_rod: 'Split the booster rod!',
  makes: 'makes',
  too_long: 'too long!',
  too_short: 'too short!',
  just_right: 'Just right!',
  blast_off: 'Blast off!',
  // Dino Wagons & Fossil Balance Seesaw (DINO)
  how_many_dinos: 'How many dinos now?',
  how_many_left: 'How many are left?',
  none_left: 'Empty wagon, zero dinos left!',
  which_has_more: 'Which tray has more?',
  which_has_fewer: 'Which tray has fewer?',
  balance_the_seesaw: 'Make both sides equal!',
  balanced: 'Balanced! Both sides are equal!',
  // Patterns, Heart Words, Story, Story Cove, Worlds & Travel
  whats_next: 'What comes next in the pattern?',
  skip_count_by: 'Skip count together!',
  bake_heart_word: 'Tap the sounds and stamp the heart!',
  stamp_heart_jam: 'Stamp the heart jam on the tricky part!',
  sound_it_out_seal: 'Sound it out! Every letter follows the rules!',
  spot_heart_word: 'Find the heart word in the story!',
  tap_every: 'Tap every',
  story_unlocked: 'Page unlocked in your Storybook Archive!',
  pick_the_scene: 'Which picture matches the story?',
  story_cove_listen: 'Listen to the story problem!',
  next_stop: 'All aboard to the next world!',
  pick_a_world: 'Pick a world to explore!',
  welcome_sanctuary: 'Welcome to Critter Sanctuary!',
  chapter_complete: 'Chapter complete! Next stop!',
  listen_again: 'Listen again!',
};

export const VOICE_PRIORITY = {
  P0_SYSTEM_STOP: 0,
  P1_CHILD_DIRECT: 1,
  P2_CORRECTIVE_LOCKED: 2,
  P3_CELEBRATION_CHAIN: 3,
  P4_PROMPT_INTRO: 4,
  P5_IDLE_REPEAT: 5,
};

/**
 * Only pure short vowels use speech fallback if clips are missing; consonants
 * always use the crisp Web Audio synth so stop consonants never gain a "buh/puh/tuh" schwa.
 */
const SPOKEN = {
  e: 'eh', i: 'ih', o: 'ah', u: 'uh',
};

const STOP_CONSONANTS = new Set(['b', 'p', 't', 'd', 'k', 'c', 'ck', 'g', 'j', 'q', 'ch']);
const MAX_STOP_DUR_SEC = 0.14;

// Tier 3 synth recipes. `v` = voiced formants [f1, f2, f3], `n` = noise band [Hz, Q, level],
// `burst` = clipped plosive release [Hz, level]. Stop consonants (b, p, t, d, k, c, ck, g, j, q, ch)
// stay strictly <= 0.14 s total with zero schwa formant glides.
const SOUND = {
  a: { v: [860, 1950, 2900], dur: 0.46 },
  e: { v: [640, 2150, 2950], dur: 0.42 },
  i: { v: [430, 2400, 3050], dur: 0.40 },
  o: { v: [820, 1180, 2750], dur: 0.46 },
  u: { v: [740, 1380, 2750], dur: 0.42 },
  s: { n: [7200, 1.4, 0.42], dur: 0.62 },
  z: { n: [6800, 1.4, 0.26], v: [260, 1500, 2500], level: 0.45, dur: 0.6 },
  f: { n: [5200, 0.5, 0.20], dur: 0.55 },
  v: { n: [4600, 0.5, 0.10], v: [260, 1150, 2300], level: 0.6, dur: 0.55 },
  h: { n: [1400, 0.7, 0.30], dur: 0.32 },
  m: { v: [270, 1000, 2100], level: 0.95, dur: 0.62 },
  n: { v: [280, 1650, 2550], level: 0.9, dur: 0.6 },
  l: { v: [370, 1150, 2800], dur: 0.52 },
  r: { v: [380, 1200, 1650], dur: 0.52 },
  w: { v: [310, 700, 2300], dur: 0.20 },
  y: { v: [290, 2300, 3050], dur: 0.20 },
  p: { burst: [900, 0.55], dur: 0.11 },
  t: { burst: [4200, 0.50], dur: 0.11 },
  k: { burst: [1900, 0.55], dur: 0.11 },
  b: { burst: [480, 0.42], v: [260, 780, 2100], level: 0.52, dur: 0.095 },
  d: { burst: [3200, 0.38], v: [280, 1650, 2550], level: 0.45, dur: 0.095 },
  g: { burst: [1700, 0.40], v: [280, 1950, 2450], level: 0.48, dur: 0.105 },
  j: { burst: [2600, 0.38], n: [2900, 1.4, 0.30], v: [290, 1850, 2550], level: 0.42, dur: 0.11 },
  q: { burst: [1700, 0.50], v: [310, 700, 2300], dur: 0.11 },
  x: { burst: [1900, 0.50], n: [7000, 1.4, 0.36], dur: 0.36 },
  sh: { n: [3200, 1.5, 0.36], dur: 0.52 },
  ch: { burst: [2800, 0.42], n: [3400, 1.4, 0.34], dur: 0.11 },
  th: { n: [4200, 0.6, 0.24], dur: 0.48 },
  ng: { v: [270, 1200, 2200], level: 0.9, dur: 0.52 },
  ai: { v: [510, 2100, 2900], dur: 0.44 },
  wh: { n: [900, 0.8, 0.25], v: [310, 700, 2300], dur: 0.24 },
  qu: { burst: [1700, 0.50], v: [310, 700, 2300], dur: 0.18 },
};
SOUND.c = SOUND.k;
SOUND.ck = SOUND.k;

const PENTA = [0, 2, 4, 7, 9];
const note = (i) => 261.63 * 2 ** ((PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const isPageHidden = () => typeof document !== 'undefined' && Boolean(document.hidden);

const AMBIENT_REST = 0.035;
const AMBIENT_DUCK = 0.009; // -12 dB beneath speech
const VOICE_INTERRUPT_FADE_SEC = 0.035;
const P5_COOLDOWN_MS = 2500;
const BIOME_CROSSFADE_SEC = 1.2;

const PREF_KEYS = {
  voice: 'lc_voice',
  sfx: 'lc_sfx',
  music: 'lc_music',
  mute: 'lc_mute',
};

function readBoolPref(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    return raw !== '0' && raw !== 'false';
  } catch {
    return fallback;
  }
}

function writeBoolPref(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value ? '1' : '0');
  } catch { /* Private mode or storage disabled. */ }
}

/**
 * Single-channel priority voice director. Guarantees at most one active voice
 * at any instant, 35 ms clickless interruption fades, P2 corrective lock windows,
 * sequential P3 celebration queueing, and P5 idle-repeat cooldown gating.
 */
export class VoiceDirector {
  constructor(audio) {
    this.audio = audio;
    this.active = null;
    this.queue = [];
    this.protectedUntil = 0;
    this.lastP1to4At = -Infinity;
    this.lastDedupeKey = '';
    this.lastDedupeAt = -Infinity;
    this.nextTicketId = 0;
    this._inDrain = false;
  }

  isBusy() {
    return Boolean((this.active && !this.active.cancelled) || this.queue.length > 0);
  }

  isSpeaking() {
    return Boolean(this.active && !this.active.cancelled);
  }

  _clearQueue(result = false) {
    while (this.queue.length) {
      const item = this.queue.shift();
      item.cancelled = true;
      item.resolve(result);
      try { item.onDone?.(result); } catch { /* Ignore caller callback errors. */ }
    }
  }

  _cancelTicket(ticket, fadeSec = VOICE_INTERRUPT_FADE_SEC) {
    if (!ticket || ticket.cancelled) return;
    ticket.cancelled = true;
    const { ctx } = this.audio;
    const t = ctx ? ctx.currentTime : 0;

    if (ctx && ticket.gainNode?.gain) {
      const g = ticket.gainNode.gain;
      try {
        g.cancelScheduledValues?.(t);
        g.setValueAtTime?.(g.value, t);
        g.linearRampToValueAtTime?.(0, t + fadeSec);
      } catch { /* Mocked/minimal GainNode fallback. */ }
    }

    for (const s of ticket.sources) {
      try {
        s.stop(ctx ? t + fadeSec + 0.005 : 0);
      } catch { /* Already stopped. */ }
    }
    ticket.sources.clear();

    if (ticket.usedSpeech && typeof window !== 'undefined') {
      try { window.speechSynthesis?.cancel?.(); } catch { /* Ignore speech engine errors. */ }
    }

    for (const abort of ticket.aborts) {
      try { abort(); } catch { /* Ignore abort callback errors. */ }
    }
    ticket.aborts.clear();
  }

  stop(fadeMs = 35) {
    this.protectedUntil = 0;
    this.lastDedupeKey = '';
    this._clearQueue(false);
    if (this.active) {
      const prev = this.active;
      this.active = null;
      this._cancelTicket(prev, Math.max(0, fadeMs) / 1000);
    }
    if (typeof window !== 'undefined') {
      try { window.speechSynthesis?.cancel?.(); } catch { /* Ignore speech engine errors. */ }
    }
    this.audio._syncDucking();
  }

  play(opts = {}) {
    return this.say(opts);
  }

  say({
    priority = VOICE_PRIORITY.P4_PROMPT_INTRO,
    parts = [],
    lockMs = 0,
    dedupeKey = '',
    cancelPrevious = null,
    onDone = null,
  } = {}) {
    const prio = Math.max(0, Math.min(5, Number(priority) | 0));
    const list = Array.isArray(parts) ? parts : [parts];
    const now = nowMs();
    const finishEarly = (val) => {
      try { onDone?.(val); } catch { /* Ignore caller callback errors. */ }
      return Promise.resolve(val);
    };

    // P0: immediate system stop & queue purge.
    if (prio === VOICE_PRIORITY.P0_SYSTEM_STOP) {
      this.stop(35);
      if (!list.length) return finishEarly(true);
    }

    // Dedupe rapid identical keys while active, queued, or within 350 ms.
    if (dedupeKey) {
      const dupActive = this.active && !this.active.cancelled && this.active.dedupeKey === dedupeKey;
      const dupQueued = this.queue.some((q) => q.dedupeKey === dedupeKey);
      const dupRecent = this.lastDedupeKey === dedupeKey && (now - this.lastDedupeAt) < 350;
      if (dupActive || dupQueued || dupRecent) return finishEarly(false);
    }

    // P5: silently drops if ANY P1-P4 is active, queued, or finished within 2500 ms.
    if (prio === VOICE_PRIORITY.P5_IDLE_REPEAT) {
      if (!this.audio._voiceActive()) return finishEarly(false);
      const activeP1to4 = this.active && !this.active.cancelled && this.active.priority <= VOICE_PRIORITY.P4_PROMPT_INTRO;
      const queuedP1to4 = this.queue.some((q) => q.priority <= VOICE_PRIORITY.P4_PROMPT_INTRO);
      if (activeP1to4 || queuedP1to4 || (now - this.lastP1to4At) < P5_COOLDOWN_MS || this.isBusy()) {
        return finishEarly(false);
      }
    }

    // P1: respects active P2 corrective lock window (`protectedUntil`).
    if (prio === VOICE_PRIORITY.P1_CHILD_DIRECT && now < this.protectedUntil) {
      return finishEarly(false);
    }

    if (dedupeKey) {
      this.lastDedupeKey = dedupeKey;
      this.lastDedupeAt = now;
    }

    const summary = this.audio._formatSaid(list);
    if (summary) this.audio._pushSaid(summary);

    // If voice channel is muted/disabled or AudioContext hasn't been unlocked yet, return cleanly.
    if (!this.audio._voiceActive() || !this.audio.ctx) {
      return finishEarly(false);
    }

    if (prio === VOICE_PRIORITY.P2_CORRECTIVE_LOCKED) {
      this.protectedUntil = now + (lockMs > 0 ? lockMs : 280);
    }
    if (prio >= VOICE_PRIORITY.P1_CHILD_DIRECT && prio <= VOICE_PRIORITY.P4_PROMPT_INTRO) {
      this.lastP1to4At = now;
    }

    return new Promise((resolve) => {
      const ticket = {
        id: ++this.nextTicketId,
        priority: prio,
        parts: list,
        lockMs,
        dedupeKey,
        onDone,
        cancelled: false,
        usedSpeech: false,
        gainNode: null,
        sources: new Set(),
        aborts: new Set(),
        resolve,
        needsFadeWait: false,
      };

      const hasActive = Boolean(this.active && !this.active.cancelled);

      // Determine interrupt vs queue policy.
      if (prio === VOICE_PRIORITY.P3_CELEBRATION_CHAIN && cancelPrevious !== true) {
        if (hasActive && (this.active.priority === VOICE_PRIORITY.P3_CELEBRATION_CHAIN || now < this.protectedUntil)) {
          // Sequential P3 celebration chain: queue behind active P3 (ahead of any stale P4/P5).
          this.queue = this.queue.filter((q) => q.priority <= VOICE_PRIORITY.P3_CELEBRATION_CHAIN);
          this.queue.push(ticket);
          return;
        }
        if (hasActive && this.active.priority !== VOICE_PRIORITY.P3_CELEBRATION_CHAIN) {
          this._clearQueue(false);
          const prev = this.active;
          this._cancelTicket(prev, VOICE_INTERRUPT_FADE_SEC);
          ticket.needsFadeWait = true;
        }
      } else if (prio === VOICE_PRIORITY.P4_PROMPT_INTRO && cancelPrevious !== true) {
        if (hasActive && (this.active.priority <= VOICE_PRIORITY.P3_CELEBRATION_CHAIN || now < this.protectedUntil)) {
          // Never clip active P1-P3 celebration/teaching; replace only stale queued prompts.
          this.queue = this.queue.filter((q) => q.priority < VOICE_PRIORITY.P4_PROMPT_INTRO);
          this.queue.push(ticket);
          return;
        }
        if (hasActive) {
          this.queue = this.queue.filter((q) => q.priority < VOICE_PRIORITY.P4_PROMPT_INTRO);
          const prev = this.active;
          this._cancelTicket(prev, VOICE_INTERRUPT_FADE_SEC);
          ticket.needsFadeWait = true;
        }
      } else if (cancelPrevious === false && hasActive) {
        this.queue.push(ticket);
        return;
      } else {
        // P0, P1 (outside lock), P2, or explicit cancelPrevious: true.
        if (prio !== VOICE_PRIORITY.P3_CELEBRATION_CHAIN) {
          this._clearQueue(false);
        }
        if (hasActive) {
          const prev = this.active;
          this._cancelTicket(prev, VOICE_INTERRUPT_FADE_SEC);
          ticket.needsFadeWait = true;
        }
      }

      this._startTicket(ticket);
    });
  }

  async _startTicket(ticket) {
    this.active = ticket;
    const { ctx } = this.audio;
    if (ctx && typeof GainNode === 'function') {
      try {
        ticket.gainNode = new GainNode(ctx, { gain: 1 });
        if (this.audio.voiceGain) ticket.gainNode.connect(this.audio.voiceGain);
        else if (this.audio.master) ticket.gainNode.connect(this.audio.master);
      } catch {
        ticket.gainNode = null;
      }
    }

    this.audio._syncDucking();

    try {
      if (ticket.needsFadeWait) {
        await this.audio._waitForTicket(ticket, Math.ceil(VOICE_INTERRUPT_FADE_SEC * 1000));
      }
      for (const rawPart of ticket.parts) {
        if (ticket.cancelled || !this.audio._voiceActive()) break;
        await this.audio._executePart(rawPart, ticket);
      }
    } finally {
      if (ticket.priority >= VOICE_PRIORITY.P1_CHILD_DIRECT && ticket.priority <= VOICE_PRIORITY.P4_PROMPT_INTRO) {
        this.lastP1to4At = nowMs();
      }
      if (this.active === ticket) {
        this.active = null;
      }
      this._drainQueue();
      const completed = !ticket.cancelled;
      ticket.resolve(completed);
      try { ticket.onDone?.(completed); } catch { /* Ignore caller callback errors. */ }
    }
  }

  _drainQueue() {
    if (this._inDrain) return;
    this._inDrain = true;
    try {
      while (!this.active && this.queue.length > 0 && this.audio._voiceActive()) {
        const next = this.queue.shift();
        if (next && !next.cancelled) {
          this._startTicket(next);
        }
      }
    } finally {
      this._inDrain = false;
      if (!this.active && this.queue.length === 0) {
        this.audio._syncDucking();
      }
    }
  }
}

export class CoveAudio {
  constructor() {
    this.ctx = null;
    this.muted = readBoolPref(PREF_KEYS.mute, false);
    this.voiceEnabled = readBoolPref(PREF_KEYS.voice, true);
    this.sfxEnabled = readBoolPref(PREF_KEYS.sfx, true);
    this.musicEnabled = readBoolPref(PREF_KEYS.music, true);

    this.voice = null;
    this.ticket = 0;
    this.clips = new Map();
    this._loading = null;
    this._activeSource = null;
    this._activeSources = new Set();
    this._seaStarted = false;

    this.master = null;
    this.voiceGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.ambientBus = null;
    this.room = null;
    this.noise = null;

    this.said = []; // recent lines, newest last (handy for tests and captions)
    this.currentBiome = 5; // default Sanctuary Cove
    this._biomeChannels = new Map();
    this._biomeIntervals = [];
    this._isDucked = false;

    this._lastHoverGlobalAt = -Infinity;
    this._lastHoverTargetAt = new Map();
    this._clipManifest = null;
    this._clipLoading = new Map();

    this.voiceDirector = new VoiceDirector(this);
  }

  _voiceActive() {
    return !this.muted && this.voiceEnabled;
  }

  _sfxActive() {
    return !this.muted && this.sfxEnabled;
  }

  _musicActive() {
    return !this.muted && this.musicEnabled;
  }

  /** Browsers only allow sound after a click, so this runs from the play button. */
  unlock() {
    if (this.ctx) {
      this.ctx.resume?.();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    const squash = new DynamicsCompressorNode(ctx, { threshold: -16, ratio: 4 });
    // Master stays open so independent channel mutes never break audio unlock.
    this.master = new GainNode(ctx, { gain: 0.85 });
    this.master.connect(squash).connect(ctx.destination);

    this.voiceGain = new GainNode(ctx, { gain: this._voiceActive() ? 1 : 0 });
    this.voiceGain.connect(this.master);

    this.sfxGain = new GainNode(ctx, { gain: this._sfxActive() ? 1 : 0 });
    this.sfxGain.connect(this.master);

    this.ambientGain = new GainNode(ctx, { gain: this._musicActive() ? AMBIENT_REST : 0 });
    this.ambientGain.connect(this.master);

    this.ambientBus = new GainNode(ctx, { gain: 1 / AMBIENT_REST });
    this.ambientBus.connect(this.ambientGain);

    // A short, bright room made from decaying noise (gated under sfxGain).
    const len = Math.floor(ctx.sampleRate * 1.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    this.room = new GainNode(ctx, { gain: 0.16 });
    this.room.connect(new ConvolverNode(ctx, { buffer: ir })).connect(this.sfxGain);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this._startBiomeSoundscape(this.currentBiome);
    this.pickVoice();
    window.speechSynthesis?.addEventListener?.('voiceschanged', () => this.pickVoice());
    this.loadClips();
  }

  getAudioPrefs() {
    return {
      voice: this.voiceEnabled,
      sfx: this.sfxEnabled,
      music: this.musicEnabled,
      muted: this.muted,
    };
  }

  setVoiceEnabled(on) {
    this.voiceEnabled = Boolean(on);
    writeBoolPref(PREF_KEYS.voice, this.voiceEnabled);
    if (!this._voiceActive()) {
      this.voiceDirector.stop(35);
    }
    this._syncChannelGains();
  }

  setSfxEnabled(on) {
    this.sfxEnabled = Boolean(on);
    writeBoolPref(PREF_KEYS.sfx, this.sfxEnabled);
    this._syncChannelGains();
  }

  setMusicEnabled(on) {
    this.musicEnabled = Boolean(on);
    writeBoolPref(PREF_KEYS.music, this.musicEnabled);
    this._syncChannelGains();
  }

  setMuted(on) {
    this.muted = Boolean(on);
    writeBoolPref(PREF_KEYS.mute, this.muted);
    if (this.muted) {
      this.voiceDirector.stop(35);
    }
    this._syncChannelGains();
  }

  _syncChannelGains() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.voiceGain?.gain?.setTargetAtTime?.(this._voiceActive() ? 1 : 0, t, 0.02);
    this.sfxGain?.gain?.setTargetAtTime?.(this._sfxActive() ? 1 : 0, t, 0.02);
    this._syncDucking(true);
  }

  _syncDucking(immediateToggle = false) {
    if (!this.ctx || !this.ambientGain) return;
    const g = this.ambientGain.gain;
    const t = this.ctx.currentTime;
    const speaking = this.voiceDirector.isSpeaking() && this._voiceActive();
    if (!this._musicActive()) {
      this._isDucked = false;
      g.cancelScheduledValues?.(t);
      g.setTargetAtTime?.(0, t, 0.025);
      return;
    }
    const target = speaking ? AMBIENT_DUCK : AMBIENT_REST;
    const tau = immediateToggle ? 0.03 : (speaking ? 0.028 : 0.085); // ~80 ms attack / ~250 ms release
    if (this._isDucked === speaking && !immediateToggle) return;
    this._isDucked = speaking;
    g.cancelScheduledValues?.(t);
    g.setTargetAtTime?.(target, t, tau);
  }

  _duckAmbient(ducked) {
    if (!this.ctx || !this.ambientGain) return;
    if (!this._musicActive()) {
      this.ambientGain.gain.cancelScheduledValues?.(this.ctx.currentTime);
      this.ambientGain.gain.setTargetAtTime?.(0, this.ctx.currentTime, 0.025);
      return;
    }
    const g = this.ambientGain.gain;
    const t = this.ctx.currentTime;
    const target = ducked ? AMBIENT_DUCK : AMBIENT_REST;
    this._isDucked = Boolean(ducked);
    g.cancelScheduledValues?.(t);
    g.setTargetAtTime?.(target, t, ducked ? 0.028 : 0.085);
  }

  pickVoice() {
    const all = window.speechSynthesis?.getVoices?.() ?? [];
    const score = (v) => (/^en[-_]US/i.test(v.lang) ? 4 : /^en/i.test(v.lang) ? 2 : -9)
      + (/google us english|samantha|jenny|aria|ava|natural/i.test(v.name) ? 3 : 0);
    this.voice = all.filter((v) => score(v) > 0).sort((a, b) => score(b) - score(a))[0] ?? null;
  }

  async loadClips() {
    if (this._loading) return this._loading;
    this._loading = (async () => {
      try {
        const res = await fetch('./audio/phonemes.json');
        if (!res.ok) return;
        const { clips } = await res.json();
        this._clipManifest = clips ?? {};
      } catch { /* The manifest is optional. */ }
    })();
    return this._loading;
  }

  /** Lazily fetches and decodes a single audio clip on first use (cached in Map). */
  async _ensureClip(key) {
    if (!key || !this.ctx) return false;
    if (this.clips.has(key)) return true;
    await this.loadClips();
    const file = this._clipManifest?.[key];
    if (!file) return false;
    if (this._clipLoading.has(key)) return this._clipLoading.get(key);
    const p = (async () => {
      try {
        const r = await fetch(`./audio/${file}`);
        if (!r.ok) return false;
        const data = await r.arrayBuffer();
        if (!this.ctx) return false;
        const decoded = await this.ctx.decodeAudioData(data);
        this.clips.set(key, STOP_CONSONANTS.has(key) ? this._trimStopBuffer(decoded) : decoded);
        return true;
      } catch {
        return false;
      } finally {
        this._clipLoading.delete(key);
      }
    })();
    this._clipLoading.set(key, p);
    return p;
  }

  /**
   * Trims leading encoder silence and caps stop consonants strictly to <= 0.14 s
   * with smooth micro-ramps so stops never carry a trailing schwa ("buh/puh/tuh").
   */
  _trimStopBuffer(buffer) {
    if (!this.ctx || !buffer || typeof buffer.getChannelData !== 'function') return buffer;
    const sr = buffer.sampleRate;
    const ch0 = buffer.getChannelData(0);
    let onset = 0;
    for (let i = 0; i < ch0.length; i++) {
      if (Math.abs(ch0[i]) > 0.015) {
        onset = Math.max(0, i - Math.floor(sr * 0.004));
        break;
      }
    }
    const maxSamples = Math.floor(sr * MAX_STOP_DUR_SEC);
    const outLen = Math.max(1, Math.min(maxSamples, buffer.length - onset));
    if (onset === 0 && buffer.length <= maxSamples) return buffer;
    const trimmed = this.ctx.createBuffer(buffer.numberOfChannels, outLen, sr);
    const fadeIn = Math.min(Math.floor(sr * 0.004), Math.floor(outLen * 0.2));
    const fadeOut = Math.min(Math.floor(sr * 0.022), Math.floor(outLen * 0.35));
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c);
      const dst = trimmed.getChannelData(c);
      for (let i = 0; i < outLen; i++) {
        let s = src[onset + i];
        if (fadeIn > 0 && i < fadeIn) s *= i / fadeIn;
        if (fadeOut > 0 && i >= outLen - fadeOut) s *= (outLen - 1 - i) / fadeOut;
        dst[i] = s;
      }
    }
    return trimmed;
  }

  // ---- VoiceDirector API & backwards-compatible speech methods -------------

  isBusy() {
    return this.voiceDirector.isBusy();
  }

  stopSpeech(fadeMs = 35) {
    this.voiceDirector.stop(fadeMs);
  }

  sayVoice(opts) {
    return this.voiceDirector.say(opts);
  }

  play(optsOrKey) {
    if (typeof optsOrKey === 'string') {
      const clean = optsOrKey.toLowerCase();
      return this.sayVoice({
        priority: VOICE_PRIORITY.P1_CHILD_DIRECT,
        parts: [{ type: this.clips.has(clean) ? 'clip' : 'word', key: clean, value: optsOrKey }],
      });
    }
    return this.sayVoice(optsOrKey);
  }

  line(parts, opts = {}) {
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P4_PROMPT_INTRO,
      parts,
      cancelPrevious: opts.cancelPrevious ?? true,
      onDone: opts.onDone ?? null,
    });
  }

  sound(ch, opts = {}) {
    const level = typeof opts.level === 'number' ? opts.level : 1.0;
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P1_CHILD_DIRECT,
      parts: [{ type: 'sound', value: ch, level }],
      cancelPrevious: opts.cancelPrevious ?? null,
      onDone: opts.onDone ?? null,
    });
  }

  word(w, opts = {}) {
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P1_CHILD_DIRECT,
      parts: [{ type: 'word', value: w }],
      cancelPrevious: opts.cancelPrevious ?? null,
      onDone: opts.onDone ?? null,
    });
  }

  number(n, opts = {}) {
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P1_CHILD_DIRECT,
      parts: [{ type: 'number', value: n }],
      cancelPrevious: opts.cancelPrevious ?? null,
      onDone: opts.onDone ?? null,
    });
  }

  phrase(key, opts = {}) {
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P4_PROMPT_INTRO,
      parts: [{ type: 'phrase', key }],
      cancelPrevious: opts.cancelPrevious ?? null,
      onDone: opts.onDone ?? null,
    });
  }

  sweepBlend(chars, wholeWord, opts = {}) {
    return this.sayVoice({
      priority: opts.priority ?? VOICE_PRIORITY.P3_CELEBRATION_CHAIN,
      parts: [{ type: 'sweepBlend', chars, word: wholeWord }],
      cancelPrevious: opts.cancelPrevious ?? null,
      dedupeKey: opts.dedupeKey ?? '',
      lockMs: opts.lockMs ?? 0,
      onDone: opts.onDone ?? null,
    });
  }

  speak(text, rate = 0.9, pitch = 1.1, volume = 1) {
    return this.sayVoice({
      priority: VOICE_PRIORITY.P1_CHILD_DIRECT,
      parts: [{ type: 'speak', text, rate, pitch, volume }],
    });
  }

  _pushSaid(line) {
    this.said.push(line);
    if (this.said.length > 40) this.said.shift();
  }

  _formatSaid(parts) {
    const label = (p) => {
      if (!p) return '';
      if (typeof p === 'string') return p;
      const t = p.type;
      if (t === 'pause' || (!t && (p.pause !== undefined || p.gap !== undefined))) return '';
      if (t === 'sfx' || (!t && p.sfx !== undefined)) return '';
      if (t === 'sweepBlend' || (!t && (p.sweepBlend !== undefined || p.sweep !== undefined))) {
        const chars = p.sweepBlend ?? p.sweep ?? p.chars ?? p.toks ?? p.tokens ?? [];
        const list = (Array.isArray(chars) ? chars : [...String(chars ?? '')])
          .map((c) => String(c).toLowerCase().replace(/[^a-z]/g, ''))
          .filter(Boolean);
        const w = p.word ?? p.wholeWord ?? '';
        return `${list.map((c) => `/${c}/`).join('')}${w ? ` ${w}` : ''}`.trim();
      }
      if (t === 'clip' || (!t && p.clip !== undefined)) return String(p.key ?? p.clip ?? p.value ?? '');
      if (t === 'sound' || (!t && p.sound !== undefined)) return `/${p.value ?? p.sound ?? p.ch ?? ''}/`;
      if (t === 'number' || (!t && p.number !== undefined && p.number !== null)) {
        return String(p.value ?? p.number);
      }
      if (t === 'phrase' || (!t && p.phrase !== undefined)) {
        const k = p.key ?? p.phrase ?? p.value ?? '';
        return PHRASES[k] ?? k;
      }
      if (t === 'speak' || (!t && p.speak !== undefined)) return String(p.text ?? p.speak ?? p.value ?? '');
      if (t === 'word' || (!t && p.word !== undefined)) return String(p.value ?? p.word ?? '');
      return '';
    };
    return parts.map(label).filter(Boolean).join(' ').trim();
  }

  _waitForTicket(ticket, ms) {
    const dur = Math.max(0, Number(ms) || 0);
    if (!dur) return Promise.resolve();
    if (ticket?.cancelled) return Promise.resolve();
    return new Promise((done) => {
      let finished = false;
      let timer = null;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        ticket?.aborts?.delete(finish);
        done();
      };
      ticket?.aborts?.add(finish);
      timer = setTimeout(finish, dur);
    });
  }

  async _executePart(p, ticket) {
    if (!p || ticket.cancelled || !this._voiceActive()) return;
    if (typeof p === 'string') {
      await this._execWord(p, ticket);
      return;
    }
    const t = p.type;
    if (t === 'pause' || (!t && (p.pause !== undefined || p.gap !== undefined))) {
      await this._waitForTicket(ticket, p.ms ?? p.dur ?? p.duration ?? p.pause ?? p.gap ?? 0);
      return;
    }
    if (t === 'sfx' || (!t && p.sfx !== undefined)) {
      const spec = typeof p.sfx === 'object' && p.sfx !== null ? p.sfx : p;
      const fnName = spec.method ?? spec.name ?? (typeof p.sfx === 'string' ? p.sfx : null);
      const args = Array.isArray(spec.args) ? spec.args : (spec.arg !== undefined ? [spec.arg] : []);
      if (fnName && typeof this[fnName] === 'function') this[fnName](...args);
      return;
    }
    if (t === 'sweepBlend' || (!t && (p.sweepBlend !== undefined || p.sweep !== undefined))) {
      await this._execSweepBlend(p.sweepBlend ?? p.sweep ?? p.chars ?? p.toks ?? p.tokens, p.word ?? p.wholeWord, ticket);
      return;
    }
    if (t === 'clip' || (!t && p.clip !== undefined)) {
      await this._execClip(p.key ?? p.clip ?? p.value, p, ticket);
      return;
    }
    if (t === 'sound' || (!t && p.sound !== undefined)) {
      await this._execSound(p.value ?? p.sound ?? p.ch ?? p.key, p, ticket);
      return;
    }
    if (t === 'number' || (!t && p.number !== undefined && p.number !== null)) {
      await this._execNumber(p.value ?? p.number ?? p.n, ticket);
      return;
    }
    if (t === 'phrase' || (!t && p.phrase !== undefined)) {
      await this._execPhrase(p.key ?? p.phrase ?? p.value, p.text, ticket);
      return;
    }
    if (t === 'speak' || (!t && p.speak !== undefined)) {
      await this._execSpeak(p.text ?? p.speak ?? p.value ?? '', p.rate ?? 0.9, p.pitch ?? 1.1, p.volume ?? 1, ticket);
      return;
    }
    if (t === 'word' || (!t && p.word !== undefined)) {
      await this._execWord(p.value ?? p.word ?? p.text, ticket);
    }
  }

  _resolveSoundKey(ch) {
    const clean = String(ch ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (this.clips.has(clean) || this._clipManifest?.[clean]) return clean;
    if (clean === 'ck' && (this.clips.has('k') || this._clipManifest?.k)) return 'k';
    return clean;
  }

  async _execClip(key, opts, ticket) {
    const clean = String(key ?? '').toLowerCase();
    await this._ensureClip(clean);
    if (ticket?.cancelled) return undefined;
    if (this.clips.has(clean)) {
      return this.playClip(clean, opts, ticket);
    }
    if (SOUND[clean]) return this._execSynth(clean, 1, opts?.level ?? 1, ticket);
    if (clean) return this._execSpeak(clean, 0.9, 1.1, opts?.level ?? 1, ticket);
    return undefined;
  }

  async _execSound(ch, opts = {}, ticket = null) {
    if (!this._voiceActive() || ticket?.cancelled) return undefined;
    await this.loadClips();
    const clean = this._resolveSoundKey(ch);
    if (!clean) return undefined;
    await this._ensureClip(clean);
    if (ticket?.cancelled || !this._voiceActive()) return undefined;
    const level = typeof opts.level === 'number' ? opts.level : 1.0;
    const isStop = STOP_CONSONANTS.has(clean);
    if (this.clips.has(clean)) {
      return this.playClip(clean, {
        level,
        maxDurSec: isStop ? MAX_STOP_DUR_SEC : (opts.maxDurSec ?? 0),
        fadeOutSec: isStop ? 0.022 : (opts.fadeOutSec ?? 0.04),
      }, ticket);
    }
    if (!isStop && this.voice && SPOKEN[clean]) {
      return this._execSpeak(SPOKEN[clean], 0.72, 1.12, level, ticket);
    }
    return SOUND[clean] ? this._execSynth(clean, 1, level, ticket) : undefined;
  }

  async _execSweepBlend(chars, wholeWord, ticket) {
    const list = (Array.isArray(chars) ? chars : [...String(chars ?? '')])
      .map((c) => String(c).toLowerCase().replace(/[^a-z]/g, ''))
      .filter(Boolean);
    if (!list.length) {
      if (wholeWord) return this._execWord(wholeWord, ticket);
      return undefined;
    }
    if (!this._voiceActive() || !this.ctx || ticket?.cancelled) return undefined;

    await this.loadClips();
    const keys = list.map((c) => this._resolveSoundKey(c));
    await Promise.all(keys.map((k) => this._ensureClip(k)));
    if (ticket?.cancelled || !this._voiceActive()) return undefined;

    const n = list.length;
    const overlapMs = Math.min(60, Math.floor(550 / n));
    const stepMs = (1100 - overlapMs) / n;
    const playSec = (stepMs + overlapMs) / 1000;

    for (let i = 0; i < n; i++) {
      if (ticket?.cancelled || !this._voiceActive()) return undefined;
      const key = keys[i];
      const isStop = STOP_CONSONANTS.has(key);
      if (this.clips.has(key)) {
        this.playClip(key, {
          overlap: true,
          maxDurSec: isStop ? Math.min(playSec, MAX_STOP_DUR_SEC) : playSec,
          fadeOutSec: isStop ? 0.02 : (overlapMs / 1000),
        }, ticket);
      } else if (SOUND[key]) {
        const q = SOUND[key];
        const stretch = isStop ? 1 : Math.max(0.65, Math.min(1.45, playSec / Math.max(0.18, q.dur)));
        this._execSynth(key, stretch, 1.0, ticket);
      }
      await this._waitForTicket(ticket, i < n - 1 ? stepMs : stepMs + overlapMs);
    }

    if (ticket?.cancelled || !this._voiceActive()) return undefined;
    if (wholeWord) {
      await this._waitForTicket(ticket, 120);
      if (ticket?.cancelled || !this._voiceActive()) return undefined;
      await this._execWord(wholeWord, ticket);
    }
    return undefined;
  }

  _hasSpeechVoice() {
    if (this.voice) return true;
    if (typeof window === 'undefined' || !window.speechSynthesis) return false;
    if (typeof window.speechSynthesis.getVoices !== 'function') return true;
    return window.speechSynthesis.getVoices().length > 0;
  }

  async _execWord(w, ticket) {
    if (!this._voiceActive() || ticket?.cancelled) return undefined;
    const clean = String(w ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '');
    await this._ensureClip(clean);
    if (ticket?.cancelled || !this._voiceActive()) return undefined;
    if (this.clips.has(clean)) return this.playClip(clean, {}, ticket);
    if (this._hasSpeechVoice()) return this._execSpeak(String(w), 0.82, 1.18, 1, ticket);
    for (const ch of clean.replace(/[^a-z]/g, '').slice(0, 4)) {
      if (!this._voiceActive() || ticket?.cancelled) return undefined;
      if (SOUND[ch]) await this._execSynth(ch, 0.75, 1.0, ticket);
    }
    return undefined;
  }

  async _execNumber(n, ticket) {
    if (!this._voiceActive() || ticket?.cancelled) return undefined;
    const key = `n_${n}`;
    await this._ensureClip(key);
    if (ticket?.cancelled || !this._voiceActive()) return undefined;
    if (this.clips.has(key)) return this.playClip(key, {}, ticket);
    if (this._hasSpeechVoice()) return this._execSpeak(String(n), 0.82, 1.14, 1, ticket);
    return undefined;
  }

  async _execPhrase(key, fallbackText, ticket) {
    if (!this._voiceActive() || ticket?.cancelled) return undefined;
    await this._ensureClip(key);
    if (ticket?.cancelled || !this._voiceActive()) return undefined;
    if (this.clips.has(key)) return this.playClip(key, {}, ticket);
    const text = PHRASES[key] ?? fallbackText ?? String(key ?? '').replace(/_/g, ' ');
    if (text && this._hasSpeechVoice()) return this._execSpeak(text, 0.9, 1.1, 1, ticket);
    return undefined;
  }

  _execSpeak(text, rate, pitch, volume = 1, ticket = null) {
    if (!this._voiceActive() || ticket?.cancelled) return Promise.resolve();
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') {
      return Promise.resolve();
    }
    if (!this._hasSpeechVoice()) return Promise.resolve();
    if (ticket) ticket.usedSpeech = true;
    return new Promise((done) => {
      let settled = false;
      let timer = null;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        ticket?.aborts?.delete(finish);
        done();
      };
      ticket?.aborts?.add(finish);
      try {
        const u = new SpeechSynthesisUtterance(String(text));
        if (this.voice) {
          u.voice = this.voice;
          u.lang = this.voice.lang || 'en-US';
        } else {
          u.lang = 'en-US';
        }
        u.rate = rate;
        u.pitch = pitch;
        u.volume = volume;
        timer = setTimeout(finish, 2600); // some engines never report `end`
        u.onend = u.onerror = finish;
        this.utterance = u; // keeps Chrome from collecting it mid-word
        window.speechSynthesis.speak(u);
      } catch {
        finish();
      }
    });
  }

  _stopClip() {
    for (const s of this._activeSources) {
      try { s.stop(); } catch { /* already stopped */ }
    }
    this._activeSources.clear();
    this._activeSource = null;
  }

  playClip(key, { overlap = false, maxDurSec = 0, fadeOutSec = 0.04, level = 1.0 } = {}, ticket = null) {
    const buffer = this.clips.get(key);
    if (!buffer || !this.ctx || ticket?.cancelled) return Promise.resolve();
    if (!overlap && !ticket) this._stopClip();
    const { ctx } = this;
    const cappedMax = STOP_CONSONANTS.has(key)
      ? (maxDurSec > 0 ? Math.min(maxDurSec, MAX_STOP_DUR_SEC) : MAX_STOP_DUR_SEC)
      : maxDurSec;
    const dur = cappedMax > 0 ? Math.min(buffer.duration, cappedMax) : buffer.duration;
    const dest = ticket?.gainNode ?? this.voiceGain ?? this.master;
    return new Promise((done) => {
      let settled = false;
      let timer = null;
      const s = new AudioBufferSourceNode(ctx, { buffer });
      const gain = new GainNode(ctx, { gain: level });
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._activeSources.delete(s);
        ticket?.sources?.delete(s);
        ticket?.aborts?.delete(finish);
        if (this._activeSource === s) this._activeSource = null;
        done();
      };
      this._activeSources.add(s);
      this._activeSource = s;
      ticket?.sources?.add(s);
      ticket?.aborts?.add(finish);
      const t = ctx.currentTime;
      if (cappedMax > 0 && buffer.duration > cappedMax) {
        const fade = Math.min(fadeOutSec, dur * 0.45);
        gain.gain.setValueAtTime(level, t);
        gain.gain.setValueAtTime(level, t + Math.max(0.01, dur - fade));
        gain.gain.linearRampToValueAtTime(0, t + dur);
      }
      s.connect(gain).connect(dest);
      s.onended = finish;
      timer = setTimeout(finish, Math.ceil((dur + 0.15) * 1000));
      s.start(t);
      if (cappedMax > 0 && buffer.duration > cappedMax) {
        s.stop(t + dur + 0.02);
      }
    });
  }

  /** Formant / fricative / clipped stop voice. Resolves when the sound finishes. */
  synth(ch, stretch = 1, gainScale = 1.0) {
    return this._execSynth(ch, stretch, gainScale, null);
  }

  _execSynth(ch, stretch = 1, gainScale = 1.0, ticket = null) {
    const q = SOUND[ch];
    if (!q || !this.ctx || ticket?.cancelled) return Promise.resolve();
    const { ctx } = this;
    const dest = ticket?.gainNode ?? this.voiceGain ?? this.master;
    const t = ctx.currentTime + 0.008;
    const isStop = STOP_CONSONANTS.has(ch);
    const rawDur = q.dur * stretch;
    const burstOffset = q.burst ? 0.028 : 0;
    const dur = isStop ? Math.min(rawDur, MAX_STOP_DUR_SEC - burstOffset) : rawDur;
    let at = t;
    if (q.burst) {
      this._noiseBurst(q.burst[0], 0.9, q.burst[1] * gainScale, at, 0.038, 0.002, dest, ticket);
      at += burstOffset;
    }
    if (q.n) {
      this._noiseBurst(q.n[0], q.n[1], q.n[2] * gainScale, at, dur, Math.min(0.05, dur * 0.25), dest, ticket);
    }
    if (q.v) {
      const env = new GainNode(ctx, { gain: 0 });
      const peak = 0.55 * (q.level ?? 1) * gainScale;
      const atk = Math.min(0.03, dur * 0.25);
      const hold = Math.max(atk + 0.005, dur * 0.58);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(peak, at + atk);
      env.gain.setValueAtTime(peak, at + hold);
      env.gain.linearRampToValueAtTime(0, at + dur);
      env.connect(dest);
      const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 235 });
      osc.frequency.linearRampToValueAtTime(205, at + dur);
      const vib = new OscillatorNode(ctx, { frequency: 5.2 });
      vib.connect(new GainNode(ctx, { gain: 2.6 })).connect(osc.frequency);
      const levels = [1, 0.5, 0.22];
      q.v.forEach((f, i) => {
        const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f, Q: 7 + i * 3 });
        osc.connect(band).connect(new GainNode(ctx, { gain: levels[i] })).connect(env);
      });
      for (const o of [osc, vib]) {
        ticket?.sources?.add(o);
        o.start(at);
        o.stop(at + dur + 0.03);
      }
    }
    const waitMs = Math.max(20, (at - ctx.currentTime + dur) * 1000 + (isStop ? 10 : 30));
    return this._waitForTicket(ticket, waitMs);
  }

  _noiseBurst(freq, Q, level, at, dur, attack, dest, ticket = null) {
    if (!this.ctx || !this.noise || !dest) return;
    const { ctx } = this;
    const src = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: freq, Q });
    const g = new GainNode(ctx, { gain: 0 });
    const atk = Math.min(attack, Math.max(0.002, dur * 0.3));
    const relStart = Math.max(atk + 0.002, dur - Math.min(0.06, dur * 0.35));
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + atk);
    g.gain.setTargetAtTime(0, at + relStart, 0.02);
    src.connect(band).connect(g).connect(dest);
    ticket?.sources?.add(src);
    src.start(at, Math.random());
    src.stop(at + dur + 0.12);
  }

  hiss(freq, Q, level, at, dur, attack, dest = this.sfxGain ?? this.master) {
    if (!this.ctx || !dest) return;
    if (dest === (this.sfxGain ?? this.master) && !this._sfxActive()) return;
    this._noiseBurst(freq, Q, level, at, dur, attack, dest, null);
  }

  _sweptNoise(fStart, fEnd, Q, level, dur, { at = 0, attack = 0.015, filterType = 'bandpass', dest = null } = {}) {
    if (!this.ctx || !this.noise || !this._sfxActive()) return;
    const { ctx } = this;
    const targetDest = dest ?? this.sfxGain ?? this.master;
    if (!targetDest) return;
    const t = ctx.currentTime + at;
    const src = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const flt = new BiquadFilterNode(ctx, { type: filterType, frequency: fStart, Q });
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
    const g = new GainNode(ctx, { gain: 0 });
    const atk = Math.min(attack, dur * 0.3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(flt).connect(g).connect(targetDest);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ---- instruments & Game Feel Spec §2.2 tactile foley --------------------

  _isAmbientDest(dest) {
    if (!dest) return false;
    if (dest === this.ambientBus || dest === this.ambientGain) return true;
    for (const ch of this._biomeChannels.values()) {
      if (dest === ch.toneBus || dest === ch.gain) return true;
    }
    return false;
  }

  tone(freq, {
    at = 0, dur = 0.7, level = 0.2, type = 'sine', slide = 1, wet = 1,
    attack = 0.006, lpf = 0, dest = null,
  } = {}) {
    if (!this.ctx) return;
    const ambient = this._isAmbientDest(dest);
    if (ambient ? !this._musicActive() : !this._sfxActive()) return;
    const targetDest = dest ?? this.sfxGain ?? this.master;
    if (!targetDest) return;

    const { ctx } = this;
    const t = ctx.currentTime + at;
    const o = new OscillatorNode(ctx, { type, frequency: freq });
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur * 0.65);

    const g = new GainNode(ctx, { gain: 0 });
    const atk = Math.min(attack, dur * 0.4);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);

    if (lpf > 0) {
      const flt = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: lpf });
      o.connect(flt).connect(g);
    } else {
      o.connect(g);
    }
    g.connect(targetDest);

    if (wet > 0 && this.room && !ambient) {
      if (wet >= 0.99) g.connect(this.room);
      else g.connect(new GainNode(ctx, { gain: wet })).connect(this.room);
    }
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** -18 dB subtle wood pip on hover, strictly debounced >= 120 ms per-target and >= 60 ms global. */
  hoverTick(slotIdx = 0, targetKey = null) {
    if (!this.ctx || !this._sfxActive()) return false;
    const now = nowMs();
    const idx = ((slotIdx | 0) % 5 + 5) % 5;
    const key = targetKey !== null && targetKey !== undefined ? String(targetKey) : `slot:${idx}`;
    if (now - this._lastHoverGlobalAt < 60) return false;
    const prevTargetAt = this._lastHoverTargetAt.get(key) ?? -Infinity;
    if (now - prevTargetAt < 120) return false;
    this._lastHoverGlobalAt = now;
    if (this._lastHoverTargetAt.size > 64) {
      for (const [k, ts] of this._lastHoverTargetAt) {
        if (now - ts > 1000) this._lastHoverTargetAt.delete(k);
      }
    }
    this._lastHoverTargetAt.set(key, now);
    const f = note(10 + idx);
    this.tone(f, { dur: 0.045, level: 0.065, attack: 0.003, type: 'sine', wet: 0.3 });
    this.tone(f * 2.76, { dur: 0.022, level: 0.018, attack: 0.002, type: 'triangle', wet: 0.25 });
    return true;
  }

  /** Tactile pointer-release pop (`340 -> 520 Hz` sine + `1800 Hz` click). */
  tapPop(biome = 5) {
    if (!this.ctx || !this._sfxActive()) return;
    const b = biome | 0;
    const startHz = b === 0 ? 360 : b === 3 ? 380 : 340;
    const slide = b === 3 ? 580 / 380 : 520 / 340;
    this.tone(startHz, { dur: 0.055, level: 0.14, attack: 0.003, type: 'sine', slide, wet: b === 0 ? 0.55 : 0.25 });
    this.hiss(1800, 3, 0.08, this.ctx.currentTime, 0.018, 0.002);
  }

  /** Gentle wrong-tap hollow wood double-tap (`260 Hz -> 90 ms -> 215 Hz`, damped lowpassed triangle). */
  softBonk() {
    if (!this.ctx || !this._sfxActive()) return;
    this.tone(260, { at: 0, dur: 0.08, level: 0.16, attack: 0.004, type: 'triangle', lpf: 680, wet: 0.2 });
    this.tone(215, { at: 0.09, dur: 0.11, level: 0.14, attack: 0.004, type: 'triangle', lpf: 600, wet: 0.2 });
    this.tone(140, { at: 0, dur: 0.04, level: 0.06, attack: 0.003, type: 'sine', slide: 95 / 140, lpf: 450, wet: 0 });
  }

  bubblePop(idx = 0) {
    if (!this.ctx || !this._sfxActive()) return;
    const offset = ((idx | 0) % 5 + 5) % 5;
    const startHz = 360 + offset * 24;
    const endHz = 980 + offset * 40;
    this.tone(startHz, { dur: 0.065, level: 0.15, attack: 0.003, type: 'sine', slide: endHz / startHz, wet: 0.6 });
  }

  steamChug() {
    if (!this.ctx || !this._sfxActive()) return;
    this.hiss(850, 1.1, 0.12, this.ctx.currentTime, 0.14, 0.02);
  }

  rocketWhoosh() {
    if (!this.ctx || !this._sfxActive()) return;
    this._sweptNoise(320, 1600, 1.4, 0.18, 0.55, { attack: 0.04 });
    this.tone(110, { dur: 0.45, level: 0.14, attack: 0.03, type: 'sine', slide: 2.0, wet: 0.35 });
  }

  snipChime() {
    if (!this.ctx || !this._sfxActive()) return;
    this.hiss(3800, 4, 0.14, this.ctx.currentTime, 0.025, 0.002);
    this.kalimba(6, 0, 0.14);
    this.kalimba(9, 0.04, 0.14);
  }

  seesawCreak() {
    if (!this.ctx || !this._sfxActive()) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 160 });
    osc.frequency.linearRampToValueAtTime(195, t + 0.10);
    osc.frequency.linearRampToValueAtTime(150, t + 0.22);
    const flt = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 500 });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22);
    osc.connect(flt).connect(g).connect(this.sfxGain ?? this.master);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  balanceChime() {
    if (!this.ctx || !this._sfxActive()) return;
    for (const f of [523.25, 659.25, 783.99]) {
      this.tone(f, { dur: 1.1, level: 0.065, attack: 0.008, type: 'triangle', wet: 0.8 });
      this.tone(f * 2, { dur: 0.45, level: 0.022, attack: 0.006, type: 'sine', wet: 0.6 });
    }
  }

  pageTurn() {
    if (!this.ctx || !this._sfxActive()) return;
    this._sweptNoise(2400, 1200, 1.2, 0.10, 0.18, { attack: 0.012 });
    this.harp(5, 3, 0.04);
  }

  starCollect() {
    if (!this.ctx || !this._sfxActive()) return;
    this.tone(1318.51, { at: 0, dur: 0.28, level: 0.14, attack: 0.004, type: 'sine', wet: 0.7 });
    this.tone(2637.02, { at: 0, dur: 0.12, level: 0.03, attack: 0.003, type: 'sine', wet: 0.5 });
    this.tone(1567.98, { at: 0.065, dur: 0.45, level: 0.16, attack: 0.004, type: 'sine', wet: 0.85 });
    this.tone(3135.96, { at: 0.065, dur: 0.18, level: 0.035, attack: 0.003, type: 'sine', wet: 0.6 });
  }

  eggWobble() {
    if (!this.ctx || !this._sfxActive()) return;
    const taps = [
      { at: 0, freq: 290 },
      { at: 0.34, freq: 305 },
      { at: 0.60, freq: 325 },
    ];
    for (const tap of taps) {
      this.tone(tap.freq, { at: tap.at, dur: 0.05, level: 0.14, attack: 0.003, type: 'triangle', lpf: 850, wet: 0.3 });
    }
  }

  eggCrack() {
    if (!this.ctx || !this._sfxActive()) return;
    this.hiss(3200, 2.2, 0.18, this.ctx.currentTime, 0.03, 0.002);
    this.harp(4, 8, 0.035);
  }

  marimba(i, at = 0, level = 0.22, dest = null, wet = 1) {
    const f = note(i);
    this.tone(f, { at, dur: 0.72, level, wet, dest });
    this.tone(f * 3.93, { at, dur: 0.15, level: level * 0.30, wet, dest });
    this.tone(f * 9.2, { at, dur: 0.045, level: level * 0.10, wet, dest });
  }

  kalimba(step = 0, at = 0, level = 0.14, dest = null, wet = 1) {
    const f = note(7 + (step | 0));
    this.tone(f, { at, dur: 0.55, level, type: 'triangle', wet, dest });
    this.tone(f * 2.76, { at, dur: 0.04, level: level * 0.5, type: 'sine', wet, dest });
  }

  harp(from, n, step = 0.055) {
    for (let i = 0; i < n; i++) {
      this.tone(note(from + i), { at: i * step, dur: 1.3, level: 0.075, type: 'triangle' });
    }
  }

  step(i = 0) {
    if (!this.ctx || !this._sfxActive()) return;
    const idx = ((i | 0) % 5 + 5) % 5;
    this.tone(520 + idx * 40, { dur: 0.07, level: 0.04, slide: 1.3 });
  }

  splash(power = 0.5) {
    if (!this.ctx || !this._sfxActive()) return;
    const t = this.ctx.currentTime;
    this.hiss(1100, 0.6, 0.16 * power, t, 0.26, 0.012);
    this.hiss(2900, 0.5, 0.10 * power, t + 0.05, 0.32, 0.03);
    this.tone(420, { dur: 0.15, level: 0.09 * power, slide: 880 / 420 });
  }

  clack() {
    if (!this.ctx || !this._sfxActive()) return;
    this.hiss(1500, 2.5, 0.34, this.ctx.currentTime, 0.038, 0.001);
    this.tone(330, { dur: 0.09, level: 0.24 });
    this.tone(742, { dur: 0.055, level: 0.11 });
  }

  /** Gentle wooden tap for Pass 1 non-target story word onset whisper. */
  woodTap() {
    if (!this.ctx || !this._sfxActive()) return;
    this.tone(240, { dur: 0.065, level: 0.11, type: 'triangle' });
  }

  /** Warm jam-stamp chime for Heart-Word Bakery. */
  stamp() {
    if (!this.ctx || !this._sfxActive()) return;
    this.tone(220, { dur: 0.05, level: 0.12, type: 'sine', slide: 150 / 220, wet: 0.2 });
    this.marimba(4, 0, 0.18);
    this.marimba(7, 0.07, 0.20);
  }

  /** Rubbery spring pitch bend for Rocket rod overhang bounce. */
  boing() {
    if (!this.ctx || !this._sfxActive()) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: 185 });
    const lfo = new OscillatorNode(ctx, { type: 'sine', frequency: 18 });
    const lfoGain = new GainNode(ctx, { gain: 58 });
    lfoGain.gain.exponentialRampToValueAtTime(6, t + 0.42);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.10);
    osc.frequency.exponentialRampToValueAtTime(245, t + 0.42);
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.22, t + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, t + 0.44);
    lfo.connect(lfoGain).connect(osc.frequency);
    osc.connect(env).connect(this.sfxGain ?? this.master);
    if (this.room) env.connect(this.room);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.46);
    lfo.stop(t + 0.46);
  }

  /** Cheerful two-tone toy train whistle for Wave Buoy. */
  whistle() {
    if (!this.ctx || !this._sfxActive()) return;
    const t = this.ctx.currentTime;
    const puffs = [
      { at: 0, dur: 0.17 },
      { at: 0.22, dur: 0.30 },
    ];
    for (const p of puffs) {
      this.tone(587.33, { at: p.at, dur: p.dur, level: 0.14, type: 'triangle' });
      this.tone(739.99, { at: p.at, dur: p.dur, level: 0.11, type: 'sine' });
      this.tone(880.0, { at: p.at, dur: p.dur, level: 0.07, type: 'sine' });
      this.hiss(2200, 1.8, 0.05, t + p.at, p.dur * 0.75, 0.012);
    }
  }

  miniFanfare() {
    if (!this.ctx || !this._sfxActive()) return;
    [0, 2, 4, 5, 7].forEach((n, i) => this.marimba(n, i * 0.075, 0.20));
    [0, 2, 4].forEach((n) => this.tone(note(n), { at: 0.30, dur: 0.9, level: 0.065, type: 'triangle' }));
  }

  chapterFanfare() {
    if (!this.ctx || !this._sfxActive()) return;
    [0, 2, 4, 5, 7, 9].forEach((n, i) => this.marimba(n, i * 0.08, 0.22));
    this.harp(5, 11, 0.05);
    [5, 7, 9].forEach((n) => this.tone(note(n), { at: 0.50, dur: 1.8, level: 0.07, type: 'triangle' }));
  }

  fanfare() {
    this.chapterFanfare();
  }

  // ---- 6-biome equal-power crossfading ambient soundscapes ----------------

  sea() {
    this.setBiome(5);
  }

  setBiome(id) {
    const nextId = Math.max(0, Math.min(5, id | 0));
    if (!this.ctx) {
      this.currentBiome = nextId;
      return;
    }
    this._startBiomeSoundscape(nextId);
  }

  _channelLevelAt(ch, t) {
    if (!ch) return 0;
    if (!ch.fading) return ch.target;
    const p = Math.max(0, Math.min(1, (t - ch.fadeStart) / ch.fadeDur));
    if (p >= 1) {
      ch.fading = false;
      return ch.target;
    }
    if (ch.fadeType === 'in') {
      const a0 = Math.asin(Math.max(0, Math.min(1, ch.fadeFrom)));
      return Math.sin(a0 + (Math.PI / 2 - a0) * p);
    }
    return ch.fadeFrom * Math.cos((Math.PI / 2) * p);
  }

  _fadeChannel(ch, toTarget, t, durSec = BIOME_CROSSFADE_SEC) {
    const cur = this._channelLevelAt(ch, t);
    ch.fadeFrom = cur;
    ch.target = toTarget;
    ch.fadeStart = t;
    ch.fadeDur = durSec;
    ch.fading = Math.abs(toTarget - cur) > 0.001;
    const g = ch.gain?.gain;
    if (!g) return;
    if (!ch.fading) {
      g.cancelScheduledValues?.(t);
      g.setValueAtTime?.(toTarget, t);
      return;
    }

    const steps = 32;
    const curve = new Float32Array(steps + 1);
    if (toTarget > cur) {
      ch.fadeType = 'in';
      const a0 = Math.asin(Math.max(0, Math.min(1, cur)));
      for (let i = 0; i <= steps; i++) {
        curve[i] = Math.sin(a0 + (Math.PI / 2 - a0) * (i / steps));
      }
    } else {
      ch.fadeType = 'out';
      for (let i = 0; i <= steps; i++) {
        curve[i] = cur * Math.cos((Math.PI / 2) * (i / steps));
      }
    }

    try {
      g.cancelScheduledValues?.(t);
      if (typeof g.setValueCurveAtTime === 'function') {
        g.setValueCurveAtTime(curve, t, durSec);
      } else {
        g.setValueAtTime?.(cur, t);
        g.linearRampToValueAtTime?.(toTarget, t + durSec);
      }
    } catch {
      try {
        g.cancelScheduledValues?.(t);
        g.setValueAtTime?.(cur, t);
        g.linearRampToValueAtTime?.(toTarget, t + durSec);
      } catch { /* Ignore mocked audio param differences. */ }
    }
  }

  _startBiomeSoundscape(nextId) {
    if (!this.ctx || !this.ambientGain) return;
    const alreadyStarted = this._biomeChannels.has(nextId);
    if (this._seaStarted && nextId === this.currentBiome && alreadyStarted) return;

    const firstStart = !this._seaStarted;
    this._seaStarted = true;
    this.currentBiome = nextId;
    const t = this.ctx.currentTime;

    if (!alreadyStarted) {
      this._biomeChannels.set(nextId, this._buildBiomeChannel(nextId, firstStart ? 1 : 0));
    }

    if (firstStart) {
      const ch = this._biomeChannels.get(nextId);
      ch.target = 1;
      ch.fading = false;
      ch.gain?.gain?.setValueAtTime?.(1, t);
      return;
    }

    for (const [id, ch] of this._biomeChannels) {
      this._fadeChannel(ch, id === nextId ? 1 : 0, t, BIOME_CROSSFADE_SEC);
    }
  }

  _isBiomeAudible(id) {
    if (!this.ctx || !this._musicActive() || isPageHidden()) return false;
    const ch = this._biomeChannels.get(id);
    if (!ch) return false;
    if (id === this.currentBiome) return true;
    return this._channelLevelAt(ch, this.ctx.currentTime) > 0.02;
  }

  _buildBiomeChannel(id, initialGain = 0) {
    const { ctx } = this;
    const chGain = new GainNode(ctx, { gain: initialGain });
    chGain.connect(this.ambientGain);
    const toneBus = new GainNode(ctx, { gain: 1 / AMBIENT_REST });
    toneBus.connect(chGain);
    const ch = {
      id,
      gain: chGain,
      toneBus,
      target: initialGain,
      fadeFrom: initialGain,
      fadeStart: ctx.currentTime,
      fadeDur: BIOME_CROSSFADE_SEC,
      fading: false,
      fadeType: 'in',
    };

    const addNoise = (type, frequency, Q, baseGain, lfoHz = 0, lfoDepth = 0, lfoToFreq = 0) => {
      const src = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
      const flt = new BiquadFilterNode(ctx, { type, frequency, Q });
      const vca = new GainNode(ctx, { gain: baseGain });
      if (lfoHz > 0) {
        const lfo = new OscillatorNode(ctx, { frequency: lfoHz });
        if (lfoDepth > 0) lfo.connect(new GainNode(ctx, { gain: lfoDepth })).connect(vca.gain);
        if (lfoToFreq > 0) lfo.connect(new GainNode(ctx, { gain: lfoToFreq })).connect(flt.frequency);
        lfo.start();
      }
      src.connect(flt).connect(vca).connect(chGain);
      src.start(0, Math.random());
      return { src, flt, vca };
    };

    if (id === 0) {
      // Coral Reef: warm lowpassed underwater swell (280 Hz, 0.09 Hz LFO) + sparse gentle bubble blips.
      addNoise('lowpass', 280, 0.9, 0.85, 0.09, 0.35);
      const scheduleBubble = () => {
        const delay = 2400 + Math.random() * 1800;
        const tid = setTimeout(() => {
          if (this._isBiomeAudible(0)) {
            const f0 = 420 + Math.random() * 200;
            const f1 = Math.min(780, f0 * (1.28 + Math.random() * 0.18));
            this.tone(f0, { dur: 0.09, level: 0.022, attack: 0.005, slide: f1 / f0, wet: 0, dest: toneBus });
          }
          scheduleBubble();
        }, delay);
        this._biomeIntervals.push(tid);
      };
      scheduleBubble();
    } else if (id === 1) {
      // Toy City: sunny morning breeze (480 Hz) + faint distant rhythmic soft brush train chug (2.2 Hz) swelling in/out.
      addNoise('bandpass', 480, 0.7, 0.32);
      const chugSrc = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
      const chugFlt = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 650, Q: 1.2 });
      const pulseVca = new GainNode(ctx, { gain: 0.22 });
      const pulseLfo = new OscillatorNode(ctx, { frequency: 2.2 });
      pulseLfo.connect(new GainNode(ctx, { gain: 0.18 })).connect(pulseVca.gain);
      const swellVca = new GainNode(ctx, { gain: 0.14 });
      const swellLfo = new OscillatorNode(ctx, { frequency: 0.0625 });
      swellLfo.connect(new GainNode(ctx, { gain: 0.12 })).connect(swellVca.gain);
      chugSrc.connect(chugFlt).connect(pulseVca).connect(swellVca).connect(chGain);
      chugSrc.start(0, Math.random());
      pulseLfo.start();
      swellLfo.start();
    } else if (id === 2) {
      // Storybook Village: sunlit meadow breeze (620 Hz) + cozy C3 warmth pad + occasional C6->E6 flute chirp.
      addNoise('lowpass', 620, 0.7, 0.28, 0.1, 0.08);
      const pad = new OscillatorNode(ctx, { type: 'sine', frequency: 130.81 });
      pad.connect(new GainNode(ctx, { gain: 0.43 })).connect(chGain); // 0.43 * 0.035 ~= 0.015
      pad.start();
      const scheduleChirp = () => {
        const delay = 5000 + Math.random() * 3000;
        const tid = setTimeout(() => {
          if (this._isBiomeAudible(2)) {
            this.tone(1046.5, { at: 0, dur: 0.11, level: 0.020, attack: 0.012, type: 'sine', wet: 0, dest: toneBus });
            this.tone(1318.51, { at: 0.14, dur: 0.14, level: 0.022, attack: 0.012, type: 'sine', wet: 0, dest: toneBus });
          }
          scheduleChirp();
        }, delay);
        this._biomeIntervals.push(tid);
      };
      scheduleChirp();
    } else if (id === 3) {
      // Moonbase: ethereal C4 + G4 + D5 slow detuned pad with 0.08 Hz filter breath + crystal C7/G6 star twinkles.
      const padFlt = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 950, Q: 0.9 });
      const breathLfo = new OscillatorNode(ctx, { frequency: 0.08 });
      breathLfo.connect(new GainNode(ctx, { gain: 420 })).connect(padFlt.frequency);
      breathLfo.start();
      const padGain = new GainNode(ctx, { gain: 0.11 });
      padFlt.connect(padGain).connect(chGain);
      for (const [freq, detune] of [[261.63, -4], [392.0, 3], [587.33, 6]]) {
        const osc = new OscillatorNode(ctx, { type: 'sine', frequency: freq, detune });
        osc.connect(padFlt);
        osc.start();
      }
      const scheduleTwinkle = () => {
        const delay = 3500 + Math.random() * 2500;
        const tid = setTimeout(() => {
          if (this._isBiomeAudible(3)) {
            const f = Math.random() < 0.5 ? 2093.0 : 1567.98;
            this.tone(f, { dur: 0.55, level: 0.014, attack: 0.008, type: 'sine', wet: 0, dest: toneBus });
          }
          scheduleTwinkle();
        }, delay);
        this._biomeIntervals.push(tid);
      };
      scheduleTwinkle();
    } else if (id === 4) {
      // Dino Valley: warm canyon breeze (420 Hz LFO) + soft river murmur (900 Hz Q=0.8) + faint marimba bass pulse.
      addNoise('lowpass', 420, 0.8, 0.32, 0.09, 0.08, 140);
      addNoise('bandpass', 900, 0.8, 0.24, 0.23, 0.09);
      let pulseStep = 0;
      const bassNotes = [0, 2, 4, 7];
      const iid = setInterval(() => {
        if (!this._isBiomeAudible(4)) return;
        const n = bassNotes[pulseStep++ % bassNotes.length];
        this.marimba(n - 5, 0, 0.020, toneBus, 0);
      }, 2300);
      this._biomeIntervals.push(iid);
    } else {
      // Sanctuary Cove (5): gentle surf (520 Hz, 0.11 Hz LFO) + drifting pentatonic marimba lullaby.
      addNoise('lowpass', 520, 0.7, 1.0, 0.11, 0.45);
      let step = 0;
      const tune = [0, 2, 4, 7, 5, 4, 2, 4, 0, 2, 5, 9, 7, 5, 4, 2];
      const iid = setInterval(() => {
        if (!this._isBiomeAudible(5)) return;
        const n = tune[step++ % tune.length];
        this.marimba(n, 0, 0.032, toneBus, 0);
        if (step % 4 === 1) {
          this.tone(note(n - 5), { dur: 3.4, level: 0.028, type: 'triangle', wet: 0, dest: toneBus });
        }
      }, 1150);
      this._biomeIntervals.push(iid);
    }

    return ch;
  }
}
