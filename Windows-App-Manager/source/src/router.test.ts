import { expect, it } from "vitest";
import { parseHash, toHash } from "./router";

it("brings an app's id through the address unchanged", () => {
  for (const param of ["m64\\{12-34}", "user\\a/b #1%", "store\\Some.App_1.0.0.0_x64__8wekyb3d8bbwe"]) {
    expect(parseHash(toHash({ page: "app", param }))).toEqual({ page: "app", param });
  }
});

it("shows the apps for anything it doesn't know", () => {
  for (const hash of ["", "#/", "#/nope", "#/app", "#/app/"]) expect(parseHash(hash)).toEqual({ page: "apps" });
  expect(parseHash("#/settings")).toEqual({ page: "settings" });
});
