import { iconUrl, type App } from "../api";
import type { Route } from "../router";

/** A page renders into `el`. It may return a cleanup function, called on navigation away. */
export type PageRender = (el: HTMLElement, route: Route) => void | (() => void);

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

/** Settings → Animations off. */
export const still = () => document.documentElement.classList.contains("still");

/** Animates `el` once, unless animations are off. */
export function animate(el: HTMLElement, frames: Keyframe[], ms = 250, delay = 0): Animation | null {
  return still() ? null : el.animate(frames, { duration: ms, delay, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)", fill: "backwards" });
}

export const FADE: Keyframe[] = [{ opacity: 0 }, {}];
export const RISE: Keyframe[] = [{ opacity: 0, translate: "0 16px" }, {}];
export const POP: Keyframe[] = [{ opacity: 0, scale: 0.6 }, {}];

/** Fades something out, then removes it. Clicks and keys pass it by meanwhile. */
export function leave(el: HTMLElement, frames: Keyframe[] = [{}, { opacity: 0 }], ms = 130): void {
  el.inert = true;
  if (still()) return el.remove();
  void el.animate(frames, { duration: ms, easing: "ease-in", fill: "forwards" }).finished.finally(() => el.remove());
}

/** Shows `el`, which is no longer on the page, leaving from where it was. */
export function ghost(el: HTMLElement, at: DOMRect, to: Keyframe): void {
  if (still()) return;
  Object.assign(el.style, { position: "fixed", left: `${at.left}px`, top: `${at.top}px`, bottom: "auto", width: `${at.width}px`, margin: "0" });
  document.body.append(el);
  leave(el, [{}, to], 260);
}

/** The things in `parent` rise in one after the other. */
export function riseIn(parent: HTMLElement): void {
  ([...parent.children] as HTMLElement[]).forEach((el, i) => animate(el, RISE, 300, 30 * Math.min(i, 12)));
}

/** Puts `rows` in `parent` in place of what it shows. New ones rise in one after the other, and those that were
 * there (the same `data-key`) glide to their new place. Rows with `data-gone` slide out. */
export function swap(parent: HTMLElement, ...rows: HTMLElement[]): void {
  if (rows.length === parent.children.length && rows.every((n, i) => n === parent.children[i])) return;
  if (still()) return parent.replaceChildren(...rows);
  const visible = () =>
    ([...parent.children] as HTMLElement[])
      .map((el) => ({ el, at: el.getBoundingClientRect() }))
      .filter(({ at: { top } }) => top < window.innerHeight && top > -100); // nothing flies in from off the screen
  const were = visible();
  const before = new Map(were.map(({ el, at }) => [el.dataset.key, at.top]));
  parent.replaceChildren(...rows);
  for (const { el, at } of were) if (el.dataset.gone) ghost(el, at, { opacity: 0, translate: "80px 0" });
  let fresh = 0;
  for (const { el, at: { top } } of visible()) {
    const was = before.get(el.dataset.key);
    if (was === undefined) animate(el, RISE, 300, 30 * Math.min(fresh++, 12));
    else if (Math.abs(was - top) > 1) animate(el, [{ translate: `0 ${was - top}px` }, {}], 300);
  }
}

export function icon(codepoint: string, cls = "icon"): HTMLElement {
  return h("i", { class: cls, "aria-hidden": "true" }, codepoint);
}

export const ICONS = {
  chevron: "\uE76C",
  refresh: "\uE72C",
  folder: "\uE8B7",
  error: "\uE783",
  info: "\uE946",
  app: "\uECAA",
  delete: "\uE74D",
  theme: "\uE790",
  calendar: "\uE787",
  disk: "\uEDA2",
  store: "\uE719",
  motion: "\uE895",
  scroll: "\uE8FD",
};

const seen = new Set<string>(); // icons fade in the first time only

/** An app's own icon, or a plain one if it has none. */
export function appIcon(app: App): HTMLElement {
  const img = h("img", { class: "app-icon", alt: "", loading: "lazy", src: iconUrl(app.id) });
  img.addEventListener("load", () => {
    if (!seen.has(app.id)) animate(img, POP, 300);
    seen.add(app.id);
  });
  img.addEventListener("error", () => img.replaceWith(h("div", { class: "app-icon none" }, icon(ICONS.app))));
  return img;
}

/** A card row like the ones in Windows Settings. */
export function card(opts: { icon: HTMLElement; primary: string | Node; secondary?: string | Node | null; right?: (Node | null)[]; extraClass?: string }): HTMLElement {
  return h(
    "div",
    { class: `card ${opts.extraClass ?? ""}` },
    opts.icon,
    h("div", { class: "text" }, h("div", { class: "primary" }, opts.primary), opts.secondary ? h("div", { class: "secondary" }, opts.secondary) : null),
    ...(opts.right ?? []),
  );
}

export function button(label: string | Node, onClick: () => void, cls = "btn"): HTMLButtonElement {
  const b = h("button", { class: cls }, label);
  b.addEventListener("click", onClick);
  return b;
}

export function iconButton(glyph: string, title: string, onClick: () => void): HTMLButtonElement {
  const b = button(icon(glyph), onClick, "btn icon-btn");
  b.title = title;
  b.setAttribute("aria-label", title);
  return b;
}

/** Windows 11 toggle switch with "On"/"Off" beside it. */
export function toggleSwitch(on: boolean, onChange: (on: boolean) => void, label: string): HTMLElement {
  const sw = h("button", { class: "toggle", role: "switch", "aria-label": label }, h("span", { class: "knob" }));
  const text = h("span", { class: "toggle-state" });
  const set = (v: boolean) => {
    sw.classList.toggle("on", v);
    sw.setAttribute("aria-checked", String(v));
    text.textContent = v ? "On" : "Off";
  };
  set(on);
  sw.addEventListener("click", () => {
    const next = !sw.classList.contains("on");
    set(next);
    onChange(next);
  });
  return h("span", { class: "toggle-wrap" }, text, sw);
}

/** Windows 11 style content dialog. Resolves true for the primary button. Cancel has the focus, so a
 * stray Enter does nothing. */
export function dialog(opts: { title: string; body: Node; primary: string }): Promise<boolean> {
  return new Promise((resolve) => {
    const back = document.activeElement as HTMLElement | null;
    const behind = [...document.querySelectorAll<HTMLElement>("#shell, .titlebar .drag")];
    const close = (v: boolean) => {
      behind.forEach((el) => (el.inert = false));
      leave(backdrop);
      animate(box, [{}, { scale: 0.96 }], 130);
      document.removeEventListener("keydown", onKey);
      back?.focus();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    const cancel = button("Cancel", () => close(false));
    const box = h(
      "div",
      { class: "dialog", role: "dialog", "aria-modal": "true", "aria-label": opts.title },
      h("div", { class: "body" }, h("h2", {}, opts.title), opts.body),
      h("div", { class: "footer" }, button(opts.primary, () => close(true), "btn accent"), cancel),
    );
    const backdrop = h("div", { class: "dialog-backdrop" }, box);
    document.addEventListener("keydown", onKey);
    behind.forEach((el) => (el.inert = true));
    document.body.append(backdrop);
    animate(backdrop, FADE, 150);
    animate(box, [{ scale: 1.06 }, {}]);
    cancel.focus();
  });
}

/** Short message at the bottom of the window. */
export function toast(message: string, isError = false): void {
  document.querySelectorAll<HTMLElement>(".toast").forEach((t) => t.remove());
  const t = h("div", { class: `toast${isError ? " error" : ""}`, role: "status" }, message);
  document.body.append(t);
  animate(t, [{ opacity: 0, translate: "0 24px" }, {}]);
  setTimeout(() => leave(t, [{}, { opacity: 0, translate: "0 24px" }]), 5000);
}

export function errText(e: unknown): string {
  return typeof e === "string" ? e : e instanceof Error ? e.message : JSON.stringify(e);
}
