/** Starts the game and runs it: requests go into the rules, and events and state come out. */
import './styles/index.css';
import { createActions } from './game/actions.ts';
import { Narrator } from './game/narrator.ts';
import { Requests } from './game/requests.ts';
import { PROGRESS_EVENTS, restoreProgress, saveProgress } from './game/save.ts';
import { Hud } from './hud/hud.ts';
import {
  type Cove, type CoveState, FRAME, PHASE, REQ, STATE_U_OFFSETS, WORLD, loadCove, readState,
} from './shared/bridge.ts';
import { Sound } from './sound/sound.ts';
import { Stage } from './stage/stage.ts';

const LONGEST_FRAME_SECONDS = 0.2;
const LONGEST_STEP_SECONDS = 0.034;
const LONGEST_WAIT_FOR_STAGE_MS = 2500;

export interface LetterCoveGame {
  cove: Cove;
  sound: Sound;
  hud: Hud;
  stage: Stage;
  ask: (code: number, arg?: number) => void;
  paused: boolean;
  frames: number;
  ready: boolean;
  advance: (seconds: number) => void;
}

declare global {
  interface Window {
    letterCove?: LetterCoveGame;
  }
}

async function start(): Promise<void> {
  const cove = await loadCove();
  cove.init(Date.now());
  restoreProgress(cove);

  const sound = new Sound();
  const requests = new Requests(cove);
  const narrator = new Narrator({ cove, sound });
  const actions = createActions({ cove, requests, sound, narrator });
  const hud = new Hud(actions, sound.switches);
  const stage = new Stage(document.getElementById('stage-25d')!, actions);
  narrator.hud = hud;

  addEventListener('pointerdown', () => sound.unlock(), { capture: true, passive: true });
  addEventListener('click', () => sound.unlock(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && sound.isUnlocked) sound.mixer.resume();
  });
  addEventListener('contextmenu', (event) => event.preventDefault());

  let state!: CoveState;
  const prevU = new Uint32Array(cove.layout.uLen);
  let prevShutter = false;
  let prevWave = 0;
  let prevSeesaw = 0;
  let hasShown = false;

  function showState(): void {
    const { F, U } = cove;
    const shutterOpen = F[FRAME.shutterOpen] >= 0.5;
    const waveSweep = Math.round(F[FRAME.waveSweep] * 8) / 8;
    const seesawTilt = Math.round(F[FRAME.seesawTilt] * 20) / 20;
    let changed = !hasShown || shutterOpen !== prevShutter || waveSweep !== prevWave || seesawTilt !== prevSeesaw;
    if (!changed) {
      for (let i = 0; i < STATE_U_OFFSETS.length; i++) {
        const at = STATE_U_OFFSETS[i];
        if (U[at] !== prevU[at]) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;
    hasShown = true;
    prevShutter = shutterOpen;
    prevWave = waveSweep;
    prevSeesaw = seesawTilt;
    prevU.set(U);
    state = readState(cove);
    hud.show(state);
  }

  function step(seconds: number): void {
    const { code, arg } = requests.next(seconds);
    const phaseBefore = cove.U[WORLD.phase];
    const events = cove.step(seconds, code, arg);

    narrator.tell(events);
    for (const event of events) stage.tell(event);
    if (events.some(([kind]) => PROGRESS_EVENTS.has(kind)) || code === REQ.preset) saveProgress(cove);

    sound.update(cove.U[WORLD.biome]);
    hud.setTalking(sound.voice.isBusy);
    stage.barnaby.setTalking(sound.voice.isBusy);
    if (phaseBefore !== PHASE.cheer && cove.U[WORLD.phase] === PHASE.cheer) {
      hud.flyStar(stage.celebrationPoint, {
        isBig: cove.U[WORLD.scaffolded] === 0,
        onArrive: () => sound.effects.starCollect(),
      });
    }
  }

  /** The running game, for tests and the browser console. */
  const game: LetterCoveGame = {
    cove,
    sound,
    hud,
    stage,
    ask: requests.ask.bind(requests),
    paused: false,
    frames: 0,
    ready: false,
    advance(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) {
        step(1 / 60);
        showState();
        stage.update(1 / 60, cove, state);
      }
    },
  };
  window.letterCove = game;

  let last = performance.now();
  function runFrame(now: number): void {
    requestAnimationFrame(runFrame);
    const seconds = Math.min((now - last) / 1000, LONGEST_FRAME_SECONDS);
    last = now;
    if (game.paused || document.hidden || seconds <= 0) return;
    // A slow frame is played as several short steps, so that nothing is skipped.
    const steps = Math.ceil(seconds / LONGEST_STEP_SECONDS);
    for (let i = 0; i < steps; i++) step(seconds / steps);
    showState();
    stage.update(seconds, cove, state);
    game.frames++;
  }

  await Promise.race([stage.ready, new Promise<void>((done) => setTimeout(done, LONGEST_WAIT_FOR_STAGE_MS))]);
  game.advance(1 / 60);
  game.ready = true;
  document.body.classList.add('ready');
  requestAnimationFrame(runFrame);
}

start().catch((error: unknown) => {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  const oops = document.getElementById('oops');
  if (oops) oops.textContent = `Letter Cove could not start: ${message}`;
  document.body.classList.add('broken');
});
