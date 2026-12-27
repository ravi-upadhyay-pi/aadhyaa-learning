import { FRAME, MODE, REQ, WORLD } from '../shared/bridge.ts';
import { check, game, press, problems, waitFor } from './start_game.ts';

const mode = (): number => game.cove.U[WORLD.mode];
const card = (name: string): HTMLElement => document.querySelector<HTMLElement>(`[data-testid="activity-${name}"]`)!;

check(!document.body.classList.contains('broken'), document.getElementById('oops')?.textContent ?? '');
check(mode() === MODE.title, 'the game does not open on the start menu');
check(card('safari').getBoundingClientRect().width > 50, 'the start menu is not visible');
await waitFor('the stage backdrop', () =>
  performance.getEntriesByType('resource').some((entry) => entry.name.includes('/img/stage_reef/')),
);

// Clutter bars and legacy UI elements are deleted; Sound & Settings live in the Home menu only.
for (const removed of ['child-dock', 'chapter-beads', 'critters-pill', 'audio-popover', 'audio-pop-btn', 'prompt', 'menu-resume', 'streak-pill', 'parent-gate-btn']) {
  check(document.getElementById(removed) === null, `removed element #${removed} still exists`);
}
check(document.getElementById('cover')!.contains(document.getElementById('mute')), '#mute should live inside the Home menu');
check(document.getElementById('cover')!.contains(document.getElementById('menu-settings')), '#menu-settings should live inside the Home menu');
const homeRect = document.getElementById('home-btn')!.getBoundingClientRect();
check(homeRect.width >= 52 && homeRect.height >= 52, `#home-btn too small: ${homeRect.width}x${homeRect.height}`);

// Tapping the Start Menu mascot works without leaving the menu.
press(document.querySelector('[data-testid="menu-mascot"]')!);
check(mode() === MODE.title, 'menu mascot tap left the start menu');

// Each activity starts from the menu, and draws its question without leaving a gap in the text.
const cards = [...document.querySelectorAll<HTMLElement>('.activity-card')];
check(cards.length === 12, `the menu has ${cards.length} activities`);
for (const { dataset: { value: name } } of cards) {
  press(document.getElementById('home-btn')!);
  press(card(name!));
  await waitFor(`${name} to start`, () => mode() === MODE[name as keyof typeof MODE]);
  const [frame, drawn] = [game.cove.U[WORLD.frame], game.frames];
  await waitFor(`${name} to run`, () => game.cove.U[WORLD.frame] > frame + 10 && game.frames > drawn);
  const page = document.querySelector('.hud')!.innerHTML + document.getElementById('stage-25d')!.innerHTML;
  check(!/undefined|NaN|\[object/.test(page), `${name} shows ${page.match(/.{40}(undefined|NaN|\[object).{40}/)?.[0]}`);
}

// Each compare tray holds one dino, big enough to count, for every one it stands for.
const COMPARE_TRAYS = 2;
game.ask(REQ.dino, COMPARE_TRAYS);
await waitFor('the compare trays', () => document.querySelector<HTMLImageElement>('[data-testid="seesaw-1"] img')?.complete);
for (const [tray, count] of [['seesaw-0', WORLD.dinoLeft], ['seesaw-1', WORLD.dinoRight]] as const) {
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

// Counting stars after a sum still offers numbers to pick.
const COUNT_STARS = 0;
game.ask(REQ.dino, 0);
await waitFor('an addition round', () => mode() === MODE.dino);
game.ask(REQ.stargrid, COUNT_STARS);
await waitFor('numbers to pick', () => mode() === MODE.stargrid && document.querySelector('.s25-raft:not([hidden]):not([disabled])'));

// Counting by twos draws as many dots as the number on the stone.
const COUNT_BY_TWOS = 5;
game.ask(REQ.pattern, COUNT_BY_TWOS);
await waitFor('the counting stones', () => document.querySelector('.stone-pad .stone-dot'));
for (const stone of document.querySelectorAll('.stone-pad:not(.missing-slot)')) {
  const count = Number(stone.querySelector('.stone-num')!.textContent);
  check(stone.querySelectorAll('.stone-dot').length === count, `the stone for ${count} has the wrong number of dots`);
}

// Choice tiles in all four carrier worlds must hit their button at both center and upper third.
function checkChoiceHitboxes(worldName: string): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.s25-raft:not([hidden]):not([disabled])')];
  check(buttons.length > 0, `${worldName} has no active choice buttons`);
  for (const button of buttons) {
    const tile = button.querySelector('.s25-tile')!;
    const buttonBox = button.getBoundingClientRect();
    const tileBox = tile.getBoundingClientRect();
    check(
      buttonBox.left <= tileBox.left + 1 && buttonBox.right >= tileBox.right - 1
      && buttonBox.top <= tileBox.top + 1 && buttonBox.bottom >= tileBox.bottom - 1,
      `${worldName}: ${button.dataset.testid} does not enclose its .s25-tile`,
    );
    const x = tileBox.left + tileBox.width / 2;
    for (const [part, y] of [['center', tileBox.top + tileBox.height / 2], ['upper third', tileBox.top + tileBox.height / 3]] as const) {
      const hit = document.elementFromPoint(x, y);
      check(button.contains(hit), `${worldName}: ${part} of ${button.dataset.testid} hit ${hit?.className || hit?.tagName}`);
    }
  }
}

for (const [worldName, code, arg] of [
  ['Coral Reef', REQ.safari, 0],
  ['Toy City', REQ.words, 0],
  ['Moonbase', REQ.stargrid, 0],
  ['Dino Valley', REQ.pattern, 0],
] as const) {
  game.ask(code, arg);
  await waitFor(`${worldName} choice tiles`, () => document.querySelector('.s25-raft:not([hidden]):not([disabled])'));
  game.advance(0.6);
  checkChoiceHitboxes(worldName);
}

// Board positioning is driven by Blood layout CSS vars (--board-x / --board-top / --board-w).
const boardStyle = getComputedStyle(document.documentElement);
check(parseFloat(boardStyle.getPropertyValue('--board-w')) > 0, '--board-w was not set from Blood layout');
check(parseFloat(boardStyle.getPropertyValue('--board-x')) > 0, '--board-x was not set from Blood layout');

// Storybook Village Sight Words uses a village tray prop, never Coral Reef log rafts.
game.ask(REQ.heart, 0);
await waitFor('village sight words carrier', () => mode() === MODE.heart && document.querySelector('.s25-raft:not([hidden]) .s25-raft-img'));
const villageImg = document.querySelector('.s25-raft:not([hidden]) .s25-raft-img')!.getAttribute('src') ?? '';
check(!villageImg.includes('prop_log_raft'), `Sight Words used log raft: ${villageImg}`);

// PWA manifest and Apple Touch icon are declared in head.
check(document.querySelector('link[rel="manifest"]')?.getAttribute('href') === './manifest.json', 'missing manifest link');
check(document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content') === 'yes', 'missing apple-mobile-web-app-capable');

// Rapid taps in Fill-the-Pod register cleanly without dropping taps.
game.ask(REQ.stargrid, 1);
await waitFor('Fill-the-Pod sockets', () => document.querySelectorAll('.pod-cell:not(.on)').length >= 3);
const beforeCount = document.querySelectorAll('.pod-cell.on').length;
for (let k = 0; k < 3; k++) {
  const empty = document.querySelector('.pod-cell:not(.on)')!;
  press(empty);
  game.advance(0.08);
}
check(
  document.querySelectorAll('.pod-cell.on').length >= beforeCount + 3 || game.cove.U[WORLD.phase] !== 0,
  'rapid taps in Fill-the-Pod dropped a tap',
);

// Starts With uses native button cards without nested sub-buttons; Story pills are >= 56px tall.
game.ask(REQ.hunt, 0);
await waitFor('hunt cards', () => mode() === MODE.hunt && document.querySelector('#hunt-tray.show .hunt-card'));
const huntCard = document.querySelector('#hunt-tray.show .hunt-card')!;
check(huntCard.tagName === 'BUTTON' && !huntCard.querySelector('button'), 'hunt card should be a single button');

game.ask(REQ.story, 0);
await waitFor('story pills', () => mode() === MODE.story && document.querySelector('#story-banner.show .story-pill'));
const pillHeight = document.querySelector('#story-banner.show .story-pill')!.getBoundingClientRect().height;
check(pillHeight >= 55.5, `story pills should be at least 56px tall, got ${pillHeight}`);

// Picture bubble only appears in picture-dependent modes; Barnaby is directly tappable with progressive tiers.
game.ask(REQ.safari, 0);
await waitFor('Barnaby visible in Safari', () => mode() === MODE.safari && !document.querySelector<HTMLElement>('[data-testid="help-barnaby"]')!.hidden);
game.advance(0.2);
check(document.getElementById('picture-bubble')!.classList.contains('show'), 'Safari should show picture bubble');
const barnabyBtn = document.querySelector<HTMLElement>('[data-testid="help-barnaby"]')!;
const barnabyBox = barnabyBtn.getBoundingClientRect();
const hitBarnaby = document.elementFromPoint(barnabyBox.left + barnabyBox.width / 2, barnabyBox.top + barnabyBox.height / 2);
check(barnabyBtn.contains(hitBarnaby), `Barnaby hitbox occluded by ${hitBarnaby?.id || hitBarnaby?.className}`);
for (const expectedTier of [1, 2, 3]) {
  press(barnabyBtn);
  game.advance(0.05);
  check(game.cove.U[WORLD.helpTier] === expectedTier, `Barnaby tap ${expectedTier} got tier ${game.cove.U[WORLD.helpTier]}`);
  check(game.cove.F[FRAME.inputLock] === 0, 'tapping Barnaby locked choices');
}
game.ask(REQ.home, 0);
await waitFor('Sanctuary Guide Barnaby', () => mode() === MODE.home && !document.querySelector<HTMLElement>('[data-testid="help-barnaby"]')!.hidden);
const sancBarnaby = document.querySelector<HTMLElement>('[data-testid="help-barnaby"]')!;
const sancBox = sancBarnaby.getBoundingClientRect();
const hitSanc = document.elementFromPoint(sancBox.left + sancBox.width / 2, sancBox.top + sancBox.height / 2);
check(sancBarnaby.contains(hitSanc), `Sanctuary Barnaby occluded by ${hitSanc?.className}`);

game.ask(REQ.dino, 0);
await waitFor('Dino Valley sums', () => mode() === MODE.dino);
game.advance(0.1);
check(!document.getElementById('picture-bubble')!.classList.contains('show'), 'Dino Valley should hide picture bubble');

// Every button does something, in the game and in the settings. Captions default OFF.
const isPressed = (id: string): boolean => document.getElementById(id)!.getAttribute('aria-pressed') === 'true';
check(!isPressed('harbor-captions'), 'captions should default to OFF');
press(document.getElementById('miss-2')!);
await waitFor('the last letter to be chosen', () => isPressed('miss-2'));
press(document.getElementById('harbor-captions')!);
check(isPressed('harbor-captions'), 'captions did not toggle ON');
press(document.getElementById('harbor-captions')!);
check(!isPressed('harbor-captions'), 'captions did not toggle back OFF');
for (const button of document.querySelectorAll('button[data-action]')) press(button);
await waitFor('all buttons to be answered', () => mode() !== MODE.title);

check(problems.length === 0, problems.join('\n'));
