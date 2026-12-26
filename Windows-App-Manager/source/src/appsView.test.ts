import { describe, expect, it } from "vitest";
import type { App } from "./api";
import { facts, shown, summary } from "./appsView";
import { formatBytes, formatDate } from "./format";

const app = (name: string, more: Partial<App> = {}): App => ({ id: name, name, publisher: null, version: null, size: null, installed: null, store: false, folder: null, removable: true, ...more });
const names = (list: App[]) => list.map((a) => a.name);

const apps = [
  app("zip 10", { size: 5, publisher: "Igor" }),
  app("Zip 9", { installed: "2026-01-02" }),
  app("Notes", { store: true, size: 9, installed: "2026-03-01", publisher: "Contoso" }),
];

describe("shown", () => {
  it("sorts by name, size and date, with unknown ones last", () => {
    expect(names(shown(apps, "", "all", "name"))).toEqual(["Notes", "Zip 9", "zip 10"]);
    expect(names(shown(apps, "", "all", "size"))).toEqual(["Notes", "zip 10", "Zip 9"]);
    expect(names(shown(apps, "", "all", "newest"))).toEqual(["Notes", "Zip 9", "zip 10"]);
  });

  it("filters by kind", () => {
    expect(names(shown(apps, "", "store", "name"))).toEqual(["Notes"]);
    expect(names(shown(apps, "", "programs", "name"))).toEqual(["Zip 9", "zip 10"]);
  });

  it("searches names and publishers for every word", () => {
    expect(names(shown(apps, " ZIP igor ", "all", "name"))).toEqual(["zip 10"]);
    expect(names(shown(apps, "contoso", "all", "name"))).toEqual(["Notes"]);
    expect(shown(apps, "nothing", "all", "name")).toEqual([]);
  });
});

it("describes apps, leaving out what isn't known", () => {
  expect(summary(apps)).toBe("3 apps · 14 B");
  expect(summary([apps[1]])).toBe("1 app");
  expect(facts(app("a", { publisher: "P", version: "1.0" }))).toBe("P · 1.0");
  expect(facts(app("a"))).toBe("");
});

it("formats sizes and dates", () => {
  expect([0, 1536, 1024 ** 3 * 1.25].map(formatBytes)).toEqual(["0 B", "2 KB", "1.3 GB"]);
  expect(formatDate("2026-12-19", "en-GB")).toBe("19 Dec 2026");
});
