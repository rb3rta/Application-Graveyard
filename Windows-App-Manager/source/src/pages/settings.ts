import { getCurrentWindow } from "@tauri-apps/api/window";
import { version } from "../../package.json";
import { setSmoothScroll } from "../smoothScroll";
import { dropdown } from "./dropdown";
import { card, h, icon, ICONS, riseIn, still, toggleSwitch, type PageRender } from "./page";

/** Every theme, and whether it builds on Windows' light or dark look. The colours are in tokens.css. */
const THEMES: [theme: string, name: string, base: "light" | "dark" | null][] = [
  ["system", "Use system setting", null],
  ["light", "Light", "light"],
  ["dark", "Dark", "dark"],
  ["black", "Black", "dark"],
  ["slate", "Slate", "dark"],
  ["forest", "Forest", "dark"],
  ["plum", "Plum", "dark"],
  ["mist", "Mist", "light"],
  ["sand", "Sand", "light"],
  ["blossom", "Blossom", "light"],
];

const chosen = () => localStorage.getItem("theme") ?? "system";

export function applyTheme(): void {
  const base = THEMES.find(([t]) => t === chosen())?.[2] ?? null;
  const root = document.documentElement;
  root.classList.toggle("light", base === "light");
  root.classList.toggle("dark", base === "dark");
  root.dataset.theme = chosen();
  // The Mica backdrop follows the window's theme, so a forced light/dark page needs a matching window.
  void getCurrentWindow().setTheme(base);
}

type Switch = "animations" | "smooth-scrolling";
/** Both are on until turned off here. Windows' own "Animation effects" switch doesn't count: many turn it off
 * for speed, and WAM would stand still without them knowing why. */
const isOn = (key: Switch) => localStorage.getItem(key) !== "off";

export function applyMotion(): void {
  document.documentElement.classList.toggle("still", !isOn("animations"));
  setSmoothScroll(isOn("smooth-scrolling"));
}

export const renderSettings: PageRender = (el) => {
  const pick = (theme: string) => {
    localStorage.setItem("theme", theme);
    if (still()) applyTheme();
    else document.startViewTransition(applyTheme); // the colours fade over
  };
  const onOff = (glyph: string, key: Switch, primary: string, secondary: string) =>
    card({
      icon: icon(glyph, "icon card-icon"),
      primary,
      secondary,
      right: [
        toggleSwitch(isOn(key), (on) => {
          localStorage.setItem(key, on ? "on" : "off");
          applyMotion();
        }, primary),
      ],
    });
  const list = h(
    "div",
    { class: "cards" },
    h("div", { class: "section-title" }, "Appearance"),
    card({
      icon: icon(ICONS.theme, "icon card-icon"),
      primary: "Theme",
      secondary: "The first three use your Windows accent colour. The others have their own.",
      right: [dropdown(THEMES.map(([theme, name]): [string, string] => [theme, name]), chosen(), pick, "Theme")],
    }),
    onOff(ICONS.motion, "animations", "Animations", "Pages, rows, buttons and messages move and fade"),
    onOff(ICONS.scroll, "smooth-scrolling", "Smooth scrolling", "The mouse wheel glides through pages instead of jumping"),
    h("div", { class: "section-title" }, "About"),
    card({ icon: icon(ICONS.info, "icon card-icon"), primary: `WAM (Windows Application Manager) ${version}`, secondary: "Free software under the GNU GPL v3 or later. Not affiliated with Microsoft." }),
  );
  el.append(h("h1", {}, "Settings"), list);
  riseIn(list);
};
