/** What the buttons do. Each action answers with a sound and asks the rules for something. */
import { type Cove, MODE, type ModeName, REQ, WORLD } from '../shared/bridge.ts';
import type { Narrator, NarratorSound } from './narrator.ts';
import type { Requests } from './requests.ts';
import { forgetProgress } from './save.ts';

/** Asks the rules to choose the question themselves. */
const ANY = -1;
const NAMES = Object.fromEntries(Object.entries(MODE).map(([name, mode]) => [mode, name])) as Record<number, ModeName>;

export type ActionSwitchName = 'voice' | 'sfx' | 'music' | 'muted';

export interface ActionSound extends NarratorSound {
  setSwitch: (name: ActionSwitchName, isOn: boolean) => void;
}

/** `requests.ask` sends one of `REQ` to the rules. */
export function createActions({
  cove,
  requests,
  sound,
  narrator,
}: {
  cove: Pick<Cove, 'U'>;
  requests: Requests;
  sound: ActionSound;
  narrator: Narrator;
}) {
  const { effects, voice } = sound;
  const click = (level = 0.16): void => effects.marimba(4, 0, level);
  const ask = (code: number, arg = 0): void => requests.ask(code, arg);
  const askWithClick = (code: number) => (arg = 0): void => {
    click();
    ask(code, arg);
  };

  /** Starts an activity by its name in `MODE`. */
  function startActivity(name: ModeName, arg = ANY): void {
    voice.stop();
    click();
    const req = name in REQ ? REQ[name as keyof typeof REQ] : undefined;
    if (req !== undefined) ask(req, arg);
  }

  return {
    startActivity,
    /** The next question, or the first activity when there is no question yet. */
    goOn(): void {
      const mode = cove.U[WORLD.mode];
      const isPlaying = mode !== MODE.title && mode !== MODE.home;
      startActivity(isPlaying ? NAMES[mode] : 'safari');
    },
    goHome(): void {
      voice.stop();
      effects.marimba(3, 0, 0.16);
      ask(REQ.home);
    },
    openStory(id: number): void {
      effects.marimba(5, 0, 0.16);
      ask(REQ.story, id);
    },
    stopTalking: (): void => voice.stop(),
    repeatQuestion: askWithClick(REQ.replay),
    tapHelpCharacter: (who = 0): void => ask(REQ.helpTap, who),
    tapMenuMascot(): void {
      effects.marimba(4, 0, 0.18);
      effects.marimba(6, 0.08, 0.2);
      voice.say({ kind: 'prompt', parts: [{ say: 'Hi! Tap any big picture to play!' }] });
    },

    // ---- answers --------------------------------------------------------------

    tapTile: (slot: number): void => requests.tapTile(slot),
    pickCard: (card: number): void => ask(REQ.huntPick, card),
    pickCrate: (crate: number): void => ask(REQ.cratePick, crate),
    hearSound: (place: number): void => ask(REQ.carClick, place),
    blendWord: (): void => ask(REQ.wavePlay),
    peekAgain: (): void => ask(REQ.peekAgain),
    pickCell: (cell: number): void => ask(REQ.podCell, cell),
    pickTray: (tray: number): void => ask(REQ.seesawPick, tray),
    stampHeart: (place: number): void => ask(REQ.heartStamp, place),
    tapStoryWord: (place: number): void => ask(REQ.storyWord, place),
    pickScene: (scene: number): void => ask(REQ.storyScene, scene),
    /** Says a word, or a number written in digits. */
    hear(text: string): void {
      const word = text.replace(/[.,!?]+$/, '');
      narrator.say('answer', [/^\d+$/.test(word) ? { number: Number(word) } : { word }], { caption: text });
    },

    // ---- things to play with ----------------------------------------------------

    hover: (place: number, target: string): void => effects.hoverTick(place, target),
    tapWater: (): void => effects.waterDrop(),
    tapFish: (fish: number): void => effects.bubblePop(fish),
    /** A critter says its name. An egg opens the word that hatches it. */
    tapCritter(critter: number, isHatched: boolean): void {
      if (isHatched) narrator.greet(critter);
      else askWithClick(REQ.words)(critter);
    },

    // ---- settings ---------------------------------------------------------------

    setDifficulty: askWithClick(REQ.diff),
    setMissingPlace: askWithClick(REQ.missPos),
    setReadingStage: askWithClick(REQ.stage),
    setMathSkill: askWithClick(REQ.mathSkill),
    setAgeGroup(group: number): void {
      effects.marimba(5, 0, 0.16);
      ask(REQ.preset, group);
    },
    resetProgress(): void {
      forgetProgress();
      ask(REQ.reset);
    },
    setSound: (name: ActionSwitchName, isOn: boolean): void => sound.setSwitch(name, isOn),
  };
}
