import { getCurrentWindow } from "@tauri-apps/api/window";
import { api } from "./api";
import { NavHistory } from "./navHistory";
import { renderAppDetail } from "./pages/appDetail";
import { renderApps } from "./pages/apps";
import type { PageRender } from "./pages/page";
import { applyMotion, applyTheme, renderSettings } from "./pages/settings";
import { currentRoute, navigate, startRouter, type Page, type Route } from "./router";
import { stopScroll, wireSmoothScroll } from "./smoothScroll";
import { load, state } from "./state";

const PAGES: Record<Page, PageRender> = { apps: renderApps, settings: renderSettings, app: renderAppDetail };
const button = (id: string) => document.getElementById(id) as HTMLButtonElement;

let cleanup: void | (() => void);
const history = new NavHistory();

function show(route: Route): void {
  cleanup?.();
  stopScroll();
  const content = document.getElementById("content")!;
  content.replaceChildren();
  content.scrollTop = 0;
  // First, so a page that moves on to another one leaves the pages in order.
  history.visit(route);
  cleanup = PAGES[route.page](content, route);
  const nav = route.page === "app" ? "apps" : route.page;
  document.querySelectorAll<HTMLElement>(".nav-item").forEach((a) => a.classList.toggle("selected", a.dataset.page === nav));
  button("back").disabled = !history.canGoBack;
  button("forward").disabled = !history.canGoForward;
}

function wireChrome(): void {
  const win = getCurrentWindow();
  button("win-min").addEventListener("click", () => win.minimize());
  button("win-close").addEventListener("click", () => win.close());
  const go = (r: Route | undefined) => r && navigate(r);
  button("back").addEventListener("click", () => go(history.back()));
  button("forward").addEventListener("click", () => go(history.forward()));
  document.getElementById("search")!.addEventListener("input", () => {
    if (currentRoute().page !== "apps") navigate({ page: "apps" });
  });
  wireSmoothScroll(document.getElementById("content")!);
  // Something may have been installed or removed meanwhile. While WAM uninstalls, it looks by itself.
  window.addEventListener("focus", () => state.jobs.size === 0 && load());
}

async function matchWindows(): Promise<void> {
  const accent = await api.accentColor();
  if (accent) document.documentElement.style.setProperty("--accent", accent);
  document.body.classList.toggle("solid", await api.solidBackground());
}

applyTheme();
applyMotion();
void matchWindows();
wireChrome();
startRouter(show);
void load();
