/** Compact picture thought-bubble for the 3 picture-dependent modes. Tapping replays the word or sound. */
import { type CoveState, DIFF, MODE, PHASE } from '../shared/bridge.ts';
import { wordPicture } from '../shared/pictures.ts';
import { LETTERS } from '../shared/tiles.ts';
import { ANCHORS, WORD_BANK } from '../shared/words.ts';
import { byId, setShown } from './page.ts';

function pictureWord({ mode, target, word, phase, effDiff }: CoveState): string | null {
  if (mode === MODE.safari) return ANCHORS[LETTERS[target]];
  if (mode === MODE.words) {
    if (phase !== PHASE.play || effDiff === DIFF.hard) return null;
    return WORD_BANK[word];
  }
  if (mode === MODE.missing && phase === PHASE.play) return WORD_BANK[word];
  return null;
}

export function showPrompt(state: CoveState): void {
  const bubble = byId('picture-bubble');
  const word = pictureWord(state);
  setShown(bubble, Boolean(word));
  if (!word) return;
  bubble.setAttribute('aria-label', `Hear ${word} again`);
  byId<HTMLImageElement>('picture').src = wordPicture(word);
}
