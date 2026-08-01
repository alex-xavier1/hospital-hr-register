import { F_MONO, F_SANS, F_SERIF, GOLD, GOLD_SOFT, TEAL } from "@/lib/constants";

interface HeaderProps {
  userName?: string;
  role?: string;
  avatarUrl?: string;
  onLogout?: () => void;
}

export function Header({ userName, role, avatarUrl, onLogout }: HeaderProps) {
  return (
    <header
      style={{
        background: "linear-gradient(135deg, #063744 0%, #0D7A77 58%, #36A39B 100%)",
        borderBottom: `2px solid ${GOLD}`,
        position: "relative",
        overflow: "hidden",
      }}
      className="px-4 sm:px-6 md:px-10 lg:px-12 py-8 md:py-10"
    >
      <div
        style={{
          position: "absolute",
          right: -100,
          top: -100,
          width: 320,
          height: 320,
          background: "radial-gradient(circle, rgba(246,229,182,0.28) 0%, transparent 68%)",
          pointerEvents: "none",
        }}
      />
      <div className="max-w-[1400px] mx-auto relative z-10">
        <div style={{ fontFamily: F_MONO, fontSize: 11, letterSpacing: "0.16em", color: GOLD_SOFT }} className="uppercase mb-3">
          Payroll &amp; Workforce Office &middot; Human Resources
        </div>
        <h1 style={{ fontFamily: F_SERIF, fontSize: "clamp(2rem, 4vw, 2.5rem)", color: "#F8FCFF", lineHeight: 1.05 }}>Hospital HR Register</h1>
        <p style={{ fontFamily: F_SANS, fontSize: 14, color: "#D9F0EF" }} className="mt-2 max-w-3xl">
          High-trust HR operations cockpit for attendance, payroll reconciliation, certification tracking, and audit-ready monthly reporting.
        </p>
        {(userName || role) && (
          <div
            className="mt-5 rounded-2xl px-3 py-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{ border: "1px solid rgba(234,247,246,0.34)", background: "rgba(2,48,56,0.22)", backdropFilter: "blur(4px)" }}
          >
            <div className="flex items-center flex-wrap gap-2">
              {avatarUrl ? (
                <img src={avatarUrl} alt="User avatar" className="w-8 h-8 rounded-full object-cover" style={{ border: "1px solid rgba(234,247,246,0.45)" }} />
              ) : (
                <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)", minWidth: 32, height: 32 }} className="rounded-full uppercase tracking-wide inline-flex items-center justify-center">
                  {(userName || "U").slice(0, 1)}
                </span>
              )}
              <span style={{ fontFamily: F_MONO, fontSize: 11, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)" }} className="px-2.5 py-1 rounded-full uppercase tracking-wide">
                User: {userName || "Unknown"}
              </span>
              <span style={{ fontFamily: F_MONO, fontSize: 11, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)" }} className="px-2.5 py-1 rounded-full uppercase tracking-wide">
                Role: {role || "Unknown"}
              </span>
            </div>

            {onLogout && (
              <button
                onClick={onLogout}
                style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL, background: "#F8FCFF" }}
                className="interactive-lift w-full sm:w-auto px-3 py-2 rounded-xl uppercase tracking-wide"
              >
                Logout
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2 mt-4">
          <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)" }} className="px-2.5 py-1 rounded-full uppercase tracking-wide">
            Live Sync
          </span>
          <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)" }} className="px-2.5 py-1 rounded-full uppercase tracking-wide">
            Multi-Sheet Upload
          </span>
          <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: "#EAF7F6", border: "1px solid rgba(234,247,246,0.45)" }} className="px-2.5 py-1 rounded-full uppercase tracking-wide">
            Audit Trail
          </span>
        </div>
      </div>
    </header>
  );
}
