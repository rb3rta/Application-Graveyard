import type { App } from "../api";
import { facts, shown, summary, type Kind, type Sort } from "../appsView";
import { formatBytes } from "../format";
import { navigate, toHash } from "../router";
import { load, state } from "../state";
import { dropdown } from "./dropdown";
import { animate, appIcon, button, card, ghost, h, icon, iconButton, ICONS, POP, RISE, swap, type PageRender } from "./page";
import { askUninstall, jobView } from "./uninstall";

// Kept while other pages are open.
const view = { kind: "all" as Kind, sort: "name" as Sort };
const ticked = new Set<string>();

export const renderApps: PageRender = (el) => {
  const search = document.getElementById("search") as HTMLInputElement;
  const count = h("p", { class: "count", role: "status" });
  const errorEl = h("div", { class: "cards" });
  const list = h("div", { class: "cards" });
  const bar = h("div", { class: "selection", hidden: "" });
  const rows = new Map<string, { was: string; el: HTMLElement }>();

  const refresh = iconButton(ICONS.refresh, "Refresh", async () => {
    refresh.disabled = true;
    refresh.firstElementChild!.classList.add("spinning");
    await load();
    refresh.disabled = false;
    refresh.firstElementChild!.classList.remove("spinning");
  });

  function drawBar(): void {
    const apps = state.apps.filter((a) => ticked.has(a.id));
    if (apps.length === 0) {
      if (bar.hidden) return;
      const [at, copy] = [bar.getBoundingClientRect(), bar.cloneNode(true) as HTMLElement];
      bar.hidden = true;
      return ghost(copy, at, { opacity: 0, translate: "0 24px" });
    }
    if (bar.hidden) {
      bar.hidden = false;
      animate(bar, RISE);
    }
    const now = `${apps.length} selected`;
    const text = h("span", { role: "status" }, now);
    const changed = bar.firstElementChild?.textContent !== now;
    bar.replaceChildren(
      text,
      h("span", { class: "spacer" }),
      button("Clear", () => {
        ticked.clear();
        draw();
      }),
      button(
        "Uninstall",
        async () => {
          if (!(await askUninstall(apps))) return;
          ticked.clear();
          draw();
        },
        "btn accent",
      ),
    );
    if (changed) animate(text, POP, 200);
  }

  function row(a: App): HTMLElement {
    const job = jobView(a);
    const problem = state.problems.get(a.id);
    const tick = h("input", { type: "checkbox", class: "tick", "aria-label": `Select ${a.name}` });
    tick.checked = ticked.has(a.id);
    tick.disabled = !!job || !a.removable;
    tick.addEventListener("change", () => {
      if (tick.checked) ticked.add(a.id);
      else ticked.delete(a.id);
      drawBar();
    });
    const remove = iconButton(ICONS.delete, a.removable ? `Uninstall ${a.name}` : "Its maker doesn't allow uninstalling it", () => askUninstall([a]));
    remove.disabled = !a.removable;
    const el = card({
      icon: h("span", { class: "lead" }, tick, appIcon(a)),
      primary: h("a", { href: toHash({ page: "app", param: a.id }) }, a.name),
      secondary: job?.text ?? (problem ? h("span", { class: "problem" }, problem) : facts(a)),
      right: job?.controls ?? [a.size ? h("span", { class: "size" }, formatBytes(a.size)) : null, remove],
      extraClass: "clickable",
    });
    el.dataset.key = a.id;
    el.addEventListener("click", (e) => {
      if (!(e.target as HTMLElement).closest("button, input, a")) navigate({ page: "app", param: a.id });
    });
    return el;
  }

  function draw(): void {
    for (const id of ticked) if (state.jobs.has(id) || (state.loaded && !state.apps.some((a) => a.id === id))) ticked.delete(id);
    swap(errorEl, ...(state.error ? [card({ icon: icon(ICONS.error, "icon card-icon"), primary: "Some apps may be missing", secondary: state.error, right: [button("Retry", () => load())], extraClass: "error" })] : []));
    drawBar();
    if (!state.loaded) return;
    const ids = new Set(state.apps.map((a) => a.id));
    for (const [id, { el }] of rows) if (!ids.has(id) && rows.delete(id)) el.dataset.gone = "1";
    const apps = shown(state.apps, search.value, view.kind, view.sort);
    count.textContent = summary(apps);
    if (apps.length === 0) return swap(list, h("p", { class: "empty" }, "No apps match."));
    swap(
      list,
      ...apps.map((a) => {
        // Rows that didn't change stay, so their icons don't blink.
        const now = JSON.stringify([a, state.jobs.get(a.id), state.problems.get(a.id)]);
        const old = rows.get(a.id);
        if (old?.was === now) {
          old.el.querySelector<HTMLInputElement>(".tick")!.checked = ticked.has(a.id);
          return old.el;
        }
        const el = row(a);
        rows.set(a.id, { was: now, el });
        return el;
      }),
    );
  }

  el.append(
    h("h1", {}, "Apps"),
    h(
      "div",
      { class: "toolbar" },
      dropdown([["all", "All apps"], ["programs", "Programs"], ["store", "Store apps"]], view.kind, (v) => ((view.kind = v as Kind), draw()), "Kind of app"),
      dropdown([["name", "Sort by name"], ["size", "Biggest first"], ["newest", "Newest first"]], view.sort, (v) => ((view.sort = v as Sort), draw()), "Sort"),
      h("span", { class: "spacer" }),
      count,
      refresh,
    ),
    errorEl,
    list,
    bar,
  );
  if (!state.loaded) list.append(h("div", { class: "loading" }, h("span", { class: "spinner" }), "Looking for your apps…"));
  draw();

  window.addEventListener("wam:change", draw);
  search.addEventListener("input", draw);
  return () => {
    window.removeEventListener("wam:change", draw);
    search.removeEventListener("input", draw);
  };
};
