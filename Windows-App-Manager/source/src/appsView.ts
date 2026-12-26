import type { App } from "./api";
import { formatBytes, formatDate } from "./format";

export type Kind = "all" | "programs" | "store";
export type Sort = "name" | "size" | "newest";

/** The apps to show, in order. Those without a size or date come last when sorting by it. */
export function shown(apps: App[], search: string, kind: Kind, sort: Sort): App[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const list = apps.filter((a) => {
    const text = `${a.name} ${a.publisher ?? ""}`.toLowerCase();
    return (kind === "all" || a.store === (kind === "store")) && words.every((w) => text.includes(w));
  });
  const byName = (a: App, b: App) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  return list.sort((a, b) => {
    if (sort === "size") return (b.size ?? -1) - (a.size ?? -1) || byName(a, b);
    if (sort === "newest") return (b.installed ?? "").localeCompare(a.installed ?? "") || byName(a, b);
    return byName(a, b);
  });
}

export function summary(apps: App[]): string {
  const size = apps.reduce((sum, a) => sum + (a.size ?? 0), 0);
  return `${apps.length} ${apps.length === 1 ? "app" : "apps"}${size ? ` · ${formatBytes(size)}` : ""}`;
}

/** The line under an app's name. */
export function facts(a: App): string {
  return [a.publisher, a.version, a.installed && formatDate(a.installed)].filter(Boolean).join(" · ");
}
