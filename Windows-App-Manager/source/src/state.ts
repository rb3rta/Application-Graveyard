import { api, type App, type Outcome } from "./api";
import { errText } from "./pages/page";

/** What is installed, and what is being uninstalled. Pages draw themselves again on "wam:change". */
export const state = {
  apps: [] as App[],
  loaded: false,
  /** Why the list, or the Store's part of it, couldn't be read. */
  error: null as string | null,
  /** Apps waiting for their turn, and the one whose uninstaller is open. */
  jobs: new Map<string, "waiting" | "running">(),
  /** Why an app is still there after the last try. */
  problems: new Map<string, string>(),
};

const changed = () => window.dispatchEvent(new CustomEvent("wam:change"));

let loading: Promise<void> | null = null;

export function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const list = await api.listApps();
      state.apps = list.apps;
      state.error = list.store_error && `Couldn't read your Store apps: ${list.store_error}`;
      const ids = new Set(list.apps.map((a) => a.id));
      for (const id of state.problems.keys()) if (!ids.has(id)) state.problems.delete(id);
    } catch (e) {
      state.error = errText(e);
    }
    state.loaded = true;
    loading = null;
    changed();
  })();
  return loading;
}

const WHY: Record<Exclude<Outcome, "removed">, string> = {
  refused: "Not uninstalled: Windows didn't get administrator permission.",
  still: "Still installed. If its uninstaller is still open, you can finish there.",
};

/** Uninstalls the apps one after another; more can join while it runs. `gone` hears of each one removed. */
export async function uninstallAll(apps: App[], gone: (a: App) => void): Promise<void> {
  const busy = state.jobs.size > 0;
  for (const a of apps) {
    if (state.jobs.has(a.id)) continue;
    state.jobs.set(a.id, "waiting");
    state.problems.delete(a.id);
  }
  changed();
  if (busy) return;
  for (let id; (id = state.jobs.keys().next().value); ) {
    state.jobs.set(id, "running");
    changed();
    const app = state.apps.find((a) => a.id === id);
    try {
      const outcome = await api.uninstall(id);
      if (outcome !== "removed") state.problems.set(id, WHY[outcome]);
      else if (app) gone(app);
    } catch (e) {
      state.problems.set(id, errText(e));
    }
    await loading; // one that began before the app was gone would still list it
    await load();
    state.jobs.delete(id);
    changed();
  }
}

export function skip(id: string): void {
  if (state.jobs.get(id) === "running") void api.stopWaiting();
  else state.jobs.delete(id);
  changed();
}
