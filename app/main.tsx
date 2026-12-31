import { render } from "@solidjs/web";
import { App } from "./App";

// Mount the unified Aadhyaa's World root app into index.html's `#app` container.
const root = document.getElementById("app");
if (root) render(() => <App />, root);
