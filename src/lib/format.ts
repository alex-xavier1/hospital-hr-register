export function slugify(s: string): string {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function fmt(n: number | undefined | null): string {
  return `\u20b9${Math.round(n || 0).toLocaleString("en-IN")}`;
}

export function fmtSigned(n: number | undefined | null): string {
  const v = n || 0;
  const sign = v > 0 ? "+" : v < 0 ? "\u2212" : "";
  return `${sign}\u20b9${Math.abs(Math.round(v)).toLocaleString("en-IN")}`;
}
