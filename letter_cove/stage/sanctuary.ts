/** The meadow where the critters live. A card for each one is an egg until its word is spelled. */
import type { CoveState } from '../shared/bridge.ts';
import { wordPicture } from '../shared/pictures.ts';
import { CRITTER_WORDS } from '../shared/words.ts';
import type { Particles } from './particles.ts';
import type { SceneState, StageActions } from './worlds.ts';

export class Sanctuary {
  private layer: HTMLElement;
  private scene: SceneState;
  private drawn = '';

  constructor(
    layer: HTMLElement,
    scene: SceneState,
    { particles, actions }: { particles: Particles; actions: Pick<StageActions, 'tapCritter'> },
  ) {
    this.layer = layer;
    this.scene = scene;
    let downAt: { card: HTMLButtonElement; pointerId: number; x: number; y: number } | null = null;
    const activate = (card: HTMLButtonElement, fromPointer = false): void => {
      if (fromPointer) card.dataset.tappedAt = String(performance.now());
      const isHatched = card.classList.contains('unlocked');
      if (isHatched) {
        const box = card.getBoundingClientRect();
        particles.star(box.x + box.width / 2, box.y + box.height * 0.35, 10);
        card.classList.remove('hop');
        void card.offsetWidth;
        card.classList.add('hop');
      }
      actions.tapCritter(Number(card.dataset.critter), isHatched);
      card.blur();
    };
    layer.addEventListener('pointerdown', (event) => {
      if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const card = (event.target as Element | null)?.closest<HTMLButtonElement>('.s25-critter-card');
      if (!card) return;
      downAt = { card, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    });
    layer.addEventListener('pointerup', (event) => {
      if (!downAt || event.pointerId !== downAt.pointerId) return;
      const { card, x, y } = downAt;
      downAt = null;
      if (card.isConnected && Math.hypot(event.clientX - x, event.clientY - y) <= 24) {
        activate(card, true);
      }
    });
    layer.addEventListener('click', (event) => {
      const card = (event.target as Element | null)?.closest<HTMLButtonElement>('.s25-critter-card');
      if (!card) return;
      const last = Number(card.dataset.tappedAt || 0);
      if (event.detail > 0 && last && performance.now() - last < 500) return;
      activate(card);
    });
  }

  update({ unlocked }: Pick<CoveState, 'unlocked'>): void {
    this.layer.hidden = this.scene.world !== 'sanctuary';
    const looks = unlocked.join();
    if (this.layer.hidden || looks === this.drawn) return;
    this.drawn = looks;
    const cards = CRITTER_WORDS.map((word, i) => drawCard(word, i, unlocked[i] === 1));
    this.layer.innerHTML = `<div class="s25-sanctuary-grid">${cards.join('')}</div>`;
  }
}

const drawCard = (word: string, i: number, isHatched: boolean): string => `
  <button type="button" class="s25-critter-card ${isHatched ? 'unlocked' : 'locked'}" data-critter="${i}" data-testid="sanctuary-critter-${word}"
    aria-label="${isHatched ? `${word} \u2014 tap to hear` : `Hatch ${word}`}">
    <span class="s25-critter-nest">
      <img src="${wordPicture(word)}" alt="" draggable="false">
      ${isHatched ? '<span class="s25-critter-star" aria-hidden="true">&#9733;</span>' : '<span class="s25-critter-egg" aria-hidden="true">?</span>'}
    </span>
    <span class="s25-critter-label">${isHatched ? word : 'Spell!'}</span>
  </button>`;
