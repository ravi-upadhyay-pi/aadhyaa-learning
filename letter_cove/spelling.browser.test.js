import { MODE, PHASE, REQ, WORLD } from './bridge.js';
import { check, game, press, problems } from './start_game.js';

const { cove } = game;
const FLOATING = 1;
const HEART_TILE = 220;
const DIFFICULTIES = [0, 1, 2];

/** The letters a child can still pick, as `{ slot, id }`. */
function floatingLetters() {
  const letters = [];
  for (let slot = 0; slot < cove.layout.letterCap; slot++) {
    const at = cove.layout.letter + slot * cove.layout.letterStride;
    if (cove.F[at] === FLOATING) letters.push({ slot, id: cove.F[at + 1] });
  }
  return letters;
}

/** The tiles that would fill an empty place in the word. */
function neededLetters() {
  const { U } = cove;
  const letters = floatingLetters();
  if (U[WORLD.mode] === MODE.missing) return letters.filter(({ id }) => id === U[WORLD.target]);
  const heartMask = U[WORLD.mode] === MODE.heart ? U[WORLD.heartMask] : 0;
  const needed = [];
  for (let place = 0; place < U[WORLD.wordLen]; place++) {
    if (U[WORLD.filled] & (1 << place)) continue;
    const id = heartMask & (1 << place) ? HEART_TILE : U[WORLD.wordToks + place];
    const tile = letters.find((letter) => letter.id === id && !needed.includes(letter));
    if (tile) needed.push(tile);
    else check(id === HEART_TILE && needed.some((letter) => letter.id === id), `${id} is needed but is not floating`);
  }
  return needed;
}

const tileOf = ({ slot }) => document.querySelector(`[data-testid="raft-${slot}"]`);

/** Fails unless every letter that can be picked is on screen, enabled, and not covered. */
function checkEveryLetterCanBeTapped(when) {
  for (const letter of floatingLetters()) {
    const tile = tileOf(letter);
    check(tile && !tile.hidden && !tile.disabled, `${when}: letter ${letter.id} at ${letter.slot} disappeared`);
    const box = tile.getBoundingClientRect();
    const onTop = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    check(tile.contains(onTop), `${when}: letter ${letter.id} at ${letter.slot} is covered by ${onTop?.className}`);
  }
}

// Each way of playing returns the letters to tap next, given the needed ones and the wrong ones.
const WAYS_TO_PLAY = {
  'in order': (needed) => needed.slice(0, 1),
  backwards: (needed) => needed.slice(-1),
  'all at once': (needed) => needed,
  'wrong letters first': (needed, wrong) => [...wrong, ...needed.slice(-1)],
  'the same letter twice': (needed) => [needed[0], needed[0]],
};

function play(name, request, arg) {
  for (const [way, choose] of Object.entries(WAYS_TO_PLAY)) {
    const when = `${name}, ${way}`;
    game.ask(request, arg);
    game.advance(1.6);
    checkEveryLetterCanBeTapped(when);
    for (let turn = 0; cove.U[WORLD.phase] === PHASE.play; turn++) {
      check(turn < 12, `${when}: the word was never finished`);
      const needed = neededLetters();
      const wrong = floatingLetters().filter(({ id }) => !needed.some((letter) => letter.id === id));
      // While the last letter is flying to its place, there is nothing left to tap.
      if (needed.length > 0) for (const letter of choose(needed, wrong)) press(tileOf(letter));
      for (let i = 0; i < 12 && cove.U[WORLD.phase] === PHASE.play; i++) {
        game.advance(0.1);
        if (cove.U[WORLD.phase] === PHASE.play) checkEveryLetterCanBeTapped(when);
      }
    }
  }
}

game.paused = true;
game.advance(0.1);
for (const difficulty of DIFFICULTIES) {
  game.ask(REQ.diff, difficulty);
  for (const word of ['cat', 'fish', 'frog', 'tent']) {
    play(`${word} at difficulty ${difficulty}`, REQ.words, { cat: 0, fish: 32, frog: 33, tent: 55 }[word]);
  }
  for (const heartWord of [0, 3, 7]) play(`heart word ${heartWord} at difficulty ${difficulty}`, REQ.heart, heartWord);
  for (const position of [0, 1, 2, 3]) play(`missing letter ${position} at difficulty ${difficulty}`, REQ.missing, position);
}
check(problems.length === 0, problems.join('\n'));
