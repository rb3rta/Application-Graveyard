export type Page = "apps" | "settings" | "app";
export type Route = { page: Page; param?: string };

export function parseHash(hash: string): Route {
  const [page, param] = hash.replace(/^#\/?/, "").split("/");
  if (page === "app" && param) return { page, param: decodeURIComponent(param) };
  return { page: page === "settings" ? "settings" : "apps" };
}

export function toHash(r: Route): string {
  return r.param === undefined ? `#/${r.page}` : `#/${r.page}/${encodeURIComponent(r.param)}`;
}

export function currentRoute(): Route {
  return parseHash(window.location.hash);
}

export function navigate(r: Route): void {
  window.location.hash = toHash(r);
}

/** Calls `show` with the page to show, now and at every change. */
export function startRouter(show: (r: Route) => void): void {
  window.addEventListener("hashchange", () => show(currentRoute()));
  show(currentRoute());
}
