import { beforeEach, expect, it, vi } from "vitest";
import type { App, Outcome } from "./api";

const mock = vi.hoisted(() => ({ listApps: vi.fn(), uninstall: vi.fn(), stopWaiting: vi.fn() }));
vi.mock("./api", () => ({ api: mock }));
vi.stubGlobal("window", new EventTarget());
import { skip, state, uninstallAll } from "./state";

const app = (id: string) => ({ id, name: id }) as App;
let pc: App[];

beforeEach(() => {
  pc = ["a", "b", "c"].map(app);
  state.apps = pc;
  state.jobs.clear();
  state.problems.clear();
  mock.listApps.mockImplementation(async () => ({ apps: pc, store_error: null }));
});

const run = (answers: Record<string, Outcome | Error>, during: (id: string) => void = () => {}) => {
  const order: string[] = [];
  let open = 0;
  mock.uninstall.mockImplementation(async (id: string) => {
    expect(++open).toBe(1);
    order.push(id);
    during(id);
    await Promise.resolve();
    open--;
    const answer = answers[id];
    if (answer instanceof Error) throw answer;
    if (answer === "removed") pc = pc.filter((a) => a.id !== id);
    return answer;
  });
  return order;
};

it("uninstalls one after another and carries on after a failure", async () => {
  const order = run({ a: new Error("missing"), b: "refused", c: "removed" });
  const gone: string[] = [];
  await uninstallAll(state.apps, (a) => gone.push(a.id));
  expect(order).toEqual(["a", "b", "c"]);
  expect(gone).toEqual(["c"]);
  expect(state.apps.map((a) => a.id)).toEqual(["a", "b"]);
  expect([...state.problems.keys()]).toEqual(["a", "b"]);
  expect(state.problems.get("a")).toBe("missing");
  expect(state.jobs.size).toBe(0);
});

it("lets apps join and leave the line meanwhile", async () => {
  const order = run({ a: "removed", c: "removed" }, (id) => {
    if (id !== "a") return;
    skip("b");
    void uninstallAll([app("a"), app("c")], () => {});
  });
  await uninstallAll([app("a"), app("b")], () => {});
  expect(order).toEqual(["a", "c"]);
  expect(mock.stopWaiting).not.toHaveBeenCalled();
});
