/** Lightweight assertion and test runner helpers shared across browser and DOM test suites. */

/** Throws an `Error` with `message` when `condition` is falsy; shared across Node and Chrome tests. */
export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Executes a single test case and always runs `teardown` afterward to isolate DOM/storage state. */
export async function runTest(
  name: string,
  body: () => void | Promise<void>,
  teardown?: () => void,
): Promise<void> {
  try {
    await body();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${name}: ${detail}`);
  } finally {
    teardown?.();
  }
}
