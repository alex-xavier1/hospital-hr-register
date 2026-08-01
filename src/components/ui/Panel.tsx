import type { CSSProperties, PropsWithChildren } from "react";
import { LINE, PAPER_RAISED } from "@/lib/constants";

interface PanelProps {
  style?: CSSProperties;
  className?: string;
}

export function Panel({ children, style, className = "" }: PropsWithChildren<PanelProps>) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.9)",
        border: `1px solid ${LINE}`,
        borderRadius: 16,
        boxShadow: "0 14px 30px rgba(17, 44, 79, 0.08)",
        backdropFilter: "blur(10px)",
        ...style,
      }}
      className={`${className} fade-in-up`}
    >
      {children}
    </div>
  );
}
