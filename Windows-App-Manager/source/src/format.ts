const UNITS = ["B", "KB", "MB", "GB", "TB"];

/** 1024-based. One decimal at GB and above, none below. */
export function formatBytes(n: number): string {
  let i = 0;
  let v = n;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  return i >= 3 ? `${v.toFixed(1)} ${UNITS[i]}` : `${Math.round(v)} ${UNITS[i]}`;
}

/** `2026-12-19` the way this PC writes dates. */
export function formatDate(day: string, locale?: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { dateStyle: "medium" });
}
