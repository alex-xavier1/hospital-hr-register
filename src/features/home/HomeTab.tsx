import { ArrowRight, FileCog, ShieldCheck, Upload } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { OpsPulse } from "@/components/layout/OpsPulse";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, PAPER_RAISED, SAGE, TEAL } from "@/lib/constants";
import type { LicenseRecord, MonthData } from "@/types/payroll";

interface HomeTabProps {
  userName: string;
  role: "hr_admin" | "payroll_operator" | "auditor";
  monthsCount: number;
  uploadedFilesCount: number;
  months: MonthData;
  order: string[];
  licenses: LicenseRecord[];
  unmappedHeaderCount: number;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
}

export function HomeTab({
  userName,
  role,
  monthsCount,
  uploadedFilesCount,
  months,
  order,
  licenses,
  unmappedHeaderCount,
  onOpenLibrary,
  onOpenSettings,
}: HomeTabProps) {
  const roleLabel = role === "hr_admin" ? "HR Admin" : role === "payroll_operator" ? "Payroll Operator" : "Auditor";

  return (
    <div className="space-y-6 fade-in-up">
      <Panel style={{ padding: 26, background: "linear-gradient(135deg, #F3FBFB 0%, #FDF8EE 100%)", border: `1px solid ${LINE}` }}>
        <Eyebrow color={GOLD}>Control Center</Eyebrow>
        <div className="mt-2" style={{ fontFamily: F_SERIF, color: INK, fontSize: "clamp(1.6rem, 3vw, 2.1rem)", lineHeight: 1.1 }}>
          Welcome back, {userName}
        </div>
        <div className="mt-2" style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13.5 }}>
          You are signed in as <span style={{ fontFamily: F_MONO, color: TEAL }}>{roleLabel}</span>. Start with uploads, review payroll signals, or open policy controls.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          <div className="rounded-xl px-4 py-3" style={{ border: `1px solid ${LINE}`, background: PAPER_RAISED }}>
            <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }} className="uppercase tracking-wide">Months in register</div>
            <div className="mt-1" style={{ fontFamily: F_SERIF, fontSize: 26, color: INK }}>{monthsCount}</div>
          </div>
          <div className="rounded-xl px-4 py-3" style={{ border: `1px solid ${LINE}`, background: PAPER_RAISED }}>
            <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }} className="uppercase tracking-wide">Uploaded files</div>
            <div className="mt-1" style={{ fontFamily: F_SERIF, fontSize: 26, color: INK }}>{uploadedFilesCount}</div>
          </div>
          <div className="rounded-xl px-4 py-3" style={{ border: `1px solid ${LINE}`, background: PAPER_RAISED }}>
            <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }} className="uppercase tracking-wide">Session policy</div>
            <div className="mt-1" style={{ fontFamily: F_SANS, fontSize: 13, color: SAGE }}>Auto logout: 1 hour</div>
          </div>
        </div>
      </Panel>

      <OpsPulse months={months} order={order} licenses={licenses} unmappedHeaderCount={unmappedHeaderCount} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel style={{ padding: 18 }} className="lg:col-span-2">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Quick actions</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <button
              onClick={onOpenLibrary}
              className="text-left rounded-xl px-4 py-4 transition-all hover:-translate-y-0.5"
              style={{ border: `1px solid ${LINE}`, background: "linear-gradient(135deg, #FFFFFF 0%, #EEFAF8 100%)" }}
            >
              <div className="flex items-center justify-between">
                <div style={{ fontFamily: F_MONO, color: TEAL, fontSize: 11 }} className="uppercase tracking-wide">Upload & Sync</div>
                <Upload size={14} color={TEAL} />
              </div>
              <div className="mt-2" style={{ fontFamily: F_SANS, fontSize: 13, color: INK }}>Add monthly payroll files, reprocess, and map fields.</div>
              <div className="mt-3 inline-flex items-center gap-1" style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL }}>
                Open library <ArrowRight size={13} />
              </div>
            </button>

            <button
              onClick={onOpenSettings}
              className="text-left rounded-xl px-4 py-4 transition-all hover:-translate-y-0.5"
              style={{ border: `1px solid ${LINE}`, background: "linear-gradient(135deg, #FFFFFF 0%, #F7F9FF 100%)" }}
            >
              <div className="flex items-center justify-between">
                <div style={{ fontFamily: F_MONO, color: TEAL, fontSize: 11 }} className="uppercase tracking-wide">Security & Profile</div>
                <FileCog size={14} color={TEAL} />
              </div>
              <div className="mt-2" style={{ fontFamily: F_SANS, fontSize: 13, color: INK }}>Update account details, password, and role visibility settings.</div>
              <div className="mt-3 inline-flex items-center gap-1" style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL }}>
                Open settings <ArrowRight size={13} />
              </div>
            </button>
          </div>
        </Panel>

        <Panel style={{ padding: 18 }}>
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Governance</div>
          <div className="mt-2 flex items-start gap-2">
            <ShieldCheck size={16} color={TEAL} />
            <div style={{ fontFamily: F_SANS, fontSize: 13, color: INK }}>
              Role-based access is enforced across API and UI. Non-admin users cannot access user management.
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
