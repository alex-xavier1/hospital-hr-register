import { F_SANS, F_SERIF, INK, MUTE, RUST, SAGE } from "@/lib/constants";
import { Panel } from "./Panel";
import { Eyebrow } from "./Eyebrow";

interface SummaryCardProps {
  label: string;
  value: string | number;
  sub?: string;
  tone?: "up" | "down";
}

export function SummaryCard({ label, value, sub, tone }: SummaryCardProps) {
  const color = tone === "up" ? SAGE : tone === "down" ? RUST : INK;
  const accent = tone === "up"
    ? "linear-gradient(135deg, rgba(29,159,110,0.16), rgba(29,159,110,0.04))"
    : tone === "down"
      ? "linear-gradient(135deg, rgba(194,74,58,0.15), rgba(194,74,58,0.04))"
      : "linear-gradient(135deg, rgba(13,122,119,0.12), rgba(13,122,119,0.03))";
  return (
    <Panel style={{ padding: "16px 20px", background: accent }}>
      <Eyebrow>{label}</Eyebrow>
      <div style={{ fontFamily: F_SERIF, fontSize: 28, color, lineHeight: 1.05 }} className="mt-2">
        {value}
      </div>
      {sub && (
        <div style={{ fontFamily: F_SANS, fontSize: 12, color: MUTE }} className="mt-1">
          {sub}
        </div>
      )}
    </Panel>
  );
}
