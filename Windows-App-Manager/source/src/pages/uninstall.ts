import type { App } from "../api";
import { skip, state, uninstallAll } from "../state";
import { button, dialog, h, toast } from "./page";

const SHOWN = 8;

/** Asks first, then uninstalls. Resolves whether the user said yes. */
export async function askUninstall(apps: App[]): Promise<boolean> {
  const one = apps.length === 1;
  const programs = apps.some((a) => !a.store);
  const how = [
    programs && (one ? "Its own uninstaller opens, and you finish there." : "Each program's own uninstaller opens, one after another, and you finish there."),
    apps.some((a) => a.store) && (one ? "Windows removes it, with its data." : `Windows removes ${programs ? "the Store apps" : "them"} by itself, with their data.`),
    "This can't be undone.",
  ];
  const body = h(
    "div",
    {},
    one ? null : h("ul", { class: "names" }, ...apps.slice(0, SHOWN).map((a) => h("li", {}, a.name)), apps.length > SHOWN && h("li", {}, `and ${apps.length - SHOWN} more`)),
    h("p", { class: "secondary-text" }, how.filter(Boolean).join(" ")),
  );
  const yes = await dialog({ title: one ? `Uninstall ${apps[0].name}?` : `Uninstall ${apps.length} apps?`, body, primary: "Uninstall" });
  if (yes) void uninstallAll(apps, (a) => toast(`${a.name} is uninstalled`));
  return yes;
}

/** What is going on with an app being uninstalled, and a way out. `null` when nothing is. */
export function jobView(app: App): { text: string; controls: HTMLElement[] } | null {
  const job = state.jobs.get(app.id);
  if (!job) return null;
  if (job === "waiting") return { text: "Waiting for its turn", controls: [button("Cancel", () => skip(app.id))] };
  const spinner = h("span", { class: "spinner" });
  // Windows removes Store apps by itself, and stopping halfway isn't possible.
  if (app.store) return { text: "Uninstalling…", controls: [spinner] };
  return { text: "Uninstalling… Finish in the uninstaller's window.", controls: [spinner, button("Stop waiting", () => skip(app.id))] };
}
