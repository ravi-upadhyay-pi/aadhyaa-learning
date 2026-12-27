import { render } from "solid-js/web";
import { TheaterApp } from "./App";

const root = document.getElementById("root");
if (root) {
  render(() => <TheaterApp />, root);
}
