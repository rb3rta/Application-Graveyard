import { api } from "../api";
import { formatBytes, formatDate } from "../format";
import { navigate } from "../router";
import { state } from "../state";
import { appIcon, button, card, errText, h, icon, ICONS, riseIn, toast, type PageRender } from "./page";
import { askUninstall, jobView } from "./uninstall";

export const renderAppDetail: PageRender = (el, route) => {
  const id = route.param!;
  let was = "";

  function draw(): void {
    if (!state.loaded) return;
    const app = state.apps.find((a) => a.id === id);
    if (!app) return navigate({ page: "apps" }); // it was uninstalled
    const problem = state.problems.get(id);
    const now = JSON.stringify([app, state.jobs.get(id), problem]);
    if (now === was) return;
    const first = !was;
    was = now;

    const job = jobView(app);
    const uninstall = button("Uninstall", () => askUninstall([app]), "btn accent");
    uninstall.disabled = !app.removable;
    const fact = (glyph: string, name: string, value: string | null, ...right: Node[]) => card({ icon: icon(glyph, "icon card-icon"), primary: name, secondary: value ?? "Not recorded", right });
    el.replaceChildren(
      h("h1", { class: "breadcrumb" }, h("a", { href: "#/apps" }, "Apps"), icon(ICONS.chevron), h("span", {}, app.name)),
      h(
        "div",
        { class: "cards" },
        h(
          "div",
          { class: "hero" },
          appIcon(app),
          h(
            "div",
            { class: "hero-text" },
            h("div", { class: "hero-title" }, app.name),
            h("div", { class: "secondary-text" }, [app.publisher, app.version].filter(Boolean).join(" · ")),
            problem && !job ? h("p", { class: "problem", role: "status" }, problem) : null,
            job || !app.removable ? h("p", { class: "secondary-text", role: "status" }, job?.text ?? "Its maker doesn't allow uninstalling it.") : null,
            h("div", { class: "hero-actions" }, ...(job?.controls ?? [uninstall])),
          ),
        ),
        fact(ICONS.disk, "Size", app.size ? formatBytes(app.size) : null),
        fact(ICONS.calendar, "Installed", app.installed ? formatDate(app.installed) : null),
        fact(ICONS.store, "Kind", app.store ? "Microsoft Store app" : "Program"),
        fact(ICONS.folder, "Folder", app.folder, ...(app.folder ? [button("Open", () => api.openFolder(id).catch((e) => toast(errText(e), true)))] : [])),
      ),
    );
    if (first) riseIn(el.querySelector<HTMLElement>(".cards")!);
  }

  draw();
  window.addEventListener("wam:change", draw);
  return () => window.removeEventListener("wam:change", draw);
};
