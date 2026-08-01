import type { ComponentType } from "react";
import {
  Shield,
  AlertTriangle,
  Clock,
  FileSpreadsheet,
  FileText,
  Home,
  Printer,
  Settings,
  Upload,
} from "lucide-react";
import { F_MONO, LINE, PAPER_RAISED, TEAL } from "@/lib/constants";

export type TabKey =
  | "home"
  | "library"
  | "attendance"
  | "reconcile"
  | "trends"
  | "anomalies"
  | "payslips"
  | "licenses"
  | "admin"
  | "settings";

interface TabDef {
  key: TabKey;
  label: string;
  icon: ComponentType<{ size?: number }>;
}

export const TABS: TabDef[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "library", label: "Library", icon: Upload },
  { key: "attendance", label: "Attendance", icon: Clock },
  { key: "reconcile", label: "Reconcile", icon: FileSpreadsheet },
  { key: "trends", label: "Trends", icon: FileText },
  { key: "anomalies", label: "Anomalies", icon: AlertTriangle },
  { key: "payslips", label: "Payslips", icon: Printer },
  { key: "licenses", label: "Licenses", icon: FileText },
  { key: "admin", label: "Admin", icon: Shield },
  { key: "settings", label: "Settings", icon: Settings },
];

interface TabNavProps {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  role?: "hr_admin" | "payroll_operator" | "auditor";
}

export function TabNav({ active, onChange, role }: TabNavProps) {
  const visibleTabs = TABS.filter((t) => (t.key === "admin" ? role === "hr_admin" : true));

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 20, backdropFilter: "blur(8px)" }} className="pt-2">
      <div
        style={{
          background: "rgba(255,255,255,0.8)",
          border: `1px solid ${LINE}`,
          borderRadius: 16,
          boxShadow: "0 10px 24px rgba(17,44,79,0.08)",
        }}
        className="max-w-[1400px] mx-auto px-2 sm:px-3 md:px-4 py-2 flex gap-1.5 overflow-x-auto"
      >
        {visibleTabs.map((t) => {
          const isActive = active === t.key;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              style={{
                fontFamily: F_MONO,
                fontSize: 12,
                letterSpacing: "0.04em",
                color: isActive ? "#F8FCFF" : "#516077",
                background: isActive ? "linear-gradient(135deg, #084B57, #0D7A77)" : "transparent",
                border: `1px solid ${isActive ? "#0D7A77" : "transparent"}`,
                boxShadow: isActive ? "0 8px 16px rgba(8,75,87,0.26)" : "none",
              }}
              className="interactive-lift flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl whitespace-nowrap transition-colors hover:bg-black/5"
            >
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
