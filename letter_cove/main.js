/**
 * Letter Cove: input in, Blood WASM steps, Style 5 2.5D stage draws.
 * Zero Three.js / WebGL overhead; 100% lazy on-demand asset loading.
 */
import {
  loadCove, FRAME, WORLD, MODE, PHASE, DIFF, MISS_POS, REQ, EV, PTR, BIOME,
} from './bridge.js';
import { LETTERS } from './blocks.js';
import { Pictures, WORD_BANK } from './anchors.js';
import * as AudioMod from './audio.js';
import {
  createHud, HEART_WORDS, STORY_CORPUS, STORY_COVE_PROBLEMS, VALLEY_ICON_NAMES,
  tokenizeWord, wordOnsetGrapheme,
} from './hud.js';
import { createReefStage25D } from './stage25d.js';

const { CoveAudio, ANCHORS, PHRASES } = AudioMod;
const VP = AudioMod.VOICE_PRIORITY ?? {
  P0_SYSTEM_STOP: 0,
  P1_CHILD_DIRECT: 1,
  P2_CORRECTIVE_LOCKED: 2,
  P3_CELEBRATION_CHAIN: 3,
  P4_PROMPT_INTRO: 4,
  P5_IDLE_REPEAT: 5,
};

const WORLD_AGE_PRESET = WORLD.agePreset ?? 219;
const WORLD_TROPHY_MASK = WORLD.trophyMask ?? 220;
const WORLD_ACC_MASK = WORLD.accMask ?? 221;
const REQ_PRESET = REQ.preset ?? 36;
const REQ_RESET = REQ.reset ?? 37;

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'letter-cove-v2';
const LEGACY_SAVE_KEY = 'letter-cove-v1';
const DIGRAPH_LABELS = { 200: 'sh', 201: 'ch', 202: 'th', 203: 'ck', 204: 'ng', 210: 'ai' };

function tokenLabelFromId(id) {
  if (id === 220) return 'heart';
  if (DIGRAPH_LABELS[id]) return DIGRAPH_LABELS[id];
  if (id >= 0 && id < LETTERS.length) return LETTERS[id];
  if (id >= 100 && id <= 150) return id - 100;
  if (id >= 301 && id <= 310) return id - 300;
  return null;
}

const BIOME_NAMES = [
  'Coral Reef',
  'Toy City',
  'Storybook Village',
  'Outer Space',
  'Dino Valley',
  'Critter Sanctuary',
];

const MODE_TO_REQ = {
  [MODE.safari]: REQ.safari,
  [MODE.words]: REQ.words,
  [MODE.home]: REQ.home,
  [MODE.missing]: REQ.missing,
  [MODE.hunt]: REQ.hunt,
  [MODE.numbers]: REQ.numbers,
  [MODE.worlds]: REQ.worlds,
  [MODE.decode]: REQ.decode,
  [MODE.heart]: REQ.heart,
  [MODE.story]: REQ.story,
  [MODE.stargrid]: REQ.stargrid,
  [MODE.rocket]: REQ.rocket,
  [MODE.dino]: REQ.dino,
  [MODE.pattern]: REQ.pattern,
  [MODE.storyCove]: REQ.storyCove,
  safari: REQ.safari,
  words: REQ.words,
  home: REQ.home,
  missing: REQ.missing,
  hunt: REQ.hunt,
  numbers: REQ.numbers,
  worlds: REQ.worlds,
  decode: REQ.decode,
  heart: REQ.heart,
  story: REQ.story,
  stargrid: REQ.stargrid,
  rocket: REQ.rocket,
  dino: REQ.dino,
  pattern: REQ.pattern,
  storyCove: REQ.storyCove,
};

const DIFF_MAP = {
  [DIFF.easy]: DIFF.easy,
  [DIFF.medium]: DIFF.medium,
  [DIFF.hard]: DIFF.hard,
  easy: DIFF.easy,
  medium: DIFF.medium,
  hard: DIFF.hard,
};

const MISS_MAP = {
  [MISS_POS.start]: MISS_POS.start,
  [MISS_POS.middle]: MISS_POS.middle,
  [MISS_POS.end]: MISS_POS.end,
  [MISS_POS.mix]: MISS_POS.mix,
  start: MISS_POS.start,
  middle: MISS_POS.middle,
  mid: MISS_POS.middle,
  end: MISS_POS.end,
  mix: MISS_POS.mix,
};

const breath = () => new Promise((done) => setTimeout(done, 0));

function formatCaption(parts) {
  return parts
    .map((p) => {
      if (p.phrase) return PHRASES[p.phrase] ?? p.phrase.replace(/_/g, ' ');
      if (p.word) return p.word;
      if (p.sound) return `/${p.sound}/`;
      if (p.number !== undefined && p.number !== null) return String(p.number);
      return '';
    })
    .filter(Boolean)
    .join(' ')
    .trim();
}

async function boot() {
  const cove = await loadCove();
  const { layout } = cove;
  cove.init((Date.now() & 0x7fffffff) | 1);
  await breath();

  let stage25d = null;
  let aspect = (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720);
  function resize() {
    aspect = (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720);
    stage25d?.resize();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- saved progress & request queue -------------------------------------
  const requests = [];
  const ask = (code, arg = 0) => { requests.push({ code, arg }); };
  let pendingExtendedRestore = null;

  try {
    const rawV2 = localStorage.getItem(SAVE_KEY);
    const rawV1 = rawV2 ? null : localStorage.getItem(LEGACY_SAVE_KEY);
    const saved = JSON.parse(rawV2 ?? rawV1 ?? 'null');
    if (saved) {
      ask(REQ.restore, ((saved.hatched ?? 0) & 0x3ffff) | (((saved.cursor ?? 0) & 0xfff) << 18));
      pendingExtendedRestore = saved;
      if (rawV1) {
        // Migrate legacy save cleanly to letter-cove-v2
        localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, ...saved }));
      }
    }
  } catch { /* A fresh start is fine. */ }

  function applyExtendedRestore(saved) {
    if (!saved) return;
    const { U } = cove;
    const writeIf = (idx, val) => {
      if (idx !== undefined && idx < U.length && typeof val === 'number') U[idx] = val >>> 0;
    };
    const writeArr = (base, arr, len) => {
      if (base === undefined || !Array.isArray(arr)) return;
      for (let i = 0; i < len && base + i < U.length && i < arr.length; i++) {
        U[base + i] = arr[i] >>> 0;
      }
    };
    writeIf(WORLD.chapterTotal, saved.chapterTotal);
    writeIf(WORLD.stage, saved.stage);
    writeIf(WORLD.mathSkill, saved.mathSkill);
    writeIf(WORLD.heartUnlockedMask, saved.heartUnlockedMask);
    writeIf(WORLD.unlockedPages, saved.unlockedPages);
    writeIf(WORLD_AGE_PRESET, saved.agePreset);
    writeIf(WORLD_TROPHY_MASK, saved.trophyMask);
    writeIf(WORLD_ACC_MASK, saved.accMask);
    writeArr(WORLD.biomeUpgrade, saved.biomeUpgrade, 6);
    writeArr(WORLD.stageAudio, saved.stageAudio, 8);
    writeArr(WORLD.stageEncode, saved.stageEncode, 8);
    writeArr(WORLD.stageDecode, saved.stageDecode, 8);
    writeArr(WORLD.mathMastery, saved.mathMastery, 10);
  }

  const hatchedMask = () => {
    let m = 0;
    for (let i = 0; i < 18; i++) if (cove.U[WORLD.unlocked + i]) m |= 1 << i;
    return m;
  };

  function save() {
    const { U } = cove;
    const readArr = (base, len) => (base !== undefined && base + len <= U.length
      ? Array.from(U.subarray(base, base + len))
      : []);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 2,
        hatched: hatchedMask(),
        cursor: Math.max(U[WORLD.cursor] - 1, 0),
        chapterTotal: WORLD.chapterTotal !== undefined ? U[WORLD.chapterTotal] : 0,
        stage: WORLD.stage !== undefined ? U[WORLD.stage] : 0,
        mathSkill: WORLD.mathSkill !== undefined ? U[WORLD.mathSkill] : 0,
        heartUnlockedMask: WORLD.heartUnlockedMask !== undefined ? U[WORLD.heartUnlockedMask] : 0,
        unlockedPages: WORLD.unlockedPages !== undefined ? U[WORLD.unlockedPages] : 0,
        agePreset: WORLD_AGE_PRESET < U.length ? U[WORLD_AGE_PRESET] : 1,
        trophyMask: WORLD_TROPHY_MASK < U.length ? U[WORLD_TROPHY_MASK] : 0,
        accMask: WORLD_ACC_MASK < U.length ? U[WORLD_ACC_MASK] : 0,
        biomeUpgrade: readArr(WORLD.biomeUpgrade, 6),
        stageAudio: readArr(WORLD.stageAudio, 8),
        stageEncode: readArr(WORLD.stageEncode, 8),
        stageDecode: readArr(WORLD.stageDecode, 8),
        mathMastery: readArr(WORLD.mathMastery, 10),
      }));
    } catch { /* Private mode. */ }
  }

  // ---- synthetic press queue for 2.5D choice carriers ---------------------
  const presses = [];

  // ---- sound, HUD and prompts ---------------------------------------------
  const audio = new CoveAudio();
  const pictures = new Pictures();
  let tune = 0;
  let quiet = 0;
  let talking = false;
  let lastAudioBiome = -1;
  let prevPhaseForStar = PHASE.play;
  let travelToBiome = 0;

  const unlockAudio = () => {
    if (!audio.ctx) {
      audio.unlock();
      if (audio.getAudioPrefs) hud.setAudioPrefs(audio.getAudioPrefs());
      const curBiome = cove.U[WORLD.biome] | 0;
      audio.setBiome?.(curBiome);
      lastAudioBiome = curBiome;
    }
  };

  const stage25dContainer = $('stage-25d');
  if (stage25dContainer) {
    stage25d = createReefStage25D({
      container: stage25dContainer,
      onPickLetter: (slotIdx) => {
        unlockAudio();
        presses.push({ letterSlot: slotIdx, round: cove.U[WORLD.round], secondsLeft: 0.6 });
      },
      onHoverLetter: (slotIdx) => {
        if (!audio.ctx) return;
        audio.hoverTick?.(slotIdx, `stage25d:raft:${slotIdx}`);
      },
      onWaterTap: () => {
        unlockAudio();
        audio.marimba((tune = (tune + 2) % 7), 0, 0.09);
      },
      onFishTap: (idx) => {
        unlockAudio();
        audio.bubblePop?.(idx);
      },
      onSanctuaryCritterTap: (idx, unlocked) => {
        unlockAudio();
        if (unlocked) {
          audio.marimba(5 + (idx % 4), 0, 0.2);
          audio.marimba(7 + (idx % 4), 0.1, 0.2);
          const w = WORD_BANK[idx];
          if (w) say([{ word: `${w}!` }], { priority: VP.P1_CHILD_DIRECT });
        } else {
          audio.marimba(4, 0, 0.16);
          ask(REQ.words, idx);
        }
      },
    });
  }

  const hud = createHud({
    onPlay: () => {
      unlockAudio();
      document.body.classList.add('playing');
      ask(REQ.safari, -1);
    },
    onOpenMenu: () => {
      audio.stopSpeech?.(35);
    },
    onSelectActivity: (activityKey, missPos = 3) => {
      unlockAudio();
      audio.stopSpeech?.(25);
      audio.marimba(4, 0, 0.16);
      if (activityKey === 'missing') {
        ask(REQ.missing, missPos | 0);
        return;
      }
      const req = MODE_TO_REQ[activityKey];
      if (req === undefined) return;
      const needsMinusOne = req === REQ.words || req === REQ.decode
        || req === REQ.stargrid || req === REQ.rocket || req === REQ.dino
        || req === REQ.heart || req === REQ.story || req === REQ.pattern || req === REQ.storyCove;
      ask(req, needsMinusOne ? -1 : 0);
    },
    onGoNext: (arg) => {
      unlockAudio();
      audio.stopSpeech?.(25);
      audio.marimba(4, 0, 0.16);
      const mode = cove.U[WORLD.mode];
      if (mode === MODE.title || mode === MODE.home || mode === MODE.worlds || arg === 'adventure') {
        ask(REQ.safari, -1);
        return;
      }
      if (mode === MODE.missing) {
        ask(REQ.missing, cove.U[WORLD.missCfg] | 0);
        return;
      }
      const req = MODE_TO_REQ[mode];
      if (req !== undefined) {
        const needsMinusOne = req === REQ.words || req === REQ.decode
          || req === REQ.stargrid || req === REQ.rocket || req === REQ.dino
          || req === REQ.heart || req === REQ.story || req === REQ.pattern || req === REQ.storyCove;
        ask(req, needsMinusOne ? -1 : 0);
      } else {
        ask(REQ.safari, -1);
      }
    },
    onWorlds: () => {
      unlockAudio();
      hud.openMenu?.();
    },
    onSanctuary: () => {
      unlockAudio();
      audio.stopSpeech?.(25);
      audio.marimba(3, 0, 0.16);
      ask(REQ.home);
    },
    onEnterBiome: (biomeIdx, modeOpt) => {
      unlockAudio();
      audio.marimba(4, 0, 0.16);
      ask(REQ.enterBiome, biomeIdx | 0);
      if (modeOpt !== undefined && modeOpt !== null && MODE_TO_REQ[modeOpt] !== undefined) {
        ask(MODE_TO_REQ[modeOpt], -1);
      }
    },
    onMode: (mode) => {
      unlockAudio();
      audio.marimba(4, 0, 0.16);
      const req = MODE_TO_REQ[mode];
      if (req === undefined) return;
      const needsMinusOne = req === REQ.words || req === REQ.missing || req === REQ.decode
        || req === REQ.stargrid || req === REQ.rocket || req === REQ.dino
        || req === REQ.heart || req === REQ.story || req === REQ.pattern || req === REQ.storyCove;
      ask(req, needsMinusOne ? -1 : 0);
    },
    onDifficulty: (diff) => {
      unlockAudio();
      audio.marimba(4, 0, 0.16);
      const val = DIFF_MAP[diff];
      if (val !== undefined) ask(REQ.diff, val);
    },
    onPreset: (presetIdx) => {
      unlockAudio();
      audio.marimba(5, 0, 0.16);
      ask(REQ_PRESET, presetIdx | 0);
      setTimeout(save, 50);
    },
    onResetProgress: () => {
      unlockAudio();
      try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(LEGACY_SAVE_KEY);
      } catch { /* ignore */ }
      ask(REQ_RESET, 0);
      hud.resetAllCached?.();
    },
    onSetAudioPref: (key, val) => {
      unlockAudio();
      if (key === 'voice') audio.setVoiceEnabled?.(val);
      else if (key === 'sfx') audio.setSfxEnabled?.(val);
      else if (key === 'music') audio.setMusicEnabled?.(val);
      if (audio.getAudioPrefs) hud.setAudioPrefs(audio.getAudioPrefs());
    },
    onHoverDom: (slotIdx, targetKey) => {
      if (!audio.ctx) return;
      audio.hoverTick?.(slotIdx, targetKey);
    },
    onMissPos: (pos) => {
      unlockAudio();
      audio.marimba(4, 0, 0.16);
      const val = MISS_MAP[pos];
      if (val !== undefined) ask(REQ.missPos, val);
    },
    onStageOverride: (stage) => {
      unlockAudio();
      audio.marimba(4, 0, 0.14);
      ask(REQ.stage, (stage === null || stage === undefined) ? -1 : (stage | 0));
    },
    onMathOverride: (skill) => {
      unlockAudio();
      audio.marimba(4, 0, 0.14);
      ask(REQ.mathSkill, (skill === null || skill === undefined) ? -1 : (skill | 0));
    },
    onPinMode: (mode) => {
      unlockAudio();
      audio.marimba(4, 0, 0.14);
      ask(REQ.pinMode, (mode === null || mode === undefined) ? 0 : (mode | 0));
    },
    onReplay: () => {
      unlockAudio();
      audio.marimba(4, 0, 0.16);
      ask(REQ.replay);
    },
    onToggleMute: () => {
      unlockAudio();
      audio.setMuted(!audio.muted);
      hud.setMuted(audio.muted);
      if (audio.getAudioPrefs) hud.setAudioPrefs(audio.getAudioPrefs());
    },
    onHuntCardPick: (cardIdx) => {
      unlockAudio();
      ask(REQ.huntPick, cardIdx | 0);
    },
    onHuntCardHear: (wordIdOrStr) => {
      unlockAudio();
      const raw = typeof wordIdOrStr === 'string'
        ? wordIdOrStr
        : (WORD_BANK[wordIdOrStr | 0] ?? '');
      const clean = raw.trim().replace(/[.,!?]+$/g, '');
      if (!clean) return;
      if (/^\d+$/.test(clean)) {
        say([{ number: Number(clean) }], { priority: VP.P1_CHILD_DIRECT, caption: raw });
      } else {
        say([{ word: clean }], { priority: VP.P1_CHILD_DIRECT, caption: raw });
      }
    },
    onCratePick: (crateIdx) => {
      unlockAudio();
      ask(REQ.cratePick, crateIdx | 0);
    },
    onCarClick: (slotIdx) => {
      unlockAudio();
      ask(REQ.carClick, slotIdx | 0);
    },
    onWavePlay: () => {
      unlockAudio();
      ask(REQ.wavePlay);
    },
    onPeekAgain: () => {
      unlockAudio();
      ask(REQ.peekAgain);
    },
    onPodCell: (cellIdx) => {
      unlockAudio();
      ask(REQ.podCell, cellIdx | 0);
    },
    onSeesawPick: (sideIdx) => {
      unlockAudio();
      ask(REQ.seesawPick, sideIdx | 0);
    },
    onHeartStamp: (slot) => {
      unlockAudio();
      ask(REQ.heartStamp, slot | 0);
    },
    onStoryWord: (wordIdx) => {
      unlockAudio();
      ask(REQ.storyWord, wordIdx | 0);
    },
    onStoryScene: (sceneIdx) => {
      unlockAudio();
      ask(REQ.storyScene, sceneIdx | 0);
    },
    onStoryOpen: (storyId) => {
      unlockAudio();
      audio.marimba(5, 0, 0.16);
      ask(REQ.story, storyId | 0);
    },
  });

  function buildHudState() {
    const { F, U } = cove;
    const huntCount = U[WORLD.huntCount] | 0;
    const safeU = (idx, def = 0) => (idx !== undefined && idx < U.length ? U[idx] : def);
    const safeSlice = (base, len) => (base !== undefined && base + len <= U.length
      ? Array.from(U.subarray(base, base + len))
      : new Array(len).fill(0));
    return {
      mode: U[WORLD.mode],
      phase: U[WORLD.phase],
      diff: U[WORLD.diff],
      missCfg: U[WORLD.missCfg],
      missSlot: U[WORLD.missSlot],
      target: U[WORLD.target],
      word: U[WORLD.word],
      filled: U[WORLD.filled],
      landed: U[WORLD.landed],
      streak: U[WORLD.streak],
      matches: U[WORLD.matches],
      hatched: U[WORLD.hatched],
      numKind: U[WORLD.numKind],
      numA: U[WORLD.numA],
      numB: U[WORLD.numB],
      numTheme: U[WORLD.numTheme],
      huntCount,
      huntWords: Array.from(U.subarray(WORLD.huntWords, WORLD.huntWords + huntCount)),
      huntMatchMask: U[WORLD.huntMatchMask],
      huntFoundMask: U[WORLD.huntFoundMask],
      biome: safeU(WORLD.biome, BIOME.sanctuary),
      prevBiome: safeU(WORLD.prevBiome, BIOME.sanctuary),
      chapterStep: safeU(WORLD.chapterStep),
      chapterTotal: safeU(WORLD.chapterTotal),
      pinnedMode: safeU(WORLD.pinnedMode),
      stage: safeU(WORLD.stage),
      stageOverride: safeU(WORLD.stageOverride),
      mathSkill: safeU(WORLD.mathSkill),
      mathOverride: safeU(WORLD.mathOverride),
      effDiff: safeU(WORLD.effDiff),
      scaffoldStreak: safeU(WORLD.scaffoldStreak),
      roundMisses: safeU(WORLD.roundMisses),
      scaffolded: safeU(WORLD.scaffolded),
      decodeTargetIdx: safeU(WORLD.decodeTargetIdx),
      decodeFlipIdx: safeU(WORLD.decodeFlipIdx),
      decodeFadeMask: safeU(WORLD.decodeFadeMask),
      decodeDiffSlot: safeU(WORLD.decodeDiffSlot),
      peekCount: safeU(WORLD.peekCount),
      gridFilledMask: safeU(WORLD.gridFilledMask),
      gridTargetVal: safeU(WORLD.gridTargetVal),
      rocketWhole: safeU(WORLD.rocketWhole),
      rocketPartA: safeU(WORLD.rocketPartA),
      rocketSubmode: safeU(WORLD.rocketSubmode),
      dinoSubmode: safeU(WORLD.dinoSubmode),
      dinoLeft: safeU(WORLD.dinoLeft),
      dinoRight: safeU(WORLD.dinoRight),
      cpaStepdown: safeU(WORLD.cpaStepdown),
      waveReady: safeU(WORLD.waveReady),
      grandWord: safeU(WORLD.grandWord),
      grandStep: safeU(WORLD.grandStep),
      decodeRollingBits: safeU(WORLD.decodeRollingBits),
      heartUnlockedMask: safeU(WORLD.heartUnlockedMask),
      unlockedPages: safeU(WORLD.unlockedPages),
      storyId: safeU(WORLD.storyId),
      storyPass: safeU(WORLD.storyPass),
      storyTargetMask: safeU(WORLD.storyTargetMask),
      storyFoundMask: safeU(WORLD.storyFoundMask),
      wordLen: safeU(WORLD.wordLen),
      heartId: safeU(WORLD.heartId),
      heartTokens: safeU(WORLD.heartTokens),
      heartMask: safeU(WORLD.heartMask),
      wordToks: safeSlice(WORLD.wordToks, 4),
      storyClickCount: safeU(WORLD.storyClickCount),
      patternKind: safeU(WORLD.patternKind),
      patternMissingIdx: safeU(WORLD.patternMissingIdx),
      patternLen: safeU(WORLD.patternLen),
      patternSeq: safeSlice(WORLD.patternSeq, 7),
      storyCoveId: safeU(WORLD.storyCoveId),
      storyCovePhase: safeU(WORLD.storyCovePhase),
      storySceneCorrect: safeU(WORLD.storySceneCorrect),
      biomeUpgrade: safeSlice(WORLD.biomeUpgrade, 6),
      stageAudio: safeSlice(WORLD.stageAudio, 8),
      stageEncode: safeSlice(WORLD.stageEncode, 8),
      stageDecode: safeSlice(WORLD.stageDecode, 8),
      mathMastery: safeSlice(WORLD.mathMastery, 10),
      agePreset: safeU(WORLD_AGE_PRESET, 1),
      trophyMask: safeU(WORLD_TROPHY_MASK, 0),
      accMask: safeU(WORLD_ACC_MASK, 0),
      travelToBiome,
      shutterOpen: FRAME.shutterOpen !== undefined ? F[FRAME.shutterOpen] : 1,
      seesawTilt: FRAME.seesawTilt !== undefined ? F[FRAME.seesawTilt] : 0,
      rodOverflow: FRAME.rodOverflow !== undefined ? F[FRAME.rodOverflow] : 0,
      waveSweep: FRAME.waveSweep !== undefined ? F[FRAME.waveSweep] : 0,
      travelT: FRAME.travelT !== undefined ? F[FRAME.travelT] : 0,
      choiceDim: FRAME.choiceDim !== undefined
        ? [F[FRAME.choiceDim], F[FRAME.choiceDim + 1], F[FRAME.choiceDim + 2], F[FRAME.choiceDim + 3]]
        : [0, 0, 0, 0],
      getPicture: (w) => pictures.get(w),
      wordBank: WORD_BANK,
      letters: LETTERS,
    };
  }

  let lastHudSig = '';
  function syncHud(force = false) {
    const { F, U } = cove;
    const safeU = (idx, def = 0) => (idx !== undefined && idx < U.length ? U[idx] : def);
    const shutterBit = FRAME.shutterOpen !== undefined && F[FRAME.shutterOpen] > 0.5 ? 1 : 0;
    const sweepQ = FRAME.waveSweep !== undefined ? Math.round((F[FRAME.waveSweep] || 0) * 8) : 0;
    const tiltQ = FRAME.seesawTilt !== undefined ? Math.round((F[FRAME.seesawTilt] || 0) * 20) : 0;
    const travelQ = U[WORLD.phase] === PHASE.travel && FRAME.travelT !== undefined
      ? Math.round((F[FRAME.travelT] || 0) * 30)
      : 0;
    const sig = [
      U[WORLD.mode], U[WORLD.phase], U[WORLD.round], U[WORLD.diff],
      U[WORLD.missCfg], U[WORLD.missSlot], U[WORLD.target], U[WORLD.word],
      U[WORLD.filled], U[WORLD.landed], U[WORLD.streak], U[WORLD.matches],
      U[WORLD.hatched], U[WORLD.numKind], U[WORLD.numA], U[WORLD.numB],
      U[WORLD.numTheme], U[WORLD.huntCount], U[WORLD.huntMatchMask], U[WORLD.huntFoundMask],
      U[WORLD.biome], U[WORLD.chapterStep], U[WORLD.chapterTotal], U[WORLD.pinnedMode],
      U[WORLD.stage], U[WORLD.stageOverride], U[WORLD.mathSkill], U[WORLD.mathOverride],
      U[WORLD.effDiff], U[WORLD.roundMisses], U[WORLD.scaffolded],
      U[WORLD.decodeFlipIdx], U[WORLD.decodeFadeMask], U[WORLD.peekCount],
      U[WORLD.gridFilledMask], U[WORLD.gridTargetVal], U[WORLD.rocketWhole],
      U[WORLD.rocketPartA], U[WORLD.rocketSubmode], U[WORLD.dinoSubmode],
      U[WORLD.dinoLeft], U[WORLD.dinoRight], U[WORLD.cpaStepdown], U[WORLD.waveReady],
      U[WORLD.heartUnlockedMask], U[WORLD.unlockedPages], U[WORLD.storyId], U[WORLD.storyPass],
      U[WORLD.storyTargetMask], U[WORLD.storyFoundMask], U[WORLD.wordLen], U[WORLD.heartId],
      U[WORLD.heartMask], U[WORLD.wordToks], U[WORLD.wordToks + 1], U[WORLD.wordToks + 2],
      U[WORLD.wordToks + 3], U[WORLD.patternKind], U[WORLD.patternMissingIdx], U[WORLD.patternLen],
      U[WORLD.patternSeq], U[WORLD.storyCoveId], U[WORLD.storyCovePhase],
      safeU(WORLD_AGE_PRESET, 1), safeU(WORLD_TROPHY_MASK, 0), safeU(WORLD_ACC_MASK, 0),
      shutterBit, sweepQ, tiltQ, travelQ,
    ].join('|');
    if (force || sig !== lastHudSig) {
      lastHudSig = sig;
      hud.sync(buildHudState());
    }
  }

  async function say(parts, optsOrCaption = null) {
    const opts = (typeof optsOrCaption === 'string' || optsOrCaption === null)
      ? { caption: optsOrCaption }
      : (optsOrCaption ?? {});
    const {
      priority = VP.P4_PROMPT_INTRO,
      lockMs = 0,
      dedupeKey = '',
      caption = undefined,
      clearCaption = false,
      cancelPrevious = undefined,
    } = opts;
    const n = ++quiet;
    if (clearCaption) {
      hud.setCaption('');
    } else {
      const text = caption !== undefined && caption !== null ? caption : formatCaption(parts);
      if (text) hud.setCaption(text);
    }
    talking = true;
    hud.setTalking(true);
    try {
      if (typeof audio.sayVoice === 'function') {
        // Fresh round prompts (P4) immediately cut leftover celebration chatter for snappy pacing!
        const shouldCancel = cancelPrevious !== undefined ? cancelPrevious : (priority === VP.P4_PROMPT_INTRO);
        await audio.sayVoice({ priority, parts, lockMs, dedupeKey, cancelPrevious: shouldCancel });
      } else {
        await audio.line(parts);
      }
    } finally {
      const stillBusy = audio.isVoiceBusy?.() ?? audio.isBusy?.() ?? false;
      if (n === quiet && !stillBusy) {
        talking = false;
        hud.setTalking(false);
      }
    }
  }

  function sayPhraseOrCaption(key, fallback, gap = 0, priority = VP.P4_PROMPT_INTRO) {
    if (PHRASES[key]) {
      say([{ gap }, { phrase: key }], { priority });
    } else if (fallback) {
      hud.setCaption(fallback);
    }
  }

  function onEvent(kind, a, b, c) {
    const curBiome = cove.U[WORLD.biome] | 0;
    const curMode = cove.U[WORLD.mode];
    switch (kind) {
      case EV.askLetter: {
        const ch = LETTERS[a];
        say([
          { gap: b ? 0 : 120 },
          { phrase: 'find_the_sound' },
          { gap: 140 },
          { sound: ch },
          { gap: 180 },
          { word: ANCHORS[ch] },
          { gap: 200 },
          { sound: ch },
        ], { priority: VP.P4_PROMPT_INTRO, dedupeKey: `askLetter:${ch}`, cancelPrevious: true });
        save();
        break;
      }
      case EV.found:
        tune = 0;
        audio.harp(4, 7);
        say([{ sound: LETTERS[a] }], { priority: VP.P1_CHILD_DIRECT });
        break;
      case EV.anchor: {
        const ch = LETTERS[a];
        audio.fanfare();
        say([{ gap: 260 }, { sound: ch }, { gap: 160 }, { word: `${ANCHORS[ch]}!` }], { priority: VP.P3_CELEBRATION_CHAIN });
        break;
      }
      case EV.other: {
        audio.softBonk?.();
        const tokA = tokenLabelFromId(a);
        const tokB = tokenLabelFromId(b);
        const pKind = cove.U[WORLD.patternKind] | 0;
        const theme = cove.U[WORLD.numTheme] | 0;
        if (curMode === MODE.pattern && pKind < 4 && a >= 100 && a <= 150) {
          const iconName = VALLEY_ICON_NAMES[(((theme + (a - 100)) % 5) + 5) % 5];
          say(
            [{ word: iconName }, { gap: 240 }, { phrase: 'try_again' }],
            { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280, caption: `${iconName} — listen to the pattern again!` },
          );
        } else if (a >= 100 && a <= 150) {
          if (b >= 100 && b <= 150) say([{ number: a - 100 }, { gap: 260 }, { phrase: 'try_again' }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
          else say([{ number: a - 100 }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
        } else if (typeof tokA === 'string') {
          if (typeof tokB === 'string') {
            say([{ sound: tokA }, { gap: 220 }, { phrase: 'almost_listen_closely' }, { gap: 220 }, { sound: tokB }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
          } else {
            say([{ sound: tokA }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
          }
        }
        break;
      }
      case EV.askWord: {
        const w = WORD_BANK[a];
        if (!w) break;
        const parts = [
          { gap: c ? 0 : 280 },
          { phrase: 'spell_the_word' },
          { gap: 180 },
          { word: w },
        ];
        const hintTok = tokenLabelFromId(b);
        if (typeof hintTok === 'string') {
          const toks = tokenizeWord(w);
          parts.push({ gap: 260 }, ...toks.flatMap((s) => [{ sound: s }, { gap: 110 }]), { gap: 220 }, { sound: hintTok });
        }
        say(parts, { priority: VP.P4_PROMPT_INTRO, dedupeKey: `askWord:${w}` });
        break;
      }
      case EV.pick: {
        audio.tapPop?.(curBiome);
        if (curBiome === BIOME.reef) audio.splash(0.7);
        audio.harp(2 + a * 2, 4, 0.07);
        const tok = tokenLabelFromId(b);
        const pKind = cove.U[WORLD.patternKind] | 0;
        const theme = cove.U[WORLD.numTheme] | 0;
        if (curMode === MODE.pattern && pKind < 4 && b >= 100 && b <= 150) {
          const iconName = VALLEY_ICON_NAMES[(((theme + (b - 100)) % 5) + 5) % 5];
          say([{ word: iconName }], { priority: VP.P1_CHILD_DIRECT });
        } else if (b >= 301 && b <= 310) {
          say([{ number: b - 300 }], { priority: VP.P1_CHILD_DIRECT });
        } else if (b >= 100 && b <= 150) {
          say([{ number: b - 100 }], { priority: VP.P1_CHILD_DIRECT });
        } else if (typeof tok === 'string') {
          say([{ sound: tok }], { priority: VP.P1_CHILD_DIRECT });
        }
        break;
      }
      case EV.dock:
        audio.clack();
        if (curBiome === BIOME.city) audio.steamChug?.();
        audio.marimba(2 + a * 2);
        break;
      case EV.next: {
        const tok = tokenLabelFromId(a);
        if (typeof tok === 'string') {
          const disp = tok === 'c' ? 'k' : tok === 'q' ? 'kw' : tok === 'x' ? 'ks' : tok;
          say([{ gap: 360 }, { sound: tok }], { priority: VP.P4_PROMPT_INTRO, caption: `Find /${disp}/!` });
        }
        break;
      }
      case EV.blend: {
        audio.marimba(4 + a * 2, 0, 0.26);
        const tok = tokenLabelFromId(b);
        if (typeof tok === 'string') say([{ sound: tok }], { priority: VP.P1_CHILD_DIRECT });
        break;
      }
      case EV.word: {
        [4, 6, 8].forEach((n, i) => audio.marimba(n, i * 0.12, 0.2));
        const w = WORD_BANK[a];
        if (w) say([{ word: `${w}!` }], { priority: VP.P3_CELEBRATION_CHAIN });
        break;
      }
      case EV.hatch:
        audio.eggCrack?.();
        audio.fanfare();
        hud.showMilestone?.({
          icon: '\u{1F423}',
          title: `${WORD_BANK[a] ? `${WORD_BANK[a][0].toUpperCase()}${WORD_BANK[a].slice(1)}` : 'New Critter'} Hatched!`,
          subtitle: 'Welcome to Critter Sanctuary Meadow!',
        });
        save();
        break;
      case EV.greet:
        audio.marimba(5 + (a % 4), 0, 0.2);
        audio.marimba(7 + (a % 4), 0.1, 0.2);
        if (WORD_BANK[a]) say([{ word: `${WORD_BANK[a]}!` }], { priority: VP.P1_CHILD_DIRECT });
        break;
      case EV.splash:
        audio.splash(a / 100);
        break;
      case EV.sail:
        audio.marimba((tune = (tune + 2) % 7), 0, 0.1);
        break;
      case EV.hint:
        audio.harp(6 + a, 4, 0.09);
        break;
      case EV.step:
        audio.tone(520 + (a % 5) * 40, { dur: 0.07, level: 0.04, slide: 1.3 });
        break;
      case EV.home:
        audio.harp(3, 6);
        break;
      case EV.mode:
        audio.stopSpeech?.(35);
        hud.setCaption('');
        break;
      case EV.askMissing: {
        const w = WORD_BANK[a];
        const effDiff = cove.U[WORLD.effDiff] ?? cove.U[WORLD.diff] ?? 0;
        if (!w) break;
        if (effDiff === 0) {
          say([{ gap: c ? 0 : 280 }, { phrase: 'find_the_missing_letter' }, { gap: 200 }, { word: w }], { priority: VP.P4_PROMPT_INTRO });
        } else {
          say([{ gap: c ? 0 : 280 }, { phrase: 'find_the_missing_letter' }], { priority: VP.P4_PROMPT_INTRO, caption: 'Which letter is missing?' });
        }
        break;
      }
      case EV.askHunt: {
        const ch = LETTERS[a];
        say([
          { gap: c ? 0 : 260 },
          { phrase: 'find_all_the_words_that_start_with' },
          { gap: 160 },
          { sound: ch },
          { gap: 200 },
          { word: ANCHORS[ch] },
        ], { priority: VP.P4_PROMPT_INTRO });
        break;
      }
      case EV.huntGood: {
        const w = WORD_BANK[b];
        audio.bubblePop?.(a);
        audio.harp(4 + a, 6, 0.06);
        if (c === 1) {
          audio.fanfare();
          say([{ word: `${w}!` }, { gap: 180 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN });
        } else {
          const ch = LETTERS[cove.U[WORLD.target]];
          say([{ word: `${w}!` }, { gap: 150 }, { sound: ch }, { word: w }], { priority: VP.P1_CHILD_DIRECT });
        }
        break;
      }
      case EV.huntWrong: {
        const w = WORD_BANK[b];
        const startCh = LETTERS[c];
        hud.flashHuntWrong(a);
        audio.softBonk?.();
        say([{ word: w }, { gap: 150 }, { sound: startCh }, { gap: 200 }, { phrase: 'try_again' }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
        break;
      }
      case EV.askNumbers: {
        if (a === 1) {
          say([{ gap: 220 }, { phrase: 'what_is' }, { gap: 140 }, { number: b }, { phrase: 'plus' }, { number: c }], { priority: VP.P4_PROMPT_INTRO });
        } else {
          say([{ gap: 220 }, { phrase: 'how_many_do_you_see' }], { priority: VP.P4_PROMPT_INTRO });
        }
        break;
      }
      case EV.numGood:
        audio.fanfare();
        if (b === 1) {
          say([
            { gap: 180 }, { number: c }, { phrase: 'plus' }, { number: a - c },
            { phrase: 'equals' }, { number: a }, { gap: 180 }, { phrase: 'awesome' },
          ], { priority: VP.P3_CELEBRATION_CHAIN });
        } else if (b === 2) {
          if (a === 0) {
            say([{ gap: 180 }, { phrase: 'none_left' }], { priority: VP.P3_CELEBRATION_CHAIN });
          } else {
            say([
              { gap: 180 }, { number: c }, { phrase: 'minus' }, { number: c - a },
              { phrase: 'equals' }, { number: a }, { gap: 180 }, { phrase: 'awesome' },
            ], { priority: VP.P3_CELEBRATION_CHAIN });
          }
        } else {
          say([{ gap: 180 }, { number: a }, { gap: 180 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN });
        }
        break;
      case EV.diff:
        audio.harp(4, 3, 0.05);
        break;

      // ---- Multi-World Events ---------------------------------------------
      case EV.biome:
        audio.harp(3, 5, 0.06);
        audio.setBiome?.(a);
        lastAudioBiome = a;
        save();
        break;
      case EV.waveSweep: {
        const w = WORD_BANK[a] ?? '';
        audio.whistle?.();
        audio.steamChug?.();
        if (w) {
          const toks = tokenizeWord(w);
          say(
            [{ sweepBlend: toks, word: w }, { gap: 140 }, { phrase: 'great_job' }],
            { priority: VP.P3_CELEBRATION_CHAIN, caption: w, dedupeKey: `wave:${w}` },
          );
        }
        break;
      }
      case EV.askDecode:
        audio.harp(4, 3, 0.06);
        sayPhraseOrCaption('decode_the_word', 'Read the word and pick the matching crate!', c ? 0 : 180, VP.P4_PROMPT_INTRO);
        break;
      case EV.crateFlip: {
        const clickedWord = WORD_BANK[b] ?? '';
        const targetWord = WORD_BANK[cove.U[WORLD.word]] ?? '';
        const clickedToks = tokenizeWord(clickedWord);
        const targetToks = tokenizeWord(targetWord);
        let boardDiff = (c >= 0 && c < targetToks.length) ? c : 0;
        let crateDiff = (c >= 0 && c < clickedToks.length) ? c : Math.max(0, clickedToks.length - 1);
        for (let i = 0; i < targetToks.length; i++) {
          if (targetToks[i] !== clickedToks[i] && !clickedToks.includes(targetToks[i])) {
            boardDiff = i;
            break;
          }
        }
        for (let i = 0; i < clickedToks.length; i++) {
          if (clickedToks[i] !== targetToks[i] && !targetToks.includes(clickedToks[i])) {
            crateDiff = i;
            break;
          }
        }
        hud.flashCrateFlip?.(a, clickedWord, boardDiff, crateDiff);
        audio.softBonk?.();
        if (clickedWord && targetWord && boardDiff < targetToks.length && crateDiff < clickedToks.length) {
          const tS = targetToks[boardDiff];
          const cS = clickedToks[crateDiff];
          const tLbl = tS === 'c' ? 'k' : tS === 'q' ? 'kw' : tS === 'x' ? 'ks' : tS;
          say([
            { phrase: 'thats' }, { word: clickedWord },
            { gap: 160 }, { sound: cS },
            { gap: 200 }, { sound: tS },
          ], {
            priority: VP.P2_CORRECTIVE_LOCKED,
            lockMs: 600,
            caption: `That's ${clickedWord} — listen for /${tLbl}/ in ${targetWord}!`,
          });
        } else if (clickedWord) {
          say([{ word: clickedWord }, { gap: 200 }, { phrase: 'try_again' }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 600 });
        }
        break;
      }
      case EV.stretch: {
        const w = WORD_BANK[a] ?? '';
        audio.harp(5, 3, 0.06);
        if (w) {
          const toks = tokenizeWord(w);
          say([{ sweepBlend: toks, word: null }], {
            priority: VP.P2_CORRECTIVE_LOCKED,
            lockMs: 400,
            caption: toks.join(' — '),
          });
        }
        break;
      }
      case EV.rescue: {
        const w = WORD_BANK[b] ?? '';
        audio.harp(4, 5, 0.06);
        if (w) {
          say([{ sweepBlend: tokenizeWord(w), word: w }], { priority: VP.P3_CELEBRATION_CHAIN, caption: w });
        }
        break;
      }
      case EV.decodeGood: {
        const w = WORD_BANK[b] ?? '';
        audio.fanfare();
        if (w) say([{ word: `${w}!` }, { gap: 180 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN });
        save();
        break;
      }
      case EV.askStargrid:
        if (a === 1) {
          say([{ gap: 180 }, { phrase: 'fill_the_pod' }, { gap: 140 }, { number: b }], { priority: VP.P4_PROMPT_INTRO, caption: `Load ${b} star-gems!` });
        } else {
          sayPhraseOrCaption('how_many_stars', 'How many stars did you see?', 220, VP.P4_PROMPT_INTRO);
        }
        break;
      case EV.stargridPeek:
        audio.harp(5, 4, 0.05);
        sayPhraseOrCaption('peek_again', 'Peek again! Look closely...', 0, VP.P1_CHILD_DIRECT);
        break;
      case EV.askRocket: {
        audio.harp(3, 4, 0.06);
        const whole = b || cove.U[WORLD.rocketWhole] || 5;
        const partA = c || cove.U[WORLD.rocketPartA] || 2;
        if (a === 1) {
          say(
            [{ gap: 150 }, { phrase: 'split_the_rod' }, { gap: 100 }, { speak: `Split the ${whole}-block into two boosters!` }],
            { priority: VP.P4_PROMPT_INTRO, caption: `Split ${whole} = ? + ?` },
          );
        } else {
          say(
            [
              { gap: 150 },
              { speak: `Our rocket needs ${whole}!` },
              { gap: 100 },
              { speak: `We have ${partA}. Which block fills the gap?` },
            ],
            { priority: VP.P4_PROMPT_INTRO, caption: `${partA} + ? = ${whole}` },
          );
        }
        break;
      }
      case EV.rodBounce: {
        audio.boing?.();
        audio.softBonk?.();
        const partA = cove.U[WORLD.rocketPartA] || 0;
        const whole = cove.U[WORLD.rocketWhole] || (partA + b);
        const total = partA + a;
        hud.flashRodBounce?.(a, b, partA, whole);
        say([
          { number: partA }, { phrase: 'plus' }, { number: a }, { phrase: 'makes' },
          { number: total }, { gap: 150 }, { phrase: c > 0 ? 'too_long' : 'too_short' },
        ], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280, clearCaption: true });
        break;
      }
      case EV.askDino: {
        if (a >= 2) audio.seesawCreak?.();
        else audio.harp(4, 3, 0.06);
        if (a === 0) {
          say(
            [
              { gap: 140 },
              { speak: `${b} baby dinos on the wagon!` },
              { gap: 100 },
              { speak: `${c} more hop aboard!` },
              { gap: 100 },
              { phrase: 'how_many_dinos' },
            ],
            { priority: VP.P4_PROMPT_INTRO, caption: `${b} + ${c} dinos!` },
          );
        } else if (a === 1) {
          say(
            [
              { gap: 140 },
              { speak: `${b} baby dinos on the wagon!` },
              { gap: 100 },
              { speak: `${c} dinos hop off!` },
              { gap: 100 },
              { phrase: 'how_many_left' },
            ],
            { priority: VP.P4_PROMPT_INTRO, caption: `${b} - ${c} dinos!` },
          );
        } else if (a === 2) {
          const isFewer = (cove.U[WORLD.numKind] | 0) === 1;
          const prompt = isFewer ? 'Tap the lighter side — FEWER!' : 'Tap the heavier side — MORE!';
          say(
            [{ gap: 140 }, { speak: isFewer ? 'Tap the lighter side, fewer!' : 'Tap the heavier side, more!' }],
            { priority: VP.P4_PROMPT_INTRO, caption: prompt },
          );
        } else {
          say(
            [{ gap: 140 }, { speak: `Left has ${b}! Right has ${c}.` }, { gap: 100 }, { phrase: 'balance_the_seesaw' }],
            { priority: VP.P4_PROMPT_INTRO, caption: 'Make both sides equal!' },
          );
        }
        break;
      }
      case EV.seesawHint:
        audio.softBonk?.();
        audio.seesawCreak?.();
        say([{ number: b }, { gap: 160 }, { number: c }, { gap: 160 }, { phrase: 'try_again' }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
        break;
      case EV.travel:
        audio.whistle?.();
        audio.fanfare();
        travelToBiome = b | 0;
        audio.setBiome?.(b);
        lastAudioBiome = b;
        say([{ speak: `All aboard to ${BIOME_NAMES[b] ?? 'the next world'}!` }], { priority: VP.P0_SYSTEM_STOP });
        break;
      case EV.chapterDone: {
        audio.eggWobble?.();
        setTimeout(() => audio.eggCrack?.(), 500);
        audio.fanfare();
        const bName = BIOME_NAMES[a] ?? 'Chapter';
        const trophyAwarded = (c >> 8) & 1;
        const rewardId = c & 0xff;
        const rewardSub = rewardId >= 100 && rewardId < 118
          ? `Sanctuary Accessory #${rewardId - 99} unlocked!`
          : rewardId < 18 && WORD_BANK[rewardId]
            ? `${WORD_BANK[rewardId][0].toUpperCase()}${WORD_BANK[rewardId].slice(1)} egg hatching in Sanctuary!`
            : (trophyAwarded ? 'World Trophy & Upgrade earned!' : 'Biome Upgrade earned!');
        hud.showMilestone?.({
          icon: trophyAwarded ? '\u{1F3C6}' : (rewardId >= 100 && rewardId < 118 ? '\u{1F381}' : '\u{1F95A}'),
          title: `${bName} Chapter Complete!`,
          subtitle: rewardSub,
        });
        hud.setCaption(`${bName} complete!`);
        save();
        break;
      }
      case EV.numStep:
        audio.marimba(2 + (a % 7), 0, 0.18);
        say([{ number: a }], { priority: VP.P1_CHILD_DIRECT });
        break;
      case EV.heartStamp:
        audio.stamp?.();
        if (c === 1) audio.harp(5, 4, 0.05);
        break;
      case EV.askHeart: {
        const hw = HEART_WORDS[a] ?? HEART_WORDS[0];
        say(
          [{ gap: 200 }, { phrase: 'bake_heart_word' }, { gap: 160 }, { word: hw.word }],
          { priority: VP.P4_PROMPT_INTRO, caption: `Bake "${hw.word}" — ${hw.sentence}` },
        );
        save();
        break;
      }
      case EV.heartGood: {
        const hw = HEART_WORDS[a] ?? HEART_WORDS[0];
        audio.fanfare();
        if (b === 1) {
          say([{ word: `${hw.word}!` }, { gap: 160 }, { phrase: 'sound_it_out_seal' }], { priority: VP.P3_CELEBRATION_CHAIN, caption: `${hw.word}! Sound it out!` });
        } else {
          say([{ word: `${hw.word}!` }, { gap: 160 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN });
        }
        save();
        break;
      }
      case EV.askStory: {
        const story = STORY_CORPUS[a] ?? STORY_CORPUS[0];
        if (b === 0) {
          const flat = story.lines.flat();
          const mask = cove.U[WORLD.storyTargetMask] || story.targetMask;
          const targets = [];
          flat.forEach((raw, idx) => {
            if ((mask & (1 << idx)) !== 0) {
              const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
              if (clean && !targets.includes(clean)) targets.push(clean);
            }
          });
          const primary = targets[0] ?? 'the';
          say(
            [{ gap: c ? 0 : 200 }, { phrase: 'tap_every' }, { gap: 140 }, { word: primary }],
            { priority: VP.P4_PROMPT_INTRO, caption: `Tap every '${targets.join("' & '")}'!` },
          );
        } else if (justSpottedWord) {
          audio.pageTurn?.();
          say(
            [{ word: `${justSpottedWord}!` }, { gap: 200 }, { phrase: 'pick_the_scene' }],
            { priority: VP.P4_PROMPT_INTRO, caption: 'Tap any word to sound it out, then pick the matching picture!' },
          );
        } else {
          audio.pageTurn?.();
          say(
            [{ gap: c ? 0 : 200 }, { phrase: 'pick_the_scene' }],
            { priority: VP.P4_PROMPT_INTRO, caption: 'Tap any word to sound it out, then pick the matching picture!' },
          );
        }
        break;
      }
      case EV.storyWord: {
        const sid = (c >= 0 && c < STORY_CORPUS.length) ? c : (cove.U[WORLD.storyId] ?? 0);
        const story = STORY_CORPUS[sid] ?? STORY_CORPUS[0];
        const raw = story.lines.flat()[a] ?? '';
        const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
        if (!clean) break;
        if (b === 0) {
          // Pass 1 non-target decodable word: STRICTLY onset phoneme whisper + wood tap via VoiceDirector!
          const onset = wordOnsetGrapheme(clean);
          audio.woodTap?.();
          hud.flashStoryWordPulse?.(a);
          say([{ sound: onset, level: 0.48 }], { priority: VP.P1_CHILD_DIRECT, caption: `/${onset}/` });
        } else if (b === 1) {
          audio.stamp?.();
          justSpottedWord = clean;
          if (!frameHasAskStoryPass2) {
            say([{ word: `${clean}!` }], { priority: VP.P1_CHILD_DIRECT });
          }
        } else if (b === 2) {
          hud.setStoryActiveWord?.(a, true);
          const toks = tokenizeWord(clean);
          say([{ sweepBlend: toks, word: null }], { priority: VP.P1_CHILD_DIRECT, caption: toks.join(' — ') });
        } else {
          hud.setStoryActiveWord?.(a, false);
          say([{ word: `${clean}!` }], { priority: VP.P1_CHILD_DIRECT });
        }
        break;
      }
      case EV.unlockPage:
        if (b === 1) {
          audio.pageTurn?.();
          audio.fanfare();
          hud.flashStoryScene?.(c, true);
          say([{ gap: 160 }, { phrase: 'story_unlocked' }], { priority: VP.P3_CELEBRATION_CHAIN, caption: 'Page unlocked in your Storybook Archive!' });
          save();
        } else {
          audio.softBonk?.();
          hud.flashStoryScene?.(c, false);
          say([{ phrase: 'try_again' }], { priority: VP.P2_CORRECTIVE_LOCKED, lockMs: 280 });
        }
        break;
      case EV.askPattern: {
        audio.harp(4, 3, 0.06);
        if (a < 4) {
          const pLen = Math.max(5, Math.min(7, cove.U[WORLD.patternLen] || 6));
          const missIdx = Math.max(0, Math.min(pLen - 1, cove.U[WORLD.patternMissingIdx] ?? (pLen - 1)));
          const theme = cove.U[WORLD.numTheme] | 0;
          const parts = [{ gap: 160 }];
          const labels = [];
          for (let i = 0; i < pLen; i++) {
            if (i === missIdx) {
              labels.push('?');
              parts.push({ word: 'hmm' }, { gap: 140 });
            } else {
              const v = cove.U[WORLD.patternSeq + i] || ((i % 2) + 1);
              const iconName = VALLEY_ICON_NAMES[(((theme + v) % 5) + 5) % 5];
              labels.push(iconName);
              parts.push({ word: iconName }, { gap: 150 });
            }
          }
          parts.push({ phrase: 'whats_next' });
          say(parts, { priority: VP.P4_PROMPT_INTRO, caption: `${labels.join(' · ')} — What comes next?` });
        } else if (a === 4) {
          const pLen = Math.max(5, Math.min(7, cove.U[WORLD.patternLen] || 5));
          const missIdx = Math.max(0, Math.min(pLen - 1, cove.U[WORLD.patternMissingIdx] ?? (pLen - 1)));
          const parts = [{ gap: 160 }];
          const labels = [];
          for (let i = 0; i < pLen; i++) {
            if (i === missIdx) {
              labels.push('?');
              parts.push({ word: 'hmm' }, { gap: 140 });
            } else {
              const v = cove.U[WORLD.patternSeq + i] || (i + 1);
              const n = v >= 100 ? v - 100 : v;
              labels.push(String(n));
              parts.push({ number: n }, { gap: 150 });
            }
          }
          parts.push({ phrase: 'whats_next' });
          say(parts, { priority: VP.P4_PROMPT_INTRO, caption: `${labels.join(', ')} — What comes next?` });
        } else {
          const by = a === 5 ? 2 : a === 6 ? 5 : 10;
          say([{ gap: 160 }, { phrase: 'skip_count_by' }, { gap: 140 }, { number: by }], { priority: VP.P4_PROMPT_INTRO, caption: `Skip count by ${by}s!` });
        }
        break;
      }
      case EV.patternGood: {
        audio.fanfare();
        const pKind = cove.U[WORLD.patternKind] | 0;
        const theme = cove.U[WORLD.numTheme] | 0;
        if (pKind < 4) {
          const iconName = VALLEY_ICON_NAMES[(((theme + a) % 5) + 5) % 5];
          say([{ gap: 150 }, { word: `${iconName}!` }, { gap: 160 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN, caption: `${iconName}! Great job!` });
        } else {
          say([{ gap: 150 }, { number: a }, { gap: 160 }, { phrase: 'great_job' }], { priority: VP.P3_CELEBRATION_CHAIN });
        }
        break;
      }
      case EV.askStoryCove: {
        const prob = STORY_COVE_PROBLEMS[a] ?? STORY_COVE_PROBLEMS[0];
        const sentences = prob.spoken.split(/(?<=[.!?])\s+/).filter(Boolean);
        const parts = [{ gap: 150 }];
        sentences.forEach((s, i) => {
          if (i > 0) parts.push({ gap: 110 });
          parts.push({ speak: s });
        });
        say(parts, { priority: VP.P4_PROMPT_INTRO, caption: prob.spoken });
        break;
      }
      case EV.storyCoveGood: {
        const prob = STORY_COVE_PROBLEMS[b] ?? STORY_COVE_PROBLEMS[0];
        audio.fanfare();
        say(
          [{ gap: 150 }, { number: a }, { gap: 100 }, { word: a === 1 ? prob.noun : prob.nounPlural }, { gap: 160 }, { phrase: 'awesome' }],
          { priority: VP.P3_CELEBRATION_CHAIN, caption: `${a} ${a === 1 ? prob.noun : prob.nounPlural}! Awesome!` },
        );
        break;
      }
      default:
    }
  }

  let justSpottedWord = '';
  let frameHasAskStoryPass2 = false;

  // ---- simulation & 2.5D stage loop ---------------------------------------
  const ray = new Float32Array(6);
  let lastStepDt = 1 / 60;

  function syncStage25dMode() {
    if (!stage25d) return false;
    stage25d.setActive(true);
    return true;
  }

  function step(dt) {
    lastStepDt = dt;
    while (presses[0] && presses[0].round !== cove.U[WORLD.round]) presses.shift();
    let press = presses.shift();
    let flags = 0;
    if (press && press.letterSlot !== undefined) {
      const o = layout.letter + press.letterSlot * layout.letterStride;
      const lState = cove.F[o];
      const lAge = cove.F[o + 9];
      const inputLock = cove.F[FRAME.inputLock] || 0;
      if (lState === 1 && (lAge <= 0.25 || inputLock > 0) && press.secondsLeft > 0) {
        press.secondsLeft -= dt;
        presses.unshift(press);
        press = null;
      } else if (lState === 1) {
        ray[0] = cove.F[o + 2];
        ray[1] = cove.F[o + 3] + 3.2;
        ray[2] = cove.F[o + 4];
        ray[3] = 0;
        ray[4] = -1;
        ray[5] = 0;
        flags = PTR.inside | PTR.pressed | PTR.down;
      } else {
        press = null;
      }
    } else {
      ray.fill(0);
      ray[4] = -1;
    }
    const nextReq = requests.shift() ?? { code: REQ.none, arg: 0 };
    const { code, arg } = nextReq;
    const n = cove.step(dt, ray, flags, code, arg, aspect);

    if (code === REQ.restore && pendingExtendedRestore) {
      applyExtendedRestore(pendingExtendedRestore);
      pendingExtendedRestore = null;
    }

    const use25dNow = syncStage25dMode();

    justSpottedWord = '';
    frameHasAskStoryPass2 = false;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      if (cove.events[o] === EV.askStory && cove.events[o + 2] >= 1) {
        frameHasAskStoryPass2 = true;
      }
    }
    for (let i = 0; i < n; i++) {
      const evArgs = cove.events.subarray(i * 4, i * 4 + 4);
      onEvent(...evArgs);
      if (use25dNow) stage25d?.onEvent(evArgs[0], evArgs[1], evArgs[2], evArgs[3], cove);
    }

    const { U } = cove;
    const phase = U[WORLD.phase];
    const biome = WORLD.biome !== undefined ? (U[WORLD.biome] | 0) : BIOME.sanctuary;

    if (audio.ctx && biome !== lastAudioBiome) {
      lastAudioBiome = biome;
      audio.setBiome?.(biome);
    }
    const voiceBusy = audio.isVoiceBusy?.() ?? audio.isBusy?.() ?? false;
    if (talking && !voiceBusy) {
      talking = false;
      hud.setTalking(false);
    }

    if (prevPhaseForStar !== PHASE.cheer && phase === PHASE.cheer) {
      const [sx, sy] = stage25d
        ? stage25d.getCelebrationOrigin()
        : [window.innerWidth * 0.5, window.innerHeight * 0.48];
      const inView = Number.isFinite(sx) && Number.isFinite(sy)
        && sx >= 40 && sx <= window.innerWidth - 40 && sy >= 40 && sy <= window.innerHeight - 40;
      const isBig = (U[WORLD.scaffolded] | 0) === 0;
      hud.flyStarToStreak?.(
        inView ? sx : window.innerWidth * 0.5,
        inView ? sy : window.innerHeight * 0.48,
        isBig,
        () => audio.starCollect?.(),
      );
    }
    prevPhaseForStar = phase;

    syncHud(n > 0 || code !== REQ.none);
  }

  function draw(frameDt = lastStepDt) {
    if (syncStage25dMode() && stage25d) {
      stage25d.update(frameDt, cove, layout);
    }
  }

  const game = {
    cove, audio, hud, stage25d, ask, ready: false, paused: false, frames: 0,
  };
  game.advance = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      step(1 / 60);
      if (stage25d?.isActive()) stage25d.update(1 / 60, cove, layout);
    }
    draw(1 / 60);
  };
  game.draw = draw;
  window.letterCove = game;

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.2);
    last = now;
    if (game.paused || document.hidden) return;
    const steps = Math.max(1, Math.ceil(dt / 0.034));
    for (let i = 0; i < steps; i++) step(Math.max(dt / steps, 0.001));
    draw(dt);
    game.frames++;
  }

  // Lazy boot: only wait for the single Start Menu backdrop (zero eager word/world/audio fetches!)
  await Promise.race([
    stage25d?.ready,
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  step(1 / 60);
  syncHud(true);
  draw(1 / 60);
  game.ready = true;
  document.body.classList.add('ready');
  requestAnimationFrame(loop);
}

boot().catch((e) => {
  console.error(e);
  const oops = $('oops');
  if (oops) oops.textContent = `Letter Cove could not start: ${e.message}`;
  document.body.classList.add('broken');
});
