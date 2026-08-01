import type { PropsWithChildren } from "react";
import { F_MONO, MUTE } from "@/lib/constants";

export function Eyebrow({ children, color = MUTE }: PropsWithChildren<{ color?: string }>) {
  return (
    <div style={{ fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.1em", color }} className="uppercase">
      {children}
    </div>
  );
}
