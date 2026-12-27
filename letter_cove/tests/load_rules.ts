// Runs the real rules inside a Node test.
import { readFile } from 'node:fs/promises';
import { type Cove, loadCove } from '../shared/bridge.ts';

globalThis.fetch = async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === 'string' || input instanceof URL ? input : input.url;
  return new Response(await readFile(new URL(url, new URL('.', import.meta.url))));
};

export async function startRules(seed = 7): Promise<Cove> {
  const cove = await loadCove();
  cove.init(seed);
  return cove;
}
