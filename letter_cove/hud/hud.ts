/** Everything on the page around the stage: the board, the trays, the buttons, and the settings. */
import { type CoveState, MODE, type ModeName } from '../shared/bridge.ts';
import { STORY_PROBLEMS } from '../shared/stories.ts';
import { Board } from './board.ts';
import { type NewsItem, flyStar, showNews } from './celebrations.ts';
import { byId, setContent } from './page.ts';
import { ParentCheck } from './parent_check.ts';
import { listenForPresses } from './presses.ts';
import { showPrompt } from './prompt.ts';
import { levelButtons, showSettings } from './settings.ts';
import { StoryPage, showStoryList } from './story.ts';
import { type HudSwitchName, type SoundSwitchName, Switches } from './switches.ts';
import { showTrays, wiggleCard, wiggleCrate } from './trays.ts';

const CAPTION_MS = 4500;
const CRITTERS = 18;
const NAMES = Object.fromEntries(Object.entries(MODE).map(([name, mode]) => [mode, name])) as Record<number, ModeName>;

export interface HudGameActions {
  startActivity: (name: ModeName, arg?: number) => void;
  goHome: () => void;
  openStory: (id: number) => void;
  stopTalking: () => void;
  repeatQuestion: () => void;
  tapMenuMascot: () => void;
  pickCard: (card: number) => void;
  pickCrate: (crate: number) => void;
  hearSound: (place: number) => void;
  blendWord: () => void;
  peekAgain: () => void;
  pickCell: (cell: number) => void;
  pickTray: (tray: number) => void;
  stampHeart: (place: number) => void;
  tapStoryWord: (place: number) => void;
  pickScene: (scene: number) => void;
  hear: (text: string) => void;
  hover: (place: number, target: string) => void;
  setDifficulty: (diff: number) => void;
  setMissingPlace: (place: number) => void;
  setReadingStage: (stage: number) => void;
  setMathSkill: (skill: number) => void;
  setAgeGroup: (group: number) => void;
  resetProgress: () => void;
  setSound: (name: SoundSwitchName, isOn: boolean) => void;
}

export class Hud {
  private state: CoveState | null = null;
  private captionTimer: ReturnType<typeof setTimeout> | undefined;
  board: Board;
  story: StoryPage;
  private parentCheck: ParentCheck;
  private switches: Switches;

  /** `game` holds what the buttons ask of the game, and `sounds` which sounds are on. */
  constructor(game: HudGameActions, sounds: Record<SoundSwitchName, boolean>) {
    this.board = new Board();
    this.story = new StoryPage();
    this.parentCheck = new ParentCheck();
    this.switches = new Switches(sounds, game.setSound);
    setContent(byId('stage-override-bar'), levelButtons(8, 'setReadingStage', 'stageOverride'));
    setContent(byId('math-override-bar'), levelButtons(10, 'setMathSkill', 'mathOverride'));

    const allActions: Record<string, (arg: never) => void> = {
      ...(game as unknown as Record<string, (arg: never) => void>),
      ...(this.pageActions(game) as unknown as Record<string, (arg: never) => void>),
    };
    listenForPresses(allActions, game.hover);

    for (const overlay of document.querySelectorAll<HTMLElement>('.modal-overlay')) {
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) overlay.hidden = true;
      });
    }
    byId('cover').addEventListener('click', (event) => {
      if (event.target === byId('cover') && document.body.classList.contains('playing')) this.closeMenu();
    });
    document.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') this.closeDialogs();
    });
  }

  /** What buttons do on the page itself, some of them before they ask the game. */
  private pageActions(game: HudGameActions) {
    return {
      openMenu: () => {
        game.stopTalking();
        this.openMenu();
      },
      closeMenu: () => this.closeMenu(),
      startActivity: (name: ModeName) => {
        this.closeMenu();
        game.startActivity(name);
      },
      goHome: () => {
        this.closeMenu();
        game.goHome();
      },
      hearStoryWord: (place: number) => {
        if (!this.state) return;
        this.story.markWord(place);
        game.hear(STORY_PROBLEMS[this.state.storyCoveId].lines.flat()[place]);
      },
      openStories: () => this.openStories(),
      openStory: (id: number) => {
        this.closeDialogs();
        game.openStory(id);
      },
      openSettings: () => this.openSettings(),
      answerParentCheck: (answer: number) => {
        if (this.parentCheck.check(answer)) this.openSettings();
      },
      closeDialogs: () => this.closeDialogs(),
      toggleSwitch: (name: HudSwitchName) => this.switches.toggle(name),
      askToReset: () => {
        byId('reset-confirm-row').hidden = false;
      },
      cancelReset: () => {
        byId('reset-confirm-row').hidden = true;
      },
      resetProgress: () => {
        this.closeDialogs();
        game.resetProgress();
      },
    };
  }

  // ---- what the game shows ----------------------------------------------------

  /** Shows the state that `readState` returns. */
  show(state: CoveState): void {
    this.state = state;
    const { mode, biome, hatched } = state;
    const name = NAMES[mode];
    document.body.classList.toggle('playing', mode !== MODE.title);
    document.body.dataset.mode = name;
    document.body.dataset.biome = String(biome);

    byId('archive-btn').classList.toggle('show', mode === MODE.home);
    byId('streak-val').textContent = String(state.streak);
    byId('streak-pill').setAttribute('aria-label', `Stars earned: ${state.streak}`);
    byId('menu-critters-lbl').textContent = `My Critters (${hatched}/${CRITTERS})`;

    showPrompt(state);
    showTrays(state);
    this.board.show(state);
    this.story.show(state);
    showSettings(state);
    this.markChoices(name);
  }

  /** Buttons with `data-setting` look pressed when the setting has their value. */
  private markChoices(activity: ModeName): void {
    const settings: Record<string, unknown> = { ...this.state, activity };
    for (const button of document.querySelectorAll<HTMLElement>('[data-setting]')) {
      const { setting, value } = button.dataset;
      if (setting) button.setAttribute('aria-pressed', String(String(settings[setting]) === value));
    }
  }

  setTalking(isTalking: boolean): void {
    byId('picture-bubble').classList.toggle('talking', isTalking);
  }

  /** Shows what is being said. An empty text removes the caption. */
  setCaption(text: string): void {
    const caption = byId('caption');
    clearTimeout(this.captionTimer);
    const isShown = text !== '' && this.switches.isOn.captions;
    caption.classList.toggle('show', isShown);
    caption.textContent = isShown ? text : '';
    this.captionTimer = setTimeout(() => caption.classList.remove('show'), CAPTION_MS);
  }

  wiggleCard(card: number): void {
    wiggleCard(card);
  }

  wiggleCrate(crate: number): void {
    wiggleCrate(crate);
  }

  showNews(news: NewsItem): void {
    showNews(news);
  }

  flyStar(from: [number, number], options: { isBig: boolean; onArrive: () => void }): void {
    void flyStar(from, options);
  }

  // ---- menus and dialogs --------------------------------------------------------

  openMenu(): void {
    document.body.classList.add('menu-open');
  }

  closeMenu(): void {
    document.body.classList.remove('menu-open');
  }

  openStories(): void {
    if (this.state) showStoryList(this.state);
    byId('archive-drawer-overlay').hidden = false;
    byId('archive-close').focus();
  }

  openSettings(): void {
    this.closeDialogs();
    byId('reset-confirm-row').hidden = true;
    byId('parent-drawer-overlay').hidden = false;
    byId('parent-close').focus();
  }

  closeDialogs(): void {
    for (const overlay of document.querySelectorAll<HTMLElement>('.modal-overlay')) overlay.hidden = true;
  }
}
