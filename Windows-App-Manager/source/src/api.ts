import { convertFileSrc, invoke } from "@tauri-apps/api/core";

export type App = {
  id: string;
  name: string;
  publisher: string | null;
  version: string | null;
  /** In bytes. */
  size: number | null;
  /** `YYYY-MM-DD` */
  installed: string | null;
  store: boolean;
  folder: string | null;
  removable: boolean;
};

export type AppList = { apps: App[]; store_error: string | null };
export type Outcome = "removed" | "refused" | "still";

export const api = {
  accentColor: () => invoke<string | null>("accent_color"),
  solidBackground: () => invoke<boolean>("solid_background"),
  listApps: () => invoke<AppList>("list_apps"),
  uninstall: (id: string) => invoke<Outcome>("uninstall_app", { id }),
  stopWaiting: () => invoke<void>("stop_waiting"),
  openFolder: (id: string) => invoke<void>("open_folder", { id }),
};

export const iconUrl = (id: string) => convertFileSrc(id, "wamicon");
