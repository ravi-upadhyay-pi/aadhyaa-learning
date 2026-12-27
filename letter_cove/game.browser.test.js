import { MODE, REQ, WORLD } from './bridge.js';
import { check, game, press, problems, waitFor } from './start_game.js';

const mode = () => game.cove.U[WORLD.mode];
const card = (name) => document.querySelector(`[data-testid="activity-${name}"]`);

check(!document.body.classList.contains('broken'), document.getElementById('oops').textContent);
check(mode() === MODE.title, 'the game does not open on the start menu');
check(card('safari').getBoundingClientRect().width > 50, 'the start menu is not visible');
await waitFor('the stage backdrop', () =>
  performance.getEntriesByType('resource').some((entry) => entry.name.includes('/img/stage_reef/')),
);

// Each activity starts from the menu and is run by the Blood simulation.
for (const [name, wanted] of [
  ['safari', MODE.safari],
  ['words', MODE.words],
  ['rocket', MODE.rocket],
  ['dino', MODE.dino],
]) {
  press(document.getElementById('knob-menu'));
  press(card(name));
  await waitFor(`${name} to start`, () => mode() === wanted);
  const [frame, drawn] = [game.cove.U[WORLD.frame], game.frames];
  await waitFor(`${name} to run`, () => game.cove.U[WORLD.frame] > frame + 10 && game.frames > drawn);
}

// Each compare tray holds one dino, big enough to count, for every one it stands for.
const COMPARE_TRAYS = 2;
game.ask(REQ.dino, COMPARE_TRAYS);
await waitFor('the compare trays', () => document.querySelector('[data-testid="seesaw-1"] img')?.complete);
for (const [tray, count] of [['seesaw-0', WORLD.dinoLeft], ['seesaw-1', WORLD.dinoRight]]) {
  const dinos = [...document.querySelectorAll(`[data-testid="${tray}"] img`)];
  check(dinos.length === game.cove.U[count], `${tray} shows ${dinos.length} dinos`);
  check(dinos.every((dino) => dino.getBoundingClientRect().height >= 40), `${tray} has tiny dinos`);
}

// Subtraction draws every dino in the sum, including the biggest ones.
const HARD = 2;
const SUBTRACT = 1;
game.ask(REQ.diff, HARD);
await waitFor('hard questions', () => game.cove.U[WORLD.diff] === HARD);
for (let round = 0; round < 8; round++) {
  const before = game.cove.U[WORLD.round];
  game.ask(REQ.dino, SUBTRACT);
  await waitFor('a subtraction round', () => game.cove.U[WORLD.round] > before);
  const total = game.cove.U[WORLD.numA] + game.cove.U[WORLD.numB];
  await waitFor(`${total} dinos`, () => document.querySelectorAll('.is-count .s25-baby-dino').length === total);
}

// Counting by twos draws as many dots as the number on the stone.
const COUNT_BY_TWOS = 5;
game.ask(REQ.pattern, COUNT_BY_TWOS);
await waitFor('the counting stones', () => document.querySelector('.stone-pad .stone-dot'));
for (const stone of document.querySelectorAll('.stone-pad:not(.missing-slot)')) {
  const count = Number(stone.querySelector('.stone-num').textContent);
  check(stone.querySelectorAll('.stone-dot').length === count, `the stone for ${count} has the wrong number of dots`);
}

check(problems.length === 0, problems.join('\n'));
