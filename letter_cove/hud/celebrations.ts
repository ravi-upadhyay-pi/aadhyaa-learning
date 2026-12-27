/** Things that pass over the page: the star for a right answer and news about a critter. */
import { animate, byId } from './page.ts';

const STAR_FLIGHT_MS = 650;
const NEWS_MS = 3200;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 16.96l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93z" stroke="#b5700f" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export interface NewsItem {
  icon: string;
  title: string;
  subtitle: string;
}

/** Sends a celebratory star rising in an arc on a right answer. Answers without help earn a big one. */
export async function flyStar([startX, startY]: [number, number], { isBig, onArrive }: { isBig: boolean; onArrive: () => void }): Promise<void> {
  const endX = window.innerWidth * 0.5;
  const endY = Math.max(48, startY - 220);
  const topX = (startX + endX) / 2 + (startX < endX ? -40 : 40);
  const topY = Math.min(startY, endY) - 90;

  const star = document.createElement('div');
  star.className = `flying-star ${isBig ? 'big' : ''}`;
  star.innerHTML = STAR;
  document.body.append(star);
  const path = Array.from({ length: 21 }, (_, i) => {
    const progress = i / 20;
    const t = 1 - (1 - progress) ** 3;
    const along = (start: number, top: number, end: number): number => (1 - t) ** 2 * start + 2 * (1 - t) * t * top + t * t * end;
    const size = 0.9 + 0.4 * Math.sin(progress * Math.PI);
    const opacity = progress > 0.78 ? (1 - progress) / 0.22 : 1;
    return {
      transform: `translate(${along(startX, topX, endX)}px, ${along(startY, topY, endY)}px) scale(${size}) rotate(${i * 11}deg)`,
      opacity,
    };
  });
  await star.animate(path, STAR_FLIGHT_MS).finished;
  star.remove();
  onArrive();
}

export function showNews({ icon, title, subtitle }: NewsItem): void {
  byId('milestone-ico').textContent = icon;
  byId('milestone-title').textContent = title;
  byId('milestone-sub').textContent = subtitle;
  animate(byId('milestone-card'), 'show', NEWS_MS);
}
