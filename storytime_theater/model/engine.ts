import { inferClouds, inferTimeOfDay } from "./stageDiff";
import type {
  Atmosphere,
  BeatNode,
  ChoiceDef,
  PuppetCue,
  StoryAssets,
  StoryDef,
  StoryNode,
  TheaterSession,
} from "./types";

export const DEFAULT_STORY_ASSET_BASE = "./stories";

const WORRIED_VARIANTS = new Set(["milo", "kiki", "piku", "toto"]);
const DEFAULT_ATMOSPHERE: Atmosphere = "sunbeams";

export function storyAsset(rel: string, base = DEFAULT_STORY_ASSET_BASE): string {
  const cleanBase = base.replace(/\/+$/, "") || ".";
  return `${cleanBase}/${rel.replace(/^\/+/, "")}`;
}

export function puppetAssetName(puppet: Pick<PuppetCue, "id" | "expr">): string {
  return puppet.expr === "worried" && WORRIED_VARIANTS.has(puppet.id)
    ? `${puppet.id}_worried`
    : puppet.id;
}

export function puppetAssetPath(
  puppet: Pick<PuppetCue, "id" | "expr">,
  base = DEFAULT_STORY_ASSET_BASE,
): string {
  return puppetImageByName(puppetAssetName(puppet), base);
}

export function puppetImageByName(name: string, base = DEFAULT_STORY_ASSET_BASE): string {
  return storyAsset(`img/puppets/${name}.webp`, base);
}

export function propAssetPath(id: string, base = DEFAULT_STORY_ASSET_BASE): string {
  return storyAsset(`img/props/${id}.webp`, base);
}

export function backdropAssetPath(id: string, base = DEFAULT_STORY_ASSET_BASE): string {
  return storyAsset(`img/bg/${id}.webp`, base);
}

/** Collects all unique backdrops, puppets, and props referenced by a story's nodes and optional preload list. */
export function collectStoryAssets(story: StoryDef): StoryAssets {
  const backdrops = new Set<string>(story.preload?.backdrops ?? []);
  const puppets = new Set<string>(story.preload?.puppets ?? []);
  const props = new Set<string>(story.preload?.props ?? []);
  for (const node of Object.values(story.nodes)) {
    if (node.kind === "beat") {
      if (node.backdrop) backdrops.add(node.backdrop);
      for (const puppet of node.stage.puppets) puppets.add(puppetAssetName(puppet));
      for (const prop of node.stage.props ?? []) props.add(prop.id);
    } else if (node.kind === "pause") {
      for (const choice of node.choices) {
        if (choice.art.puppet) puppets.add(choice.art.puppet);
        if (choice.art.prop) props.add(choice.art.prop);
      }
    }
  }
  return { backdrops: [...backdrops], puppets: [...puppets], props: [...props] };
}

/** Validates story graph structure, duplicate actor/prop IDs, choice targets, and curtain-call reachability. */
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
      const seenPuppets = new Set<string>();
      for (const puppet of node.stage.puppets) {
        if (seenPuppets.has(puppet.id)) {
          errors.push(`${story.id}/${id}: duplicate puppet id ${puppet.id}`);
        }
        seenPuppets.add(puppet.id);
      }
      const seenProps = new Set<string>();
      for (const prop of node.stage.props ?? []) {
        if (seenProps.has(prop.id)) {
          errors.push(`${story.id}/${id}: duplicate prop id ${prop.id}`);
        }
        seenProps.add(prop.id);
      }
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
          if (!choice.reply) errors.push(`${story.id}/${id}/${choice.id}: hint_retry needs reply`);
        } else if (!choice.next || !story.nodes[choice.next]) {
          errors.push(`${story.id}/${id}/${choice.id}: invalid next node`);
        } else {
          hasAdvance = true;
          queue.push(choice.next);
        }
      }
      if (!hasAdvance) errors.push(`${story.id}/${id}: pause has no advancing choice`);
    }
  }
  if (!reachedCurtain) errors.push(`${story.id}: cannot reach any curtain_call node`);
  return errors;
}

/** Creates a fresh session at `story.entry` with inferred initial sky lighting and cloud mood. */
export function createSession(story: StoryDef): TheaterSession {
  const entry = story.nodes[story.entry];
  if (!entry || entry.kind !== "beat") {
    throw new Error(`Story ${story.id} must start with a beat node`);
  }
  const backdrop = entry.backdrop ?? story.preload?.backdrops[0] ?? "bg_hillside";
  const atmosphere = entry.atmosphere ?? DEFAULT_ATMOSPHERE;
  const timeOfDay = inferTimeOfDay(backdrop, atmosphere, entry.time_of_day);
  const clouds = inferClouds(backdrop, atmosphere, timeOfDay, entry.clouds);
  return {
    story,
    phase: "beat",
    nodeId: story.entry,
    node: entry,
    backdrop,
    atmosphere,
    timeOfDay,
    clouds,
    puppets: entry.stage.puppets,
    props: entry.stage.props ?? [],
    activeSpeaker: entry.speaker,
    wordPop: entry.word_pop ?? null,
    triedByPause: {},
    prePauseSnapshot: null,
    pendingNextNodeId: entry.next ?? null,
  };
}

export function enterNode(session: TheaterSession, nodeId: string): TheaterSession {
  const node = session.story.nodes[nodeId];
  if (!node) return session;
  if (node.kind === "beat") {
    const isUhOh =
      node.branch === "uhoh" || Boolean(node.rewind_to) || session.phase === "uhoh";
    return enterBeat(session, nodeId, node, isUhOh);
  }
  if (node.kind === "pause") {
    return {
      ...baseFields(session),
      phase: "pause",
      nodeId,
      node,
      activeSpeaker: "barnaby",
      wordPop: null,
      prePauseSnapshot: {
        backdrop: session.backdrop,
        atmosphere: session.atmosphere,
        timeOfDay: session.timeOfDay,
        clouds: session.clouds,
        puppets: session.puppets,
        props: session.props,
      },
    };
  }
  return {
    ...baseFields(session),
    phase: "curtain_call",
    nodeId,
    node,
    activeSpeaker: "barnaby",
    wordPop: null,
    puppets: session.puppets.map((puppet) => ({
      ...puppet,
      expr: "happy",
      motion: "hop_happy",
    })),
  };
}

/** Advances playback to the next node, or transitions to Rewind after an uh-oh branch finishes. */
export function advanceSession(session: TheaterSession): TheaterSession {
  if (
    (session.phase === "beat" || session.phase === "reply" || session.phase === "uhoh") &&
    session.pendingNextNodeId
  ) {
    return enterNode(session, session.pendingNextNodeId);
  }
  if (session.phase === "uhoh" && session.pendingRewindPauseId) {
    return {
      ...baseFields(session),
      phase: "rewind",
      activeSpeaker: "barnaby",
      pendingRewindPauseId: session.pendingRewindPauseId,
      pendingRewindPrompt: session.pendingRewindPrompt,
    };
  }
  return session;
}

/** Handles a Pause choice tap: routes tricky picks to uh-oh detours, hints to retries, or replies forward. */
export function pickChoice(
  session: TheaterSession,
  choiceId: string,
): { session: TheaterSession; choice: ChoiceDef } | null {
  if (session.phase !== "pause") return null;
  const choice = session.node.choices.find((candidate) => candidate.id === choiceId);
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
    return { choice, session: { ...session, triedByPause } };
  }
  return {
    choice,
    session: {
      ...baseFields(session),
      phase: "reply",
      node: session.node,
      triedByPause,
      activeSpeaker: "barnaby",
      replyText: choice.reply ?? "",
      replyAudioKey: choice.reply_audio_key,
      replyWasWise: choice.outcome === "wise",
      pendingNextNodeId: choice.next ?? null,
    },
  };
}

/** Restores the pre-pause stage snapshot after the child spins the Rewind Crank. */
export function completeRewind(session: TheaterSession): TheaterSession {
  if (session.phase !== "rewind") return session;
  const pauseId = session.pendingRewindPauseId;
  const pauseNode = session.story.nodes[pauseId];
  if (!pauseNode || pauseNode.kind !== "pause") return session;
  const snap = session.prePauseSnapshot;
  return {
    ...baseFields(session),
    phase: "pause",
    nodeId: pauseId,
    node: pauseNode,
    backdrop: snap?.backdrop ?? session.backdrop,
    atmosphere: snap?.atmosphere ?? session.atmosphere,
    timeOfDay: snap?.timeOfDay ?? session.timeOfDay,
    clouds: snap?.clouds ?? session.clouds,
    puppets: snap?.puppets ?? session.puppets,
    props: snap?.props ?? session.props,
    activeSpeaker: "barnaby",
    wordPop: null,
  };
}

/** Computes main-path story progress structurally by walking non-uh-oh graph edges. */
export function storyProgress(session: TheaterSession): { current: number; total: number } {
  const keys = mainPathNodeIds(session.story);
  const idx = keys.indexOf(mainNodeIdForProgress(session));
  return { current: idx < 0 ? keys.length : idx + 1, total: keys.length };
}

function baseFields(session: TheaterSession) {
  return {
    story: session.story,
    nodeId: session.nodeId,
    backdrop: session.backdrop,
    atmosphere: session.atmosphere,
    timeOfDay: session.timeOfDay,
    clouds: session.clouds,
    puppets: session.puppets,
    props: session.props,
    activeSpeaker: session.activeSpeaker,
    wordPop: session.wordPop,
    triedByPause: session.triedByPause,
    prePauseSnapshot: session.prePauseSnapshot,
  };
}

function enterBeat(
  session: TheaterSession,
  nodeId: string,
  node: BeatNode,
  isUhOh: boolean,
): TheaterSession {
  const backdrop = node.backdrop ?? session.backdrop;
  const atmosphere = node.atmosphere ?? session.atmosphere;
  const sceneChanged =
    node.backdrop !== undefined || node.atmosphere !== undefined || node.time_of_day !== undefined;
  const timeOfDay =
    node.time_of_day ?? (sceneChanged ? inferTimeOfDay(backdrop, atmosphere) : session.timeOfDay);
  const clouds =
    node.clouds ?? (sceneChanged ? inferClouds(backdrop, atmosphere, timeOfDay) : session.clouds);
  const shared = {
    ...baseFields(session),
    nodeId,
    node,
    backdrop,
    atmosphere,
    timeOfDay,
    clouds,
    puppets: node.stage.puppets,
    props: node.stage.props ?? session.props,
    activeSpeaker: node.speaker,
    wordPop: node.word_pop ?? null,
    pendingNextNodeId: node.next ?? null,
  };
  if (isUhOh) {
    return {
      ...shared,
      phase: "uhoh",
      pendingRewindPauseId: node.rewind_to ?? null,
      pendingRewindPrompt: node.rewind_prompt ?? "",
    };
  }
  return { ...shared, phase: "beat" };
}

function mainPathNodeIds(story: StoryDef): string[] {
  const ordered: string[] = [];
  const visited = new Set<string>();
  const queue = [story.entry];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    const node = story.nodes[id];
    if (!node) continue;
    if (node.kind === "beat" && (node.branch === "uhoh" || node.rewind_to)) continue;
    visited.add(id);
    ordered.push(id);
    if (node.kind === "beat" && node.next) {
      queue.push(node.next);
    } else if (node.kind === "pause") {
      for (const choice of node.choices) {
        if (choice.outcome !== "tricky_rewind" && choice.next) queue.push(choice.next);
      }
    }
  }
  return ordered;
}

function mainNodeIdForProgress(session: TheaterSession): string {
  if (session.phase === "rewind") return session.pendingRewindPauseId;
  if (session.phase !== "uhoh") return session.nodeId;
  if (session.pendingRewindPauseId) return session.pendingRewindPauseId;
  const visited = new Set<string>();
  let cursor: string | undefined = session.nodeId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const node: StoryNode | undefined = session.story.nodes[cursor];
    if (!node || node.kind !== "beat") return cursor;
    if (node.rewind_to) return node.rewind_to;
    cursor = node.next;
  }
  return session.nodeId;
}
