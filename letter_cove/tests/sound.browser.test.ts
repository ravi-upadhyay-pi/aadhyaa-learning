import { BIOME } from '../shared/bridge.ts';
import { LETTERS, TWO_LETTER_SOUNDS } from '../shared/tiles.ts';
import { Sound } from '../sound/sound.ts';
import type { VoicePart } from '../sound/voice.ts';

const failures: string[] = [];
addEventListener('unhandledrejection', (event) => failures.push(String(event.reason)));

const sound = new Sound();
sound.unlock();

// Unlock on subsequent taps resumes a suspended AudioContext (e.g. after iPad sleep).
let resumed = false;
const fakeSuspended = { state: 'suspended', resume: () => { resumed = true; return Promise.resolve(); } };
const realContext = sound.mixer.context;
sound.mixer.context = fakeSuspended as unknown as AudioContext;
sound.unlock();
sound.mixer.context = realContext;
if (!resumed) failures.push('unlock() did not resume a suspended AudioContext');

for (const world of Object.values(BIOME)) sound.update(world);

const { effects } = sound;
effects.harp(3, 6);
effects.marimba(4);
effects.hoverTick(0, 'a tile');
effects.bubblePop(2);
effects.splash(0.7);
for (const name of [
  'boing', 'clack', 'eggCrack', 'eggWobble', 'fanfare', 'pageTurn', 'seesawCreak', 'softBonk',
  'stamp', 'starCollect', 'steamChug', 'tapPop', 'whistle', 'woodTap',
] as const) effects[name]();

const finished = async (): Promise<void> => {
  while (sound.voice.isBusy) await new Promise((done) => setTimeout(done, 20));
};

// Every letter sound can be heard, from a recording or made by the browser.
const play = (part: VoicePart): void => sound.voice.say({ kind: 'answer', parts: [part] });
for (const letterSound of [...LETTERS, ...TWO_LETTER_SOUNDS, 'qu']) {
  const start = performance.now();
  play({ sound: letterSound });
  await finished();
  if (performance.now() - start < 80) failures.push(`${letterSound} is silent`);
}
sound.voice.say({
  kind: 'prompt',
  parts: [{ gap: 10 }, { say: 'Spell the word!' }, { word: 'cat' }, { number: 3 }, { blend: ['f', 'i', 'sh'], word: 'fish' }],
});
await finished();

// Turning the voice off stops the line that is being spoken.
play({ word: 'umbrella' });
sound.setSwitch('voice', false);
if (sound.voice.isBusy) failures.push('the voice keeps talking after it is turned off');
sound.setSwitch('voice', true);

if (failures.length > 0) throw new Error(failures.join('\n'));
