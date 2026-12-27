/** What the grown-up settings show: progress, and how well each skill is known. */
import type { CoveState } from '../shared/bridge.ts';
import { byId, countBits, setContent } from './page.ts';

const READING_STAGES = [
  '0 · Oral Lagoon', '1 · s a t p i n', '2 · o m d g c k', '3 · e u r h b f l', '4 · j v w x y z qu', '5 · Digraphs',
  '6 · Blends', '7 · Fluency',
];
const MATH_SKILLS = [
  '0 · Subitize 1-5', '1 · 10-Frames', '2 · Compare Qty', '3 · Bonds to 5', '4 · Bonds to 10', '5 · Subtract & 0',
  '6 · Patterns', '7 · Skip 2/5/10', '8 · Teens 11-20', '9 · Story Cove',
];
/** A badge for each number of good answers. */
const BADGES = ['Seed \u{1F331}', 'Sprout \u{1F33F}', 'Sprout \u{1F33F}', 'Bloom \u{1F338}', 'Star \u2B50'];
const badge = (score: number): string => BADGES[Math.min(score, BADGES.length - 1)];
const DIFFICULTY_NAMES = ['Easy', 'Medium', 'Hard'];

export function showSettings(state: CoveState): void {
  setContent(byId('harbor-stats'), [
    `Stars: ${state.streak}`,
    `Critters: ${state.hatched}/18`,
    `Books: ${countBits(state.unlockedPages)}/8`,
  ].map((text) => `<span class="harbor-stat-chip">${text}</span>`).join(''));

  // After several mistakes, the rules ask easier questions for a while.
  setContent(byId('eff-diff-note'), state.effDiff === state.diff ? '' : `Easier for now: ${DIFFICULTY_NAMES[state.effDiff]}`);

  setContent(byId('reading-mastery-list'), skillRows(READING_STAGES, state.stage, (i) => (
    Math.max(state.stageAudio[i], state.stageEncode[i], state.stageDecode[i]))));
  setContent(byId('math-mastery-list'), skillRows(MATH_SKILLS, state.mathSkill, (i) => state.mathMastery[i]));
}

const skillRows = (names: readonly string[], current: number, scoreOf: (i: number) => number): string => names.map((name, i) => `
  <div class="mastery-row ${i === current ? 'active' : ''}"><span>${name}</span><span class="mastery-badge">${badge(scoreOf(i))}</span></div>`).join('');

/** Buttons to choose one of `count` levels, or to let the game choose. */
export function levelButtons(count: number, action: string, setting: string): string {
  const button = (value: number, label: string): string => `<button type="button" class="harbor-chip" data-action="${action}" data-value="${value}" data-setting="${setting}"
    data-testid="${setting}-${label.toLowerCase()}">${label}</button>`;
  return button(255, 'Auto') + Array.from({ length: count }, (_, i) => button(i, `${i}`)).join('');
}
