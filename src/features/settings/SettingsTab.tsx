import { useEffect, useMemo, useState } from "react";
import { Camera, KeyRound, LayoutPanelLeft, Save, ShieldCheck, UploadCloud, UserCog } from "lucide-react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Panel } from "@/components/ui/Panel";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, RUST, SAGE, TEAL } from "@/lib/constants";
import { changeMyPasswordApi, type AuthUser, updateMeApi, uploadMyAvatarApi } from "@/lib/api";
import { EmployeesAdminPanel } from "@/features/settings/EmployeesAdminPanel";

export type SettingsSectionKey = "profile" | "security" | "role-permissions" | "employees";

interface SettingsTabProps {
  user: AuthUser;
  activeSection: SettingsSectionKey;
  onSectionChange: (section: SettingsSectionKey) => void;
  onUserUpdated: (user: AuthUser) => void;
}

interface SectionItem {
  key: SettingsSectionKey;
  label: string;
  note: string;
}

const SECTION_ITEMS: SectionItem[] = [
  { key: "profile", label: "Profile", note: "/settings/profile" },
  { key: "security", label: "Security", note: "/settings/security" },
  { key: "role-permissions", label: "Role permissions", note: "/settings/role-permissions" },
  { key: "employees", label: "Employees", note: "/settings/employees" },
];

export function SettingsTab({ user, activeSection, onSectionChange, onUserUpdated }: SettingsTabProps) {
  const [name, setName] = useState(user.name || "");
  const [title, setTitle] = useState(user.title || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = user.role === "hr_admin";

  useEffect(() => {
    if (!isAdmin && (activeSection === "role-permissions" || activeSection === "employees")) {
      onSectionChange("profile");
    }
  }, [activeSection, isAdmin, onSectionChange]);

  const initials = useMemo(() => {
    const parts = (name || user.name || "U").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "U";
  }, [name, user.name]);

  const saveProfile = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await updateMeApi({ name: name.trim(), title: title.trim(), phone: phone.trim() });
      onUserUpdated(result.user);
      setNotice("Profile updated successfully.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update profile");
    } finally {
      setBusy(false);
    }
  };

  const uploadAvatar = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await uploadMyAvatarApi(file);
      onUserUpdated(result.user);
      setNotice("Profile picture updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload avatar");
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    if (!currentPassword || !newPassword) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await changeMyPasswordApi(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password changed successfully.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-6 fade-in-up">
      <Panel style={{ padding: 14, alignSelf: "start" }}>
        <div className="flex items-center gap-2 px-2 py-2">
          <LayoutPanelLeft size={15} color={TEAL} />
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Settings map</div>
        </div>

        <div className="space-y-1 mt-1">
          {SECTION_ITEMS.filter((item) => isAdmin || (item.key !== "role-permissions" && item.key !== "employees")).map((item) => {
            const active = item.key === activeSection;
            return (
              <button
                key={item.key}
                onClick={() => onSectionChange(item.key)}
                className="w-full text-left rounded-xl px-3 py-2.5"
                style={{
                  border: `1px solid ${active ? TEAL : LINE}`,
                  background: active ? "linear-gradient(135deg, #ECFAF8, #F8FCFF)" : "#fff",
                }}
              >
                <div style={{ fontFamily: F_MONO, fontSize: 11, color: active ? TEAL : INK }} className="uppercase tracking-wide">
                  {item.label}
                </div>
                <div style={{ fontFamily: F_MONO, fontSize: 10, color: MUTE }} className="mt-1">
                  {item.note}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      <div className="space-y-5">
        {activeSection === "profile" && (
          <Panel style={{ padding: 24 }}>
            <Eyebrow color={GOLD}>User settings</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 24, color: INK }} className="mt-1">Profile and account</div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-2 mb-5">
              Manage your profile details, contact info, and personal avatar used across the workspace.
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="relative">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="Profile" className="w-20 h-20 rounded-2xl object-cover" style={{ border: `1px solid ${LINE}` }} />
                ) : (
                  <div className="w-20 h-20 rounded-2xl flex items-center justify-center" style={{ border: `1px solid ${LINE}`, background: "#F2F7FA", fontFamily: F_MONO, color: TEAL, fontSize: 22 }}>
                    {initials}
                  </div>
                )}
                <label className="absolute -right-2 -bottom-2 p-1.5 rounded-full cursor-pointer" style={{ background: TEAL, color: "#fff" }} title="Upload profile picture">
                  <Camera size={13} />
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) => uploadAvatar(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
                <div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-1">Name</div>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2.5 rounded-xl" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }} />
                </div>
                <div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-1">Work title</div>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="HR Manager" className="w-full px-3 py-2.5 rounded-xl" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }} />
                </div>
                <div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-1">Phone</div>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." className="w-full px-3 py-2.5 rounded-xl" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }} />
                </div>
                <div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-1">Role</div>
                  <input value={user.role} readOnly className="w-full px-3 py-2.5 rounded-xl" style={{ border: `1px solid ${LINE}`, background: "#FAFCFF", color: MUTE, fontFamily: F_MONO, fontSize: 12 }} />
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={saveProfile}
                disabled={busy || !name.trim()}
                style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#fff", opacity: busy ? 0.6 : 1 }}
                className="px-4 py-2.5 rounded-xl uppercase tracking-wide flex items-center gap-2"
              >
                <Save size={13} /> Save profile
              </button>
              <label
                className="px-4 py-2.5 rounded-xl uppercase tracking-wide flex items-center gap-2 cursor-pointer"
                style={{ fontFamily: F_MONO, fontSize: 12, border: `1px solid ${TEAL}`, color: TEAL }}
              >
                <UploadCloud size={13} /> Upload picture
                <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => uploadAvatar(e.target.files?.[0] || null)} />
              </label>
            </div>
          </Panel>
        )}

        {activeSection === "security" && (
          <Panel style={{ padding: 24 }}>
            <Eyebrow color={GOLD}>Security</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 20, color: INK }} className="mt-1">Change password</div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-2 mb-4">
              Use a strong password with at least 8 characters.
            </div>

            <div className="space-y-3 max-w-xl">
              <input
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                type="password"
                placeholder="Current password"
                className="w-full px-3 py-2.5 rounded-xl"
                style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }}
              />
              <input
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                type="password"
                placeholder="New password"
                className="w-full px-3 py-2.5 rounded-xl"
                style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }}
              />

              <button
                onClick={changePassword}
                disabled={busy || !currentPassword || !newPassword}
                style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#fff", opacity: busy ? 0.6 : 1 }}
                className="px-4 py-2.5 rounded-xl uppercase tracking-wide flex items-center gap-2"
              >
                <KeyRound size={13} /> Update password
              </button>
            </div>
          </Panel>
        )}

        {activeSection === "role-permissions" && isAdmin && (
          <Panel style={{ padding: 24 }}>
            <Eyebrow color={GOLD}>Access policy</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 22, color: INK }} className="mt-1 flex items-center gap-2">
              <ShieldCheck size={18} color={TEAL} /> Role permissions matrix
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-2 mb-4">
              Central reference for least-privilege access enforced in both backend APIs and frontend actions.
            </div>

            <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
              <div className="grid" style={{ gridTemplateColumns: "1.2fr 1fr 1fr 1fr", background: "#F8FCFF", borderBottom: `1px solid ${LINE}` }}>
                <div className="px-3 py-2" style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>Capability</div>
                <div className="px-3 py-2" style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>HR Admin</div>
                <div className="px-3 py-2" style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>Payroll Operator</div>
                <div className="px-3 py-2" style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>Auditor</div>
              </div>

              {[
                ["Upload/Reprocess files", "Allowed", "Allowed", "Read-only"],
                ["Save header mappings", "Allowed", "Allowed", "Read-only"],
                ["Delete months/uploaded files", "Allowed", "Allowed", "Read-only"],
                ["User management", "Allowed", "Restricted", "Restricted"],
                ["View payroll analytics", "Allowed", "Allowed", "Allowed"],
              ].map((row) => (
                <div key={row[0]} className="grid" style={{ gridTemplateColumns: "1.2fr 1fr 1fr 1fr", borderBottom: `1px solid ${LINE}` }}>
                  <div className="px-3 py-2.5" style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{row[0]}</div>
                  <div className="px-3 py-2.5" style={{ fontFamily: F_MONO, fontSize: 11, color: row[1] === "Allowed" ? SAGE : RUST }}>{row[1]}</div>
                  <div className="px-3 py-2.5" style={{ fontFamily: F_MONO, fontSize: 11, color: row[2] === "Allowed" ? SAGE : RUST }}>{row[2]}</div>
                  <div className="px-3 py-2.5" style={{ fontFamily: F_MONO, fontSize: 11, color: row[3] === "Allowed" ? SAGE : RUST }}>{row[3]}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl px-3 py-3" style={{ border: `1px solid ${LINE}`, background: "#FBFCFF" }}>
              <div className="flex items-start gap-2">
                <UserCog size={15} color={TEAL} className="mt-0.5" />
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
                  API-level controls remain the source of truth. UI restrictions are an additional safety layer to prevent accidental unauthorized actions.
                </div>
              </div>
            </div>
          </Panel>
        )}

        {activeSection === "employees" && isAdmin && <EmployeesAdminPanel />}

        {error && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: RUST }}>{error}</div>}
        {notice && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: SAGE }}>{notice}</div>}
      </div>
    </div>
  );
}
