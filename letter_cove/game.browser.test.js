import { MODE, REQ, WORLD } from './bridge.js';

const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

// Anything the page reports as wrong, including missing files, fails the test.
const problems = [];
const reportError = console.error;
console.error = (...args) => {
  problems.push(args.map((arg) => arg?.stack ?? String(arg)).join(' '));
  reportError(...args);
};
addEventListener('unhandledrejection', (event) => problems.push(String(event.reason)));
addEventListener(
  'error',
  (event) => problems.push(event.message ?? `could not load ${event.target.src}`),
  true,
);
const fetchFile = window.fetch;
window.fetch = async (...args) => {
  const response = await fetchFile(...args);
  if (!response.ok) problems.push(`${response.url}: HTTP ${response.status}`);
  return response;
};

async function waitFor(what, condition) {
  const deadline = performance.now() + 20_000;
  while (!condition()) {
    check(performance.now() < deadline, `timed out waiting for ${what}: ${problems.join('; ')}`);
    await new Promise((done) => setTimeout(done, 20));
  }
}

// The server sends the type that browsers need to compile WebAssembly while it downloads.
const wasm = await fetch('/cove.wasm');
check(wasm.headers.get('Content-Type') === 'application/wasm', 'cove.wasm has the wrong type');
const { instance } = await WebAssembly.instantiateStreaming(wasm);
check(typeof instance.exports.cove_step === 'function', 'cove.wasm does not export cove_step');

// Use the game's own page around this test, then start the game as its script would.
const page = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
check(page.querySelector('script[src="./app.mjs"]'), 'index.html does not load app.mjs');
for (const script of page.querySelectorAll('script')) script.remove();
document.head.append(...page.head.childNodes);
document.body.className = page.body.className;
document.body.replaceChildren(...page.body.childNodes);
await import('./main.js');
await waitFor('the game to start', () => window.letterCove?.ready);

const { letterCove: game } = window;
const mode = () => game.cove.U[WORLD.mode];
const card = (name) => document.querySelector(`[data-testid="activity-${name}"]`);
const press = (element) => {
  for (const type of ['pointerdown', 'pointerup']) {
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true }));
  }
  element.click();
};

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
