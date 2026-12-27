/** The board in the middle, where the word or the sum is. */
import { type CoveState, MODE } from '../shared/bridge.ts';
import { type BoardBounce, blockBoard, dinoBoard, patternBoard, starBoard, storyMathBoard } from './number_boards.ts';
import { byId, setContent, setShown } from './page.ts';
import { heartWordBoard, readingBoard, spellingBoard } from './word_boards.ts';

type BoardRenderer = (state: CoveState, extras: { bounce: BoardBounce | null }) => string;

const BOARDS: Record<number, BoardRenderer> = {
  [MODE.words]: spellingBoard,
  [MODE.missing]: spellingBoard,
  [MODE.heart]: heartWordBoard,
  [MODE.decode]: readingBoard,
  [MODE.stargrid]: starBoard,
  [MODE.rocket]: blockBoard,
  [MODE.dino]: dinoBoard,
  [MODE.pattern]: patternBoard,
  [MODE.storyCove]: storyMathBoard,
};
const BOUNCE_NOTE_MS = 6500;

export class Board {
  private bounce: BoardBounce | null = null;
  private state: CoveState | null = null;

  show(state: CoveState): void {
    if (this.state?.round !== state.round) this.bounce = null;
    this.state = state;
    // The story page takes the place of the board once it opens.
    const isShown = state.mode in BOARDS && !(state.mode === MODE.storyCove && state.storyCovePhase > 0);
    setShown(byId('board'), isShown);
    if (isShown) setContent(byId('board-tray'), BOARDS[state.mode](state, { bounce: this.bounce }));
  }

  /** Shows for a while why a number block of length `tried` did not fit. */
  showBounce(tried: number, wanted: number): void {
    if (!this.state) return;
    const bounce: BoardBounce = { tried, wanted };
    this.bounce = bounce;
    this.show(this.state);
    setTimeout(() => {
      if (this.bounce !== bounce || !this.state) return;
      this.bounce = null;
      this.show(this.state);
    }, BOUNCE_NOTE_MS);
  }
}
