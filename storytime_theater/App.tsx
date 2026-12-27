import "./styles/theater.css";
import { Show, createEffect, createSignal, onSettled, type Component } from "solid-js";
import { TheaterAudio } from "./audio/sound";
import { ChoiceTray } from "./components/ChoiceTray";
import { CurtainCall } from "./components/CurtainCall";
import { HomeIcon, NextArrowIcon, SpeakerIcon } from "./components/Icons";
import { RewindCrank } from "./components/RewindCrank";
import { Stage } from "./components/Stage";
import { StoryShelf } from "./components/StoryShelf";
import {
  advanceSession,
  backdropAssetPath,
  completeRewind,
  createSession,
  pickChoice,
  propAssetPath,
  puppetImageByName,
  storyProgress,
} from "./model/engine";
import { loadPrefs, savePrefs } from "./model/storage";
import type {
  BeatNode,
  CatalogStory,
  ChoiceDef,
  CurtainCallNode,
  PauseNode,
  StoryCatalog,
  StoryDef,
  TheaterSession,
  WordLang,
  WordPopDef,
} from "./model/types";

export interface TheaterAppProps {
  initialCatalog?: StoryCatalog;
  initialStory?: StoryDef;
  audio?: TheaterAudio;
}

const LANG_ORDER: WordLang[] = ["en", "both", "kn"];

function preloadStoryImages(story: StoryDef): void {
  if (typeof Image === "undefined") return;
  const urls = [
    ...story.preload.backdrops.map(backdropAssetPath),
    ...story.preload.puppets.map(puppetImageByName),
    ...story.preload.props.map(propAssetPath),
  ];
  for (const url of urls) {
    const img = new Image();
    img.src = url;
  }
}

export const TheaterApp: Component<TheaterAppProps> = (props) => {
  const audio = props.audio ?? new TheaterAudio();
  const [prefs, setPrefs] = createSignal(loadPrefs());
  const [catalog, setCatalog] = createSignal<StoryCatalog | null>(props.initialCatalog ?? null);
  const [session, setSession] = createSignal<TheaterSession | null>(
    props.initialStory ? createSession(props.initialStory) : null,
  );
  const [highlightedChoice, setHighlightedChoice] = createSignal<string | null>(null);
  const [loadingStoryId, setLoadingStoryId] = createSignal<string | null>(null);

  let cascadeToken = 0;
  let autoTimer: number | null = null;

  const clearTimers = (): void => {
    cascadeToken++;
    setHighlightedChoice(null);
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
  };

  createEffect(
    () => prefs(),
    (next) => {
      audio.setEnabled(next.sound);
      savePrefs(next);
    },
  );

  onSettled(() => {
    if (!props.audio) void audio.loadManifest();
    if (!catalog()) {
      fetch("./stories/catalog.json")
        .then((r) => r.json() as Promise<StoryCatalog>)
        .then((data) => {
          setCatalog(data);
          const params = new URLSearchParams(window.location.search);
          const langParam = params.get("lang");
          if (langParam === "kn" || langParam === "both" || langParam === "en") {
            setPrefs((p) => ({ ...p, wordLang: langParam }));
          }
          const storyParam = params.get("story");
          if (storyParam) {
            const match = data.stories.find((s) => s.id === storyParam);
            if (match) void openStory(match);
          }
        })
        .catch(() => {});
    }
    const onKey = (event: KeyboardEvent): void => {
      const cur = session();
      if (!cur) return;
      if (event.key === "Escape") {
        goToShelf();
      } else if (event.key === "r" || event.key === "R") {
        replayCurrentVoice();
      } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowRight") {
        if (cur.phase === "beat" || cur.phase === "reply" || cur.phase === "uhoh") {
          event.preventDefault();
          handleNext();
        }
      } else if (cur.phase === "pause" && ["1", "2", "3"].includes(event.key)) {
        const node = cur.story.nodes[cur.nodeId] as PauseNode | undefined;
        const choice = node?.choices[Number(event.key) - 1];
        if (choice) handlePickChoice(choice);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimers();
      audio.stopSpeech();
      window.removeEventListener("keydown", onKey);
    };
  });

  const speakNode = (cur: TheaterSession): void => {
    clearTimers();
    const myCascade = ++cascadeToken;
    const node = cur.story.nodes[cur.nodeId];
    if (!node) return;

    if (cur.phase === "beat" || cur.phase === "uhoh") {
      const beat = node as BeatNode;
      if (beat.transition === "curtain_open") audio.playFoley("curtainSwoosh");
      else if (beat.sfx) audio.playFoley(beat.sfx);
      audio.speak({
        text: beat.text,
        speaker: beat.speaker,
        audioKey: beat.audio_key,
        onDone: () => {
          if (cascadeToken !== myCascade) return;
          if (cur.phase === "uhoh") {
            autoTimer = window.setTimeout(() => {
              if (cascadeToken !== myCascade) return;
              const latest = session();
              if (latest && latest.phase === "uhoh") {
                const next = advanceSession(latest);
                setSession(next);
                speakNode(next);
              }
            }, 520);
          }
        },
      });
      return;
    }

    if (cur.phase === "pause") {
      const pause = node as PauseNode;
      audio.speak({
        text: pause.prompt,
        speaker: "barnaby",
        audioKey: pause.audio_key,
        onDone: () => {
          if (cascadeToken !== myCascade) return;
          readChoiceCascade(pause.choices, 0, myCascade);
        },
      });
      return;
    }

    if (cur.phase === "reply") {
      audio.playFoley(cur.replyWasWise ? "chimeWarm" : "puppetHop");
      audio.speak({
        text: cur.replyText,
        speaker: "barnaby",
        audioKey: cur.replyAudioKey,
        onDone: () => {
          if (cascadeToken !== myCascade) return;
          autoTimer = window.setTimeout(() => {
            if (cascadeToken !== myCascade) return;
            const latest = session();
            if (latest && latest.phase === "reply") handleNext();
          }, 550);
        },
      });
      return;
    }

    if (cur.phase === "rewind") {
      audio.speak({
        text:
          cur.pendingRewindPrompt ||
          "Hmm, did that help? Tap our cardboard rewind crank to spin back and try a wiser path!",
        speaker: "barnaby",
        audioKey: "shared/crank_prompt",
      });
      return;
    }

    if (cur.phase === "curtain_call") {
      const cc = node as CurtainCallNode;
      audio.playFoley(cc.sfx ?? "applauseClap");
      setPrefs((p) => ({ ...p, stars: { ...p.stars, [cur.story.id]: true } }));
      audio.speak({
        text: cc.takeaway_rhyme,
        speaker: "barnaby",
        audioKey: cc.audio_key,
      });
    }
  };

  const readChoiceCascade = (choices: ChoiceDef[], index: number, myCascade: number): void => {
    if (cascadeToken !== myCascade || index >= choices.length) {
      setHighlightedChoice(null);
      return;
    }
    const choice = choices[index];
    setHighlightedChoice(choice.id);
    audio.speak({
      text: choice.spoken,
      speaker: "barnaby",
      onDone: () => {
        if (cascadeToken !== myCascade) return;
        autoTimer = window.setTimeout(() => readChoiceCascade(choices, index + 1, myCascade), 220);
      },
    });
  };

  const openStory = async (item: CatalogStory): Promise<void> => {
    if (loadingStoryId()) return;
    setLoadingStoryId(item.id);
    clearTimers();
    audio.stopSpeech();
    try {
      const resp = await fetch(`./stories/${item.id}.json`);
      const story = (await resp.json()) as StoryDef;
      preloadStoryImages(story);
      const next = createSession(story);
      setSession(next);
      speakNode(next);
    } finally {
      setLoadingStoryId(null);
    }
  };

  const goToShelf = (): void => {
    clearTimers();
    audio.stopSpeech();
    audio.playFoley("curtainSwoosh");
    setSession(null);
  };

  const handleNext = (): void => {
    const cur = session();
    if (!cur) return;
    clearTimers();
    audio.stopSpeech();
    const next = advanceSession(cur);
    setSession(next);
    speakNode(next);
  };

  const handlePickChoice = (choice: ChoiceDef): void => {
    const cur = session();
    if (!cur || cur.phase !== "pause") return;
    clearTimers();
    audio.stopSpeech();
    const res = pickChoice(cur, choice.id);
    if (!res) return;
    setSession(res.session);
    if (res.choice.outcome === "hint_retry") {
      audio.playFoley("softBonk");
      audio.speak({
        text: res.choice.reply ?? "",
        speaker: "barnaby",
        audioKey: res.choice.reply_audio_key,
      });
      return;
    }
    speakNode(res.session);
  };

  const handleHearChoice = (choice: ChoiceDef): void => {
    clearTimers();
    setHighlightedChoice(choice.id);
    audio.playFoley("puppetHop");
    audio.speak({
      text: choice.spoken,
      speaker: "barnaby",
      onDone: () => setHighlightedChoice((cur) => (cur === choice.id ? null : cur)),
    });
  };

  const handleRewindComplete = (): void => {
    const cur = session();
    if (!cur) return;
    const next = completeRewind(cur);
    setSession(next);
    speakNode(next);
  };

  const handleTapPuppet = (puppetId: string): void => {
    audio.playFoley("puppetHop");
    const line = catalog()?.puppet_reactions[puppetId] ?? "Hi Aadhyaa!";
    audio.speak({ text: line, speaker: puppetId });
  };

  const handleTapWordPop = (pop: WordPopDef): void => {
    audio.playFoley("starCollect");
    const useKn = prefs().wordLang === "kn" && Boolean(pop.kn);
    audio.speak({
      text: useKn ? pop.kn! : pop.text,
      speaker: "barnaby",
      audioKey: useKn ? pop.audio_kn : pop.audio_en,
      lang: useKn ? "kn-IN" : "en-US",
    });
  };

  const replayCurrentVoice = (): void => {
    const cur = session();
    if (!cur) return;
    speakNode(cur);
  };

  const replayStory = (): void => {
    const cur = session();
    if (!cur) return;
    const fresh = createSession(cur.story);
    setSession(fresh);
    speakNode(fresh);
  };

  const currentPause = (): PauseNode | null => {
    const cur = session();
    if (!cur || cur.phase !== "pause") return null;
    const node = cur.story.nodes[cur.nodeId];
    return node?.kind === "pause" ? node : null;
  };

  const showNextArrow = (): boolean => {
    const cur = session();
    return Boolean(cur && (cur.phase === "beat" || cur.phase === "reply" || cur.phase === "uhoh"));
  };

  return (
    <div class="th-app-root">
      <Show
        when={session()}
        fallback={
          <StoryShelf
            stories={catalog()?.stories ?? []}
            stars={prefs().stars}
            sound={prefs().sound}
            wordLang={prefs().wordLang}
            onPickStory={(story) => void openStory(story)}
            onToggleSound={() => setPrefs((p) => ({ ...p, sound: !p.sound }))}
            onCycleWordLang={() =>
              setPrefs((p) => ({
                ...p,
                wordLang: LANG_ORDER[(LANG_ORDER.indexOf(p.wordLang) + 1) % LANG_ORDER.length],
              }))
            }
            onTapBarnaby={() => {
              audio.playFoley("puppetHop");
              audio.speak({
                text: "Welcome to Storytime Theater, Aadhyaa! Tap any storybook to open the curtains!",
                speaker: "barnaby",
              });
            }}
          />
        }
      >
        {(cur) => {
          const progress = () => storyProgress(cur());
          return (
            <div class="th-play-page" data-testid="theater-play">
              <div class="th-play-hud">
                <button
                  type="button"
                  class="th-icon-btn"
                  data-testid="home-btn"
                  aria-label="Back to Story Shelf"
                  onClick={goToShelf}
                >
                  <HomeIcon />
                </button>
                <div class="th-progress-dots" aria-hidden="true">
                  <div
                    class="th-progress-fill"
                    style={{ width: `${Math.round((progress().current / progress().total) * 100)}%` }}
                  />
                </div>
                <button
                  type="button"
                  class="th-icon-btn"
                  data-testid="replay-voice-btn"
                  aria-label="Hear again"
                  onClick={replayCurrentVoice}
                >
                  <SpeakerIcon />
                </button>
              </div>

              <div class="th-stage-wrap">
                <Stage
                  backdrop={cur().backdrop}
                  puppets={cur().puppets}
                  propsList={cur().props}
                  activeSpeaker={cur().activeSpeaker}
                  curtainOpen={cur().curtainOpen}
                  phase={cur().phase}
                  wordPop={cur().wordPop}
                  wordLang={prefs().wordLang}
                  beatSeq={cur().beatSeq}
                  onTapPuppet={handleTapPuppet}
                  onTapBarnaby={replayCurrentVoice}
                  onTapWordPop={handleTapWordPop}
                />

                <Show when={currentPause()}>
                  {(pause) => (
                    <ChoiceTray
                      choices={pause().choices}
                      triedIds={cur().triedByPause[cur().nodeId] ?? []}
                      highlightedId={highlightedChoice()}
                      onPick={handlePickChoice}
                      onHearChoice={handleHearChoice}
                    />
                  )}
                </Show>

                <Show when={cur().phase === "rewind"}>
                  <RewindCrank
                    onSpinStart={() => audio.playFoley("crankRewind")}
                    onSpinDone={handleRewindComplete}
                  />
                </Show>

                <Show when={cur().phase === "curtain_call"}>
                  <CurtainCall onReplay={replayStory} onShelf={goToShelf} />
                </Show>

                <Show when={showNextArrow()}>
                  <button
                    type="button"
                    class="th-next-btn"
                    data-testid="next-btn"
                    aria-label="Next part of story"
                    onClick={handleNext}
                  >
                    <NextArrowIcon />
                  </button>
                </Show>
              </div>
            </div>
          );
        }}
      </Show>
    </div>
  );
};
