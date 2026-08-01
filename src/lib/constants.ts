// ---------------------------------------------------------------------------
// Design tokens (also mirrored in tailwind.config.js as theme colors)
// ---------------------------------------------------------------------------
export const INK = "#1C2624";
export const PAPER = "#F5F7FB";
export const PAPER_RAISED = "#FFFFFF";
export const TEAL = "#0D7A77";
export const TEAL_DEEP = "#084B57";
export const GOLD = "#C99A2E";
export const GOLD_SOFT = "#F6E5B6";
export const RUST = "#C24A3A";
export const RUST_SOFT = "#FCEAE6";
export const SAGE = "#1D9F6E";
export const SAGE_SOFT = "#E4F7EF";
export const LINE = "#D7DFEA";
export const MUTE = "#6B7688";

export const F_MONO = "'JetBrains Mono', monospace";
export const F_SANS = "'Sora', sans-serif";
export const F_SERIF = "'DM Serif Display', serif";

// ---------------------------------------------------------------------------
// Domain constants
// ---------------------------------------------------------------------------
export const DEPARTMENTS = [
  "Cardiology",
  "Emergency",
  "Nursing",
  "Radiology",
  "Pharmacy",
  "ICU",
  "Pathology",
  "Administration",
] as const;

/** Provident Fund is the only statutory figure this project derives automatically
 *  (12% of Basic, capped at a ₹15,000 wage ceiling). ESI, TDS slabs and other
 *  compliance checks are intentionally out of scope — see README. */
export const PF_RATE = 0.12;
export const PF_WAGE_CEILING = 15000;
