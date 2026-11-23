const CHURCH_COLORS = ["#347DB5", "#8060A5", "#32836F"] as const;

function stableHash(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

/** Stable visual identity colors for the three GMS local churches. */
export function dailyChurchColor(name: string): string {
  const normalized = name.toLowerCase();
  if (normalized.includes("alam sutera")) return CHURCH_COLORS[0];
  if (normalized.includes("bsd")) return CHURCH_COLORS[1];
  if (normalized.includes("karawaci")) return CHURCH_COLORS[2];
  return CHURCH_COLORS[stableHash(normalized) % CHURCH_COLORS.length];
}
