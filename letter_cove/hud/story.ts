/** The open book: stories to read, small math stories, and the list of stories already read. */
import { type CoveState, MODE, PHASE } from '../shared/bridge.ts';
import { scenePicture } from '../shared/pictures.ts';
import { STORIES, STORY_PROBLEMS, wordsToSpot } from '../shared/stories.ts';
import { lettersOnly } from '../shared/words.ts';
import { animate, byId, hasBit, setContent, setShown } from './page.ts';

export class StoryPage {
  private state: CoveState | null = null;
  /** The word that was read last. */
  private spokenPlace = -1;

  show(state: CoveState): void {
    if (this.state?.mode !== state.mode || this.state.round !== state.round) this.spokenPlace = -1;
    this.state = state;
    const isMathStory = state.mode === MODE.storyCove && state.storyCovePhase > 0;
    const isShown = state.mode === MODE.story || isMathStory;
    const page = byId('story-banner');
    setShown(page, isShown);
    page.classList.toggle('is-reading', !isMathStory && state.storyPass > 0);
    if (isShown) setContent(page, isMathStory ? mathStory(state, this.spokenPlace) : story(state, this.spokenPlace));
  }

  markWord(place: number): void {
    this.spokenPlace = place;
    if (this.state) this.show(this.state);
  }

  pulseWord(place: number): void {
    animate(document.querySelector(`[data-testid="story-word-${place}"]`), 'pulse-soft', 450);
  }

  wiggleScene(scene: number): void {
    animate(document.querySelector(`[data-testid="story-scene-${scene}"]`), 'wiggle', 800);
  }
}

function story({ storyId, storyPass, storyTargetMask, storyFoundMask, phase }: CoveState, spokenPlace: number): string {
  const entry = STORIES[storyId];
  const { title, lines, scenes, correctScene } = entry;
  const flatWords = lines.flat();
  const targetWords = wordsToSpot(entry, storyTargetMask);
  const isReading = storyPass > 0;
  const isSolved = phase === PHASE.cheer || phase === PHASE.hatch;

  const targetChips = targetWords.map((target) => {
    let total = 0;
    let found = 0;
    for (let i = 0; i < flatWords.length; i++) {
      if (!hasBit(storyTargetMask, i)) continue;
      if (lettersOnly(flatWords[i]) !== target) continue;
      total++;
      if (hasBit(storyFoundMask, i)) found++;
    }
    const isDone = total > 0 && found === total;
    return `<button type="button" class="story-target-chip ${isDone ? 'is-done' : ''}" data-action="hear" data-value="${target}"
      data-testid="story-target-${target}" aria-label="Hear target word ${target}">${isDone ? '\u2713' : '\u2764'} ${target}</button>`;
  }).join('');

  const text = wordRows(lines, (word, place) => {
    const isFound = hasBit(storyTargetMask & storyFoundMask, place);
    return `<button type="button" class="story-pill ${isFound ? 'target-spotted' : ''} ${place === spokenPlace ? 'active-decode' : ''}"
      data-action="tapStoryWord" data-value="${place}" data-testid="story-word-${place}">${word}</button>`;
  });
  const pictures = scenes.map(({ picture, label }, i) => `
    <button type="button" class="story-scene-card ${isSolved && i === correctScene ? 'correct' : ''}" data-action="pickScene" data-value="${i}"
      data-testid="story-scene-${i}" aria-label="Scene option ${i + 1}: ${label}"><img src="${scenePicture(picture)}" alt=""></button>`);

  return `
    <div class="story-head-bar">
      <span class="story-title-badge">\u{1F4D6} ${title}</span>
      ${isReading
        ? '<span class="story-pass-badge">Pick the picture!</span>'
        : `<div class="story-targets" role="group" aria-label="Words to spot"><span class="story-find-label">Tap every</span>${targetChips}</div>`}
    </div>
    ${text}
    ${isReading ? `<div class="story-scenes-row" role="group" aria-label="Choose the matching picture">${pictures.join('')}</div>` : ''}`;
}

function mathStory({ storyCoveId }: CoveState, spokenPlace: number): string {
  const { lines, question } = STORY_PROBLEMS[storyCoveId];
  const text = wordRows(lines, (word, place) => `
    <button type="button" class="story-pill ${place === spokenPlace ? 'active-decode' : ''}" data-action="hearStoryWord" data-value="${place}"
      data-testid="cove-word-${place}">${word}</button>`);
  return `
    ${text}
    <div class="cove-question-pill" data-testid="cove-question">${question} <span class="answer-gap">[?]</span></div>`;
}

/** Draws each line of words with `drawWord(word, place)`. Places count on from line to line. */
function wordRows(lines: readonly string[][], drawWord: (word: string, place: number) => string): string {
  let place = 0;
  const rows = lines.map((words) => `<div class="story-words-wrap">${words.map((word) => drawWord(word, place++)).join('')}</div>`);
  return `<div class="story-lines">${rows.join('')}</div>`;
}

export function showStoryList({ unlockedPages }: Pick<CoveState, 'unlockedPages'>): void {
  setContent(byId('archive-list'), STORIES.map(({ title, stage }, id) => {
    const isRead = hasBit(unlockedPages, id);
    return `<div class="archive-item ${isRead ? 'unlocked' : 'locked'}" data-testid="archive-item-${id}">
      <div class="archive-info">
        <div class="archive-title">${isRead ? '\u2B50' : '\u{1F512}'} ${title}</div>
        <div class="archive-meta">${isRead ? 'Unlocked \u00B7 Ready to read!' : `Locked \u00B7 Stage ${stage} \u00B7 Complete in Village Theater`}</div>
      </div>
      <button type="button" class="archive-read-btn" data-action="openStory" data-value="${id}" data-testid="archive-read-${id}">${isRead ? 'Read Again' : 'Read'}</button>
    </div>`;
  }).join(''));
}
