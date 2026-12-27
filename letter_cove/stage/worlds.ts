/** What each world looks like, and where things stand in it. Places go from 0 to 1 across the stage. */
import { MODE, type StageLayout } from '../shared/bridge.ts';

export type WorldName = 'reef' | 'city' | 'village' | 'moon' | 'dino' | 'sanctuary';

const image = (world: string, name: string): string => `./img/stage_${world}/${name}.webp`;
export const DINO_IMAGE = image('dino', 'prop_baby_dino');
export const BOOK_IMAGE = image('village', 'prop_open_storybook');
export const FISH_IMAGE = image('reef', 'prop_clownfish');
export const CORAL_IMAGES: readonly [string, string] = [image('reef', 'fg_coral_left'), image('reef', 'fg_coral_right')];

const RAFT = { image: image('reef', 'prop_log_raft'), aspect: 420 / 256 };
const VILLAGE_TRAY_SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 236"><ellipse cx="210" cy="196" rx="188" ry="30" fill="#70401a" opacity=".28"/><path d="M36 92c0-18 16-32 36-32h276c20 0 36 14 36 32l-18 82c-5 20-22 32-44 32H98c-22 0-39-12-44-32z" fill="#c78342" stroke="#6c3c16" stroke-width="10" stroke-linejoin="round"/><rect x="30" y="54" width="360" height="58" rx="28" fill="#e9b26f" stroke="#6c3c16" stroke-width="9"/><rect x="64" y="68" width="292" height="32" rx="16" fill="#fff5df" stroke="#d39652" stroke-width="5"/><circle cx="72" cy="144" r="10" fill="#f7d399"/><circle cx="348" cy="144" r="10" fill="#f7d399"/></svg>')}`;
const EARTH = '48, 30, 14';

export const WORLD_NUM: Record<WorldName, number> = { reef: 0, city: 1, village: 2, moon: 3, dino: 4, sanctuary: 5 };

export interface HeroSpec {
  image: string;
  aspect: number;
  bob: { height: number; speed: number };
  rock: { degrees: number; speed: number; start: number };
  shadow: { color: string; drop: number };
}

export interface CarrierSpec {
  image: string;
  aspect: number;
  bob: { height: number; speed: number };
  shadow: string | null;
}

export interface WorldSpec {
  background: string;
  hero: HeroSpec;
  carrier: CarrierSpec | null;
}

export interface SceneState {
  world: WorldName;
  mode: number;
  isMenu: boolean;
  time: number;
  width: number;
  height: number;
  scale: number;
  shift: { x: number; y: number };
  layout?: StageLayout;
}

export interface StageActions {
  tapHelpCharacter: (who?: number) => void;
  tapWater: () => void;
  tapFish: (fish: number) => void;
  tapTile: (slot: number) => void;
  hover: (place: number, target: string) => void;
  tapCritter: (critter: number, isHatched: boolean) => void;
}

/**
 * Appearance and motion properties for each world; coordinates come from Blood layout.
 */
export const WORLDS: Record<WorldName, WorldSpec> = {
  reef: {
    background: image('reef', 'bg_coral_reef'),
    hero: {
      image: image('reef', 'hero_barnaby_sub'),
      aspect: 720 / 515,
      bob: { height: 4.5, speed: 1.95 },
      rock: { degrees: 1.7, speed: 1.45, start: 0.8 },
      shadow: { color: '9, 60, 82', drop: 0.44 },
    },
    carrier: { ...RAFT, bob: { height: 4, speed: 2.15 }, shadow: '11, 66, 82' },
  },
  city: {
    background: image('city', 'bg_toy_city'),
    hero: {
      image: image('city', 'hero_barnaby_train'),
      aspect: 881 / 662,
      bob: { height: 1.8, speed: 5.5 },
      rock: { degrees: 0.9, speed: 1.8, start: 0 },
      shadow: { color: EARTH, drop: 0.44 },
    },
    carrier: {
      image: image('city', 'prop_train_flatcar'), aspect: 1016 / 421, bob: { height: 1.4, speed: 2.8 }, shadow: EARTH,
    },
  },
  village: {
    background: image('village', 'bg_storybook_village'),
    hero: {
      image: image('village', 'hero_barnaby_village'),
      aspect: 599 / 842,
      bob: { height: 2.2, speed: 1.95 },
      rock: { degrees: 0.9, speed: 1.8, start: 0 },
      shadow: { color: EARTH, drop: 0.46 },
    },
    carrier: { image: VILLAGE_TRAY_SVG, aspect: 420 / 236, bob: { height: 1.2, speed: 2.4 }, shadow: EARTH },
  },
  moon: {
    background: image('moon', 'bg_moonbase'),
    hero: {
      image: image('moon', 'hero_barnaby_rover'),
      aspect: 872 / 860,
      bob: { height: 5.2, speed: 1.95 },
      rock: { degrees: 1.8, speed: 1.3, start: 0 },
      shadow: { color: '26, 22, 58', drop: 0.44 },
    },
    carrier: { image: image('moon', 'prop_hover_pad'), aspect: 775 / 481, bob: { height: 5, speed: 2.4 }, shadow: null },
  },
  dino: {
    background: image('dino', 'bg_dino_valley'),
    hero: {
      image: image('dino', 'hero_barnaby_jeep'),
      aspect: 806 / 772,
      bob: { height: 2.2, speed: 1.95 },
      rock: { degrees: 0.9, speed: 1.8, start: 0 },
      shadow: { color: EARTH, drop: 0.44 },
    },
    carrier: { image: image('dino', 'prop_dino_wagon'), aspect: 814 / 503, bob: { height: 1.4, speed: 2.8 }, shadow: EARTH },
  },
  sanctuary: {
    background: image('sanctuary', 'bg_sanctuary'),
    hero: {
      image: image('village', 'hero_barnaby_village'),
      aspect: 599 / 842,
      bob: { height: 2.2, speed: 1.95 },
      rock: { degrees: 0.9, speed: 1.8, start: 0 },
      shadow: { color: EARTH, drop: 0.46 },
    },
    carrier: null,
  },
};

export const heroFor = (world: WorldName): HeroSpec => WORLDS[world].hero;

const WORLD_OF_MODE: Record<number, WorldName> = {
  [MODE.title]: 'reef',
  [MODE.safari]: 'reef',
  [MODE.hunt]: 'reef',
  [MODE.words]: 'city',
  [MODE.missing]: 'city',
  [MODE.decode]: 'village',
  [MODE.heart]: 'village',
  [MODE.story]: 'village',
  [MODE.stargrid]: 'moon',
  [MODE.rocket]: 'moon',
  [MODE.dino]: 'dino',
  [MODE.pattern]: 'dino',
  [MODE.storyCove]: 'dino',
  [MODE.home]: 'sanctuary',
};
export const worldOf = (mode: number): WorldName => WORLD_OF_MODE[mode] ?? 'reef';
/** Behind the menu there is only the backdrop. */
export const isMenu = (mode: number): boolean => mode === MODE.title;
