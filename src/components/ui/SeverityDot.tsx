import type { AnomalySeverity } from "@/types/payroll";
import { GOLD, RUST } from "@/lib/constants";

export function SeverityDot({ severity }: { severity: AnomalySeverity }) {
  const color = severity === "high" ? RUST : severity === "medium" ? GOLD : "#9A9384";
  return <span style={{ width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block" }} />;
}
