import type {
  Atmosphere,
  BeatNode,
  ChoiceDef,
  PauseNode,
  PuppetCue,
  StoryDef,
  TheaterSession,
} from "./types";

const WORRIED_VARIANTS = new Set(["milo", "kiki", "piku", "toto"]);
const DEFAULT_ATMOSPHERE: Atmosphere = "sunbeams";

export function puppetAssetPath(puppet: Pick<PuppetCue, "id" | "expr">): string {
  const useWorried = puppet.expr === "worried" && WORRIED_VARIANTS.has(puppet.id);
  const file = useWorried ? `${puppet.id}_worried` : puppet.id;
  return `./img/puppets/${file}.webp`;
}

export function puppetImageByName(name: string): string {
  return `./img/puppets/${name}.webp`;
}

export function propAssetPath(id: string): string {
  return `./img/props/${id}.webp`;
}

export function backdropAssetPath(id: string): string {
  return `./img/bg/${id}.webp`;
}

export function validateStory(story: StoryDef): string[] {
  const errors: string[] = [];
  if (!story.nodes[story.entry]) {
    errors.push(`${story.id}: missing entry node ${story.entry}`);
    return errors;
  }
  const reachable = new Set<string>();
  const queue = [story.entry];
  let reachedCurtain = false;
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    const node = story.nodes[id];
    if (!node) {
      errors.push(`${story.id}: missing referenced node ${id}`);
      continue;
    }
    if (node.kind === "curtain_call") {
      reachedCurtain = true;
    } else if (node.kind === "beat") {
      if (node.next) queue.push(node.next);
      if (node.rewind_to) queue.push(node.rewind_to);
      if (!node.next && !node.rewind_to) {
        errors.push(`${story.id}/${id}: beat has neither next nor rewind_to`);
      }
    } else if (node.kind === "pause") {
      let hasAdvance = false;
      for (const choice of node.choices) {
        if (choice.outcome === "tricky_rewind") {
          if (!choice.uhoh_node || !story.nodes[choice.uhoh_node]) {
            errors.push(`${story.id}/${id}/${choice.id}: invalid uhoh_node`);
          } else {
            queue.push(choice.uhoh_node);
          }
        } else if (choice.outcome === "hint_retry") {
          if (!choice.reply) {
            errors.push(`${story.id}/${id}/${choice.id}: hint_retry needs reply`);
          }
        } else if (!choice.next || !story.nodes[choice.next]) {
          errors.push(`${story.id}/${id}/${choice.id}: invalid next node`);
        } else {
          hasAdvance = true;
          queue.push(choice.next);
        }
      }
      if (!hasAdvance) {
        errors.push(`${story.id}/${id}: pause has no advancing choice`);
      }
    }
  }
  if (!reachedCurtain) {
    errors.push(`${story.id}: cannot reach any curtain_call node`);
  }
  return errors;
}

export function createSession(story: StoryDef): TheaterSession {
  const entry = story.nodes[story.entry];
  if (!entry || entry.kind !== "beat") {
    throw new Error(`Story ${story.id} must start with a beat node`);
  }
  return enterBeat(
    {
      story,
      phase: "beat",
      nodeId: story.entry,
      backdrop: entry.backdrop ?? story.preload.backdrops[0] ?? "bg_hillside",
      atmosphere: entry.atmosphere ?? DEFAULT_ATMOSPHERE,
      puppets: [],
      props: [],
      activeSpeaker: "barnaby",
      wordPop: null,
      curtainOpen: false,
      triedByPause: {},
      prePauseSnapshot: null,
      pendingNextNodeId: null,
      pendingRewindPauseId: null,
      pendingRewindPrompt: "",
      replyText: "",
      replyAudioKey: undefined,
      replyWasWise: false,
      beatSeq: 0,
    },
    story.entry,
    entry,
    false,
  );
}

export function enterNode(session: TheaterSession, nodeId: string): TheaterSession {
  const node = session.story.nodes[nodeId];
  if (!node) return session;
  if (node.kind === "beat") {
    return enterBeat(session, nodeId, node, Boolean(node.rewind_to) || session.phase === "uhoh");
  }
  if (node.kind === "pause") {
    return {
      ...session,
      phase: "pause",
      nodeId,
      activeSpeaker: "barnaby",
      wordPop: null,
      prePauseSnapshot: {
        backdrop: session.backdrop,
        atmosphere: session.atmosphere,
        puppets: session.puppets,
        props: session.props,
      },
      pendingNextNodeId: null,
      replyText: "",
      replyAudioKey: undefined,
      beatSeq: session.beatSeq + 1,
    };
  }
  return {
    ...session,
    phase: "curtain_call",
    nodeId,
    activeSpeaker: "barnaby",
    wordPop: null,
    puppets: session.puppets.map((p) => ({ ...p, expr: "happy", motion: "hop_happy" })),
    beatSeq: session.beatSeq + 1,
  };
}

export function advanceSession(session: TheaterSession): TheaterSession {
  if (
    (session.phase === "beat" || session.phase === "reply" || session.phase === "uhoh") &&
    session.pendingNextNodeId
  ) {
    return enterNode(session, session.pendingNextNodeId);
  }
  if (session.phase === "uhoh" && session.pendingRewindPauseId) {
    return {
      ...session,
      phase: "rewind",
      activeSpeaker: "barnaby",
      beatSeq: session.beatSeq + 1,
    };
  }
  return session;
}

export function pickChoice(
  session: TheaterSession,
  choiceId: string,
): { session: TheaterSession; choice: ChoiceDef } | null {
  const node = session.story.nodes[session.nodeId];
  if (!node || node.kind !== "pause") return null;
  const choice = node.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  const prevTried = session.triedByPause[session.nodeId] ?? [];
  const nextTried = prevTried.includes(choiceId) ? prevTried : [...prevTried, choiceId];
  const triedByPause = { ...session.triedByPause, [session.nodeId]: nextTried };
  if (choice.outcome === "tricky_rewind" && choice.uhoh_node) {
    const uhoh = session.story.nodes[choice.uhoh_node];
    if (uhoh && uhoh.kind === "beat") {
      return {
        choice,
        session: enterBeat({ ...session, triedByPause }, choice.uhoh_node, uhoh, true),
      };
    }
  }
  if (choice.outcome === "hint_retry") {
    return {
      choice,
      session: {
        ...session,
        triedByPause,
        replyText: choice.reply ?? "",
        replyAudioKey: choice.reply_audio_key,
        replyWasWise: false,
        beatSeq: session.beatSeq + 1,
      },
    };
  }
  return {
    choice,
    session: {
      ...session,
      phase: "reply",
      triedByPause,
      activeSpeaker: "barnaby",
      replyText: choice.reply ?? "",
      replyAudioKey: choice.reply_audio_key,
      replyWasWise: choice.outcome === "wise",
      pendingNextNodeId: choice.next ?? null,
      beatSeq: session.beatSeq + 1,
    },
  };
}

export function completeRewind(session: TheaterSession): TheaterSession {
  const pauseId = session.pendingRewindPauseId;
  if (!pauseId) return session;
  const pauseNode = session.story.nodes[pauseId] as PauseNode | undefined;
  if (!pauseNode || pauseNode.kind !== "pause") return session;
  const snap = session.prePauseSnapshot;
  return {
    ...session,
    phase: "pause",
    nodeId: pauseId,
    backdrop: snap?.backdrop ?? session.backdrop,
    atmosphere: snap?.atmosphere ?? session.atmosphere,
    puppets: snap?.puppets ?? session.puppets,
    props: snap?.props ?? session.props,
    activeSpeaker: "barnaby",
    wordPop: null,
    pendingRewindPauseId: null,
    pendingRewindPrompt: "",
    replyText: "",
    beatSeq: session.beatSeq + 1,
  };
}

export function storyProgress(session: TheaterSession): { current: number; total: number } {
  const keys = Object.keys(session.story.nodes).filter((id) => {
    const node = session.story.nodes[id];
    return !id.includes("_uhoh_") && !(node.kind === "beat" && node.rewind_to);
  });
  const idx = keys.indexOf(mainNodeIdForProgress(session));
  return { current: idx < 0 ? keys.length : idx + 1, total: keys.length };
}

function enterBeat(
  session: TheaterSession,
  nodeId: string,
  node: BeatNode,
  isUhOh: boolean,
): TheaterSession {
  return {
    ...session,
    phase: isUhOh ? "uhoh" : "beat",
    nodeId,
    backdrop: node.backdrop ?? session.backdrop,
    atmosphere: node.atmosphere ?? session.atmosphere,
    puppets: node.stage.puppets,
    props: node.stage.props ?? session.props,
    activeSpeaker: node.speaker,
    wordPop: node.word_pop ?? null,
    curtainOpen: true,
    pendingNextNodeId: node.next ?? null,
    pendingRewindPauseId: node.rewind_to ?? null,
    pendingRewindPrompt: node.rewind_prompt ?? "",
    replyText: "",
    replyAudioKey: undefined,
    beatSeq: session.beatSeq + 1,
  };
}

function mainNodeIdForProgress(session: TheaterSession): string {
  if (session.pendingRewindPauseId) return session.pendingRewindPauseId;
  let cursor = session.nodeId;
  for (let hops = 0; hops < 6; hops++) {
    const node = session.story.nodes[cursor];
    if (!node || node.kind !== "beat") return cursor;
    if (node.rewind_to) return node.rewind_to;
    if (!cursor.includes("_uhoh_") || !node.next) return cursor;
    cursor = node.next;
  }
  return session.nodeId;
}
