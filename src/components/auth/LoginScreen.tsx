import { useState } from "react";
import { Activity, Eye, EyeOff, ShieldCheck, Stethoscope } from "lucide-react";
import { F_MONO, F_SANS, F_SERIF, GOLD_SOFT, INK, LINE, MUTE, TEAL, TEAL_DEEP } from "@/lib/constants";

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<boolean>;
  onSignup: (name: string, email: string, password: string) => Promise<boolean>;
  error: string | null;
}

export function LoginScreen({ onLogin, onSignup, error }: LoginScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setLocalError(null);
    if (mode === "signup") {
      if (!name.trim()) {
        setLocalError("Name is required");
        return;
      }
      if (password.length < 8) {
        setLocalError("Password must be at least 8 characters");
        return;
      }
      if (password !== confirmPassword) {
        setLocalError("Passwords do not match");
        return;
      }
    }

    setBusy(true);
    if (mode === "login") {
      await onLogin(email, password);
    } else {
      await onSignup(name.trim(), email, password);
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr]" style={{ background: "radial-gradient(1200px 500px at 80% -20%, rgba(9,116,124,0.2), transparent 65%), radial-gradient(900px 400px at 10% 100%, rgba(182,126,46,0.12), transparent 64%), linear-gradient(180deg, #F6FAFC 0%, #EEF4F8 100%)" }}>
      <div
        className="relative hidden lg:flex items-center justify-center p-10"
        style={{
          background: "linear-gradient(135deg, #042A3A 0%, #0B5F74 44%, #169C93 100%)",
          overflow: "hidden",
        }}
      >
        <div className="absolute -top-20 -right-16 w-72 h-72 rounded-full" style={{ background: "rgba(255,255,255,0.1)" }} />
        <div className="absolute -bottom-24 -left-10 w-80 h-80 rounded-full" style={{ background: "rgba(255,255,255,0.09)" }} />
        <div className="absolute left-14 top-14 w-28 h-28 rounded-2xl rotate-12" style={{ border: "1px solid rgba(255,255,255,0.25)", background: "rgba(255,255,255,0.06)" }} />
        <div className="absolute right-24 bottom-20 w-24 h-24 rounded-2xl -rotate-6" style={{ border: "1px solid rgba(255,255,255,0.25)", background: "rgba(255,255,255,0.06)" }} />

        <div className="relative z-10 max-w-xl screen-enter">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.35)", color: GOLD_SOFT, fontFamily: F_MONO, fontSize: 11, letterSpacing: "0.08em" }}>
            <ShieldCheck size={14} /> Secure Healthcare Workforce Platform
          </div>
          <h1 className="mt-5" style={{ fontFamily: F_SERIF, fontSize: 56, color: "#F2FBFF", lineHeight: 1 }}>
            Workforce Command,
            <br />
            Care Centered.
          </h1>
          <p className="mt-5 max-w-lg" style={{ fontFamily: F_SANS, fontSize: 14, color: "#D4F3F2" }}>
            A secure operations cockpit for hospital HR and payroll teams with live synchronization, governance controls, and traceable approvals.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-3">
            <div className="interactive-lift px-3 py-2 rounded-xl" style={{ border: "1px solid rgba(255,255,255,0.28)", color: "#EEFBFB", fontFamily: F_SANS, fontSize: 13 }}>
              <Activity size={15} className="inline mr-2" />Live sync for workbook updates
            </div>
            <div className="interactive-lift px-3 py-2 rounded-xl" style={{ border: "1px solid rgba(255,255,255,0.28)", color: "#EEFBFB", fontFamily: F_SANS, fontSize: 13 }}>
              <Stethoscope size={15} className="inline mr-2" />Clinical staffing and payroll oversight
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex items-center justify-center px-4 py-8 sm:px-8">
        <div className="absolute top-8 right-10 w-20 h-20 rounded-full hidden sm:block" style={{ background: "rgba(13,122,119,0.12)" }} />
        <div className="absolute bottom-10 left-8 w-16 h-16 rounded-full hidden sm:block" style={{ background: "rgba(182,126,46,0.12)" }} />
        <div style={{ border: `1px solid ${LINE}`, background: "rgba(255,255,255,0.93)", borderRadius: 24, boxShadow: "0 26px 46px rgba(17,44,79,0.14)" }} className="relative z-10 w-full max-w-md p-6 sm:p-8 backdrop-blur-md">
          <h2 style={{ fontFamily: F_SERIF, fontSize: 34, color: INK }} className="mt-1">{mode === "login" ? "Welcome back" : "Create account"}</h2>
          <p style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="mt-2">
            {mode === "login" ? "Login with your role account to continue payroll and workforce operations." : "Create your operator account to access payroll workflows."}
          </p>

          <div className="mt-5 rounded-xl p-1 grid grid-cols-2 gap-1" style={{ background: "#E9F0F5", border: `1px solid ${LINE}` }}>
            <button onClick={() => setMode("login")} className="interactive-lift px-3 py-2 rounded-lg" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${mode === "login" ? TEAL : "transparent"}`, color: mode === "login" ? "#EFFBFF" : MUTE, background: mode === "login" ? "linear-gradient(135deg, #0B7D86 0%, #095F6C 100%)" : "transparent" }}>Login</button>
            <button onClick={() => setMode("signup")} className="interactive-lift px-3 py-2 rounded-lg" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${mode === "signup" ? TEAL : "transparent"}`, color: mode === "signup" ? "#EFFBFF" : MUTE, background: mode === "signup" ? "linear-gradient(135deg, #0B7D86 0%, #095F6C 100%)" : "transparent" }}>Signup</button>
          </div>

          <div key={mode} className="section-enter mt-6 space-y-3">
            {mode === "signup" && (
              <div>
                <label style={{ fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.07em", color: MUTE }} className="uppercase block mb-1.5">Full Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  style={{ fontFamily: F_SANS, fontSize: 14, border: `1px solid ${LINE}` }}
                  className="w-full px-3 py-3 rounded-xl focus:outline-none"
                />
              </div>
            )}
            <div>
              <label style={{ fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.07em", color: MUTE }} className="uppercase block mb-1.5">Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@hospital.local"
                style={{ fontFamily: F_SANS, fontSize: 14, border: `1px solid ${LINE}` }}
                className="w-full px-3 py-3 rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label style={{ fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.07em", color: MUTE }} className="uppercase block mb-1.5">Password</label>
              <div className="relative">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                  type={showPassword ? "text" : "password"}
                  style={{ fontFamily: F_SANS, fontSize: 14, border: `1px solid ${LINE}` }}
                  className="w-full px-3 py-3 pr-11 rounded-xl focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md"
                  style={{ color: TEAL_DEEP }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {mode === "signup" && (
              <div>
                <label style={{ fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.07em", color: MUTE }} className="uppercase block mb-1.5">Confirm Password</label>
                <div className="relative">
                  <input
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    type={showConfirmPassword ? "text" : "password"}
                    style={{ fontFamily: F_SANS, fontSize: 14, border: `1px solid ${LINE}` }}
                    className="w-full px-3 py-3 pr-11 rounded-xl focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md"
                    style={{ color: TEAL_DEEP }}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}
            {(localError || error) && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: "#C24A3A" }}>{localError || error}</div>}

            <button
              onClick={submit}
              disabled={busy || !email || !password}
              style={{ fontFamily: F_MONO, fontSize: 12, color: "#F8FCFF", opacity: busy ? 0.7 : 1, background: "linear-gradient(135deg, #0B7D86 0%, #095F6C 100%)" }}
              className="interactive-lift w-full px-3 py-3 rounded-xl uppercase tracking-wide"
            >
              {busy ? (mode === "login" ? "Logging in..." : "Creating account...") : (mode === "login" ? "Login" : "Signup")}
            </button>

            {mode === "signup" && (
              <div style={{ fontFamily: F_SANS, fontSize: 12, color: MUTE }} className="text-center">
                By signing up, your account is created as <span style={{ color: TEAL_DEEP }}>payroll operator</span>.
              </div>
            )}

            <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }} className="text-center pt-2 uppercase tracking-wide">
              Hospital HR Register
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
