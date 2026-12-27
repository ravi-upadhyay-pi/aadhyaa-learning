import { render } from "@solidjs/web";
import { LetterCoveApp } from "@aadhyaa/letter_cove_ui";

const root = document.getElementById("app");
if (root) {
  render(() => <LetterCoveApp />, root);
}
