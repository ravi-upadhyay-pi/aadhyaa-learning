/** Drawings that appear in more than one place, or change while the game runs. */
const icon = (content: string, size = 48): string => `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${content}</svg>`;

export const ICONS = {
  magnifier: icon('<g fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="21" cy="21" r="13" fill="#fffdf6" stroke="#1f9a92" stroke-width="4"/><path d="M30.5 30.5l11 11" stroke="#8a5329" stroke-width="5.5"/><path d="M21 12.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#ffc23d" stroke="#b5700f" stroke-width="1.6"/></g>'),
  heart: icon('<path d="M24 40S8 29 8 18a9 9 0 0 1 16-5.5A9 9 0 0 1 40 18c0 11-16 22-16 22z" fill="#e23c6c" stroke="#5b3a22" stroke-width="2.4" stroke-linejoin="round"/>'),
  book: icon('<path d="M6 12c6-3 13-2 18 2 5-4 12-5 18-2v24c-6-3-13-2-18 2-5-4-12-5-18-2z" fill="#fff6e3" stroke="#5b3a22" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 14v24" stroke="#5b3a22" stroke-width="2.2"/>'),
  star: icon('<path d="M24 5l5.8 11.8 13 1.9-9.4 9.1 2.2 12.9L24 34.6l-11.6 6.1 2.2-12.9-9.4-9.1 13-1.9z" fill="#ffc23d" stroke="#b5700f" stroke-width="2.2" stroke-linejoin="round"/>'),
  rocket: icon('<path d="M24 6c8 6 10 16 10 25H14c0-9 2-19 10-25z" fill="#fff6e3" stroke="#5b3a22" stroke-width="2.2"/><path d="M14 25l-6 7h6M34 25l6 7h-6" fill="#e8503a" stroke="#5b3a22" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="20" r="4.5" fill="#1f9a92" stroke="#5b3a22" stroke-width="1.8"/><path d="M19 31l5 10 5-10" fill="#ffc23d" stroke="#b5700f" stroke-width="1.8" stroke-linejoin="round"/>'),
  dino: icon('<path d="M15 36v-8c0-9 5-16 13-16 5 0 9 3 9 7 0 4-3 6-7 6h-4v11z" fill="#59b86c" stroke="#265b33" stroke-width="2.2" stroke-linejoin="round"/><circle cx="31" cy="17" r="1.8" fill="#265b33"/><path d="M14 36h20" stroke="#8a5329" stroke-width="3" stroke-linecap="round"/>'),
  pattern: icon('<circle cx="12" cy="24" r="6" fill="#e8503a" stroke="#5b3a22" stroke-width="2"/><rect x="20" y="18" width="12" height="12" rx="3" fill="#1f9a92" stroke="#5b3a22" stroke-width="2"/><circle cx="40" cy="24" r="5" fill="#ffc23d" stroke="#5b3a22" stroke-width="2"/>'),
  ear: icon('<g fill="none" stroke="#14716b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15a6 6 0 1 1 12 0c0 4-4 5-4 8a3 3 0 0 1-5.5 1.5"/><path d="M15.5 14.5a2.5 2.5 0 1 1 5 0c0 2-2.5 2.5-2.5 4.5"/></g>', 36),
  whistle: icon('<g fill="none" stroke="#fffaf0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16c4-3 7 3 11 0s7 3 11 0"/><path d="M5 21c4-3 7 3 11 0s7 3 11 0"/><path d="M8 10h10l3-4v8l-3-4H8z" fill="#fffaf0"/></g>', 28),
  foundStar: icon('<path d="M12 2.4l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 16.96l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93z" fill="#fffaf0" stroke="#b5700f" stroke-width="1.4" stroke-linejoin="round"/>', 24),
  speaker: icon('<g fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.6v4.8h3.4L12 18.2V5.8L7.4 9.6z" fill="#fffaf0"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/></g>', 24),
} as const;

/** The stars in a counting frame. The two halves of each row of ten have their own color. */
const starGem = (fill: string, stroke: string): string => `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 3.2l4.4 9 9.9 1.4-7.2 7 1.7 9.9L18 25.8l-8.8 4.7 1.7-9.9-7.2-7 9.9-1.4z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
export const CORAL_STAR = starGem('#ff7648', '#a63112');
export const GOLD_STAR = starGem('#ffd247', '#b5700f');
