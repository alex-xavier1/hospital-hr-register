import { AlertCircle, Minus, UserMinus, UserPlus } from "lucide-react";
import type { ComparisonStatus } from "@/types/payroll";
import { F_MONO, GOLD, RUST_SOFT, RUST, SAGE, SAGE_SOFT } from "@/lib/constants";

const CONFIG: Record<ComparisonStatus, { icon: typeof UserPlus; color: string; bg: string; label: string }> = {
  joiner: { icon: UserPlus, color: SAGE, bg: SAGE_SOFT, label: "New joiner" },
  exit: { icon: UserMinus, color: RUST, bg: RUST_SOFT, label: "Exited" },
  changed: { icon: AlertCircle, color: GOLD, bg: "#FBF3E2", label: "Changed" },
  unchanged: { icon: Minus, color: "#9A9384", bg: "#F1EFE9", label: "No change" },
};

export function StatusBadge({ status }: { status: ComparisonStatus }) {
  const cfg = CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span
      style={{ background: cfg.bg, color: cfg.color, fontFamily: F_MONO, fontSize: 11 }}
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded uppercase tracking-wide"
    >
      <Icon size={12} /> {cfg.label}
    </span>
  );
}
