/** Clean query-param URL routing for Home, Storytime stories, and Letter Cove activities. */
import { ACTIVITY_BY_ID, type ActivityId } from "@aadhyaa/letter_cove_ui";
import type { WordLang } from "@aadhyaa/storytime_ui";

export type AppRoute =
  | { view: "home" }
  | { view: "story"; storyId: string }
  | { view: "activity"; activityId: ActivityId };

export interface ParsedUrlState {
  route: AppRoute;
  lang?: WordLang;
}

/** Parses `?story=<id>`, `?activity=<id>`, and `?lang=<en|both|kn>` from a URL query string. */
export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search);
  const rawLang = params.get("lang");
  const lang: WordLang | undefined =
    rawLang === "en" || rawLang === "both" || rawLang === "kn" ? rawLang : undefined;
  const storyId = params.get("story")?.trim();
  if (storyId) return { route: { view: "story", storyId }, lang };
  const activityId = params.get("activity")?.trim();
  if (activityId && activityId in ACTIVITY_BY_ID) {
    return { route: { view: "activity", activityId: activityId as ActivityId }, lang };
  }
  return { route: { view: "home" }, lang };
}

/** Builds a clean relative URL reflecting `route`, stripping startup-only `lang` while keeping unrelated params. */
export function routeToRelativeUrl(route: AppRoute, pathname: string, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("story");
  params.delete("activity");
  params.delete("lang");
  if (route.view === "story") params.set("story", route.storyId);
  else if (route.view === "activity") params.set("activity", route.activityId);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Pushes `route` to browser history when running in an HTTP/HTTPS browsing context. */
export function pushRoute(route: AppRoute): void {
  if (typeof window === "undefined" || typeof window.history?.pushState !== "function") return;
  const nextUrl = routeToRelativeUrl(route, window.location.pathname, window.location.search);
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) return;
  try {
    window.history.pushState(null, "", nextUrl);
  } catch {
    // Ignore history restrictions in sandboxed/opaque origins.
  }
}
