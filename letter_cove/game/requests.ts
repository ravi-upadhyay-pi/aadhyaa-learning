/** What the page asks the rules to do. The rules take one request in each step. */
import { type Cove, FRAME, LETTER, LETTER_STATE, REQ, WORLD } from '../shared/bridge.ts';

const TAP_LASTS_SECONDS = 1.2;
const TILE_READY_SECONDS = -0.05;

export interface GameRequest {
  code: number;
  arg: number;
}

interface PendingTap {
  slot: number;
  round: number;
  secondsLeft: number;
}

export class Requests {
  private cove: Pick<Cove, 'F' | 'U' | 'layout'>;
  private asked: GameRequest[] = [];
  private taps: PendingTap[] = [];

  constructor(cove: Pick<Cove, 'F' | 'U' | 'layout'>) {
    this.cove = cove;
  }

  ask(code: number, arg = 0): void {
    this.asked.push({ code, arg });
  }

  tapTile(slot: number): void {
    this.taps.push({ slot, round: this.cove.U[WORLD.round], secondsLeft: TAP_LASTS_SECONDS });
  }

  /** Returns the request for a step of `dt` seconds. */
  next(dt: number): GameRequest {
    const slot = this.nextReadyTile(dt);
    if (slot !== null) return { code: REQ.pickLetter, arg: slot };
    return this.asked.shift() ?? { code: REQ.none, arg: 0 };
  }

  /** The next tapped tile that can be answered now. A tap waits while its tile pops up. */
  private nextReadyTile(dt: number): number | null {
    const { F, U, layout } = this.cove;
    while (this.taps[0] && this.taps[0].round !== U[WORLD.round]) this.taps.shift();
    const tap = this.taps[0];
    if (!tap) return null;
    const tile = layout.letter + tap.slot * layout.letterStride;
    const isFloating = F[tile + LETTER.state] === LETTER_STATE.floating;
    const isReady = F[tile + LETTER.age] > TILE_READY_SECONDS && F[FRAME.inputLock] <= 0;
    if (isFloating && !isReady && tap.secondsLeft > 0) {
      tap.secondsLeft -= dt;
      return null;
    }
    this.taps.shift();
    return isFloating ? tap.slot : null;
  }
}
