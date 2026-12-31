/** The things that picture patterns are made of. */
export interface ValleyItem {
  name: string;
  svg: string;
}

const VALLEY_ITEMS: readonly ValleyItem[] = [
  {
    name: 'Fern',
    svg: '<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 32V6" stroke="#1d6f33" stroke-width="2.4" stroke-linecap="round"/><path d="M18 7c-5 1-8 5-9 9 4-1 7-3 9-6 2 3 5 5 9 6-1-4-4-8-9-9z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 14c-6 1-10 5-11 9 4-1 8-3 11-6 3 3 7 5 11 6-1-4-5-8-11-9z" fill="#3fc463" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 21c-5 1-9 4-10 8 4-1 7-2 10-5 3 3 6 4 10 5-1-4-5-7-10-8z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  },
  {
    name: 'Egg',
    svg: '<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4c-6.5 0-11 8.5-11 16.5C7 27.8 11.8 32 18 32s11-4.2 11-11.5C29 12.5 24.5 4 18 4z" fill="#52C4B8" stroke="#1e756c" stroke-width="1.8"/><circle cx="14" cy="14" r="2.1" fill="#fffdf5" opacity=".9"/><circle cx="21.5" cy="17" r="2.6" fill="#1e756c" opacity=".55"/><circle cx="15" cy="24" r="2.3" fill="#fffdf5" opacity=".85"/><circle cx="22" cy="25" r="1.6" fill="#1e756c" opacity=".5"/></svg>',
  },
  {
    name: 'Amber',
    svg: '<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,4 30,13 25,31 11,31 6,13" fill="#F59E0B" stroke="#9e5a04" stroke-width="1.8" stroke-linejoin="round"/><polygon points="18,4 24,14 18,31 12,14" fill="#ffd257" opacity=".72"/><polyline points="6,13 12,14 24,14 30,13" fill="none" stroke="#fff6d6" stroke-width="1.3"/></svg>',
  },
  {
    name: 'Shell',
    svg: '<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 6c7.5 0 13 5.4 13 12.2C31 25.4 25.2 31 17.8 31 10.6 31 5 25.6 5 19c0-5.4 4.2-9.6 9.5-9.6 4.4 0 7.7 3.2 7.7 7.4 0 3.4-2.5 6-5.8 6-2.8 0-4.8-2-4.8-4.5" fill="#F06578" stroke="#9e2a3c" stroke-width="1.8" stroke-linecap="round"/><path d="M18 11c4.5 0 8 3.2 8 7.2 0 4.2-3.4 7.5-7.8 7.5" fill="none" stroke="#ffe1e6" stroke-width="1.8" stroke-linecap="round"/></svg>',
  },
  {
    name: 'Berry',
    svg: '<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 5c1 2.2 3.2 3.8 5.6 4-1.5 2-2.2 3.2-5.6 3.2S13.9 11 12.4 9c2.4-.2 4.6-1.8 5.6-4z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><circle cx="18" cy="21" r="10.5" fill="#8B5CF6" stroke="#4f29a8" stroke-width="1.8"/><path d="M18 14.5l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#ffe680" stroke="#a6680a" stroke-width="1" stroke-linejoin="round"/></svg>',
  },
];

/** Each round starts at a different item, given by `theme`. */
export const valleyItem = (theme: number, value: number): ValleyItem => VALLEY_ITEMS[(theme + value) % VALLEY_ITEMS.length];
