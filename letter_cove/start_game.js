// Starts the real game inside a browser test.

export const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

// Anything the page reports as wrong, including missing files, fails the test.
export const problems = [];
const reportError = console.error;
console.error = (...args) => {
  problems.push(args.map((arg) => arg?.stack ?? String(arg)).join(' '));
  reportError(...args);
};
addEventListener('unhandledrejection', (event) => problems.push(String(event.reason)));
addEventListener(
  'error',
  (event) => problems.push(event.message ?? `could not load ${event.target.src}`),
  true,
);
const fetchFile = window.fetch;
window.fetch = async (...args) => {
  const response = await fetchFile(...args);
  if (!response.ok) problems.push(`${response.url}: HTTP ${response.status}`);
  return response;
};

export async function waitFor(what, condition) {
  const deadline = performance.now() + 20_000;
  while (!condition()) {
    check(performance.now() < deadline, `timed out waiting for ${what}: ${problems.join('; ')}`);
    await new Promise((done) => setTimeout(done, 20));
  }
}

// The server sends the type that browsers need to compile WebAssembly while it downloads.
const wasm = await fetch('/cove.wasm');
check(wasm.headers.get('Content-Type') === 'application/wasm', 'cove.wasm has the wrong type');
const { instance } = await WebAssembly.instantiateStreaming(wasm);
check(typeof instance.exports.cove_step === 'function', 'cove.wasm does not export cove_step');

// Use the game's own page around this test, then start the game as its script would.
const page = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
check(page.querySelector('script[src="./app.mjs"]'), 'index.html does not load app.mjs');
for (const script of page.querySelectorAll('script')) script.remove();
document.head.append(...page.head.childNodes);
document.body.className = page.body.className;
document.body.replaceChildren(...page.body.childNodes);
await import('./main.js');
await waitFor('the game to start', () => window.letterCove?.ready);

export const game = window.letterCove;

/** Presses an element the way a finger does. */
export function press(element) {
  for (const type of ['pointerdown', 'pointerup']) {
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true }));
  }
  element.click();
}
