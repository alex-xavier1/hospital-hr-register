import { useEffect, useState } from "react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Panel } from "@/components/ui/Panel";
import {
  createUserApi,
  fetchUsersApi,
  resetUserPasswordApi,
  setUserActiveApi,
  type AdminUserRecord,
} from "@/lib/api";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, RUST, SAGE, TEAL } from "@/lib/constants";

type UserRole = "hr_admin" | "payroll_operator" | "auditor";

export function AdminUsersPanel() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("payroll_operator");

  const [resetEmail, setResetEmail] = useState("");
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchUsersApi();
      setUsers(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const createUser = async () => {
    if (!newEmail.trim() || !newName.trim() || !newPassword.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await createUserApi({
        email: newEmail.trim().toLowerCase(),
        name: newName.trim(),
        password: newPassword,
        role: newRole,
      });
      setNotice(`Created user ${newEmail.trim().toLowerCase()}`);
      setNewEmail("");
      setNewName("");
      setNewPassword("");
      await loadUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create user");
    } finally {
      setLoading(false);
    }
  };

  const submitPasswordReset = async () => {
    if (!resetEmail.trim() || !resetPasswordValue.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await resetUserPasswordApi(resetEmail.trim().toLowerCase(), resetPasswordValue);
      setNotice(`Password reset for ${resetEmail.trim().toLowerCase()}`);
      setResetPasswordValue("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reset password");
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async (u: AdminUserRecord) => {
    if (u.role === "hr_admin") {
      setNotice("Admin accounts are protected and cannot be deactivated here.");
      return;
    }
    if (u.active) {
      const ok = window.confirm(`Deactivate ${u.email}? They will not be able to log in.`);
      if (!ok) return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await setUserActiveApi(u.id, !u.active);
      setUsers((prev) => prev.map((p) => (p.id === u.id ? updated : p)));
      setNotice(`${updated.email} is now ${updated.active ? "active" : "inactive"}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update user status");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Panel style={{ padding: 24 }} className="mb-6">
      <Eyebrow color={GOLD}>Admin controls</Eyebrow>
      <div style={{ fontFamily: F_SERIF, fontSize: 18, color: INK }} className="mt-1 mb-3">
        Users and credentials
      </div>

      <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-4">
        Create users, reset passwords, and activate/deactivate accounts without leaving the app.
      </div>

      {error && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: RUST }} className="mb-3">{error}</div>}
      {notice && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: SAGE }} className="mb-3">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">Create user</div>
          <div className="space-y-2">
            <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }} className="w-full px-3 py-2 rounded" />
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Display name" style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }} className="w-full px-3 py-2 rounded" />
            <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Temporary password" type="password" style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }} className="w-full px-3 py-2 rounded" />
            <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)} style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}`, background: "#fff" }} className="w-full px-3 py-2 rounded">
              <option value="hr_admin">hr_admin</option>
              <option value="payroll_operator">payroll_operator</option>
              <option value="auditor">auditor</option>
            </select>
            <button onClick={createUser} disabled={loading || !newEmail || !newName || !newPassword} style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#FBF9F4", opacity: loading ? 0.6 : 1 }} className="px-3 py-2 rounded uppercase tracking-wide">
              Create user
            </button>
          </div>
        </div>

        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">Reset password</div>
          <div className="space-y-2">
            <input value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="User email" style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }} className="w-full px-3 py-2 rounded" />
            <input value={resetPasswordValue} onChange={(e) => setResetPasswordValue(e.target.value)} placeholder="New password" type="password" style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }} className="w-full px-3 py-2 rounded" />
            <button onClick={submitPasswordReset} disabled={loading || !resetEmail || !resetPasswordValue} style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#FBF9F4", opacity: loading ? 0.6 : 1 }} className="px-3 py-2 rounded uppercase tracking-wide">
              Reset password
            </button>
          </div>
        </div>
      </div>

      <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid px-3 py-2" style={{ gridTemplateColumns: "1.3fr 1fr 1fr 0.8fr", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.08em", color: MUTE }}>
              <div className="uppercase">Email</div>
              <div className="uppercase">Name</div>
              <div className="uppercase">Role</div>
              <div className="uppercase text-right">Status</div>
            </div>

            {users.map((u) => (
              <div key={u.id} className="grid items-center px-3 py-2.5" style={{ gridTemplateColumns: "1.3fr 1fr 1fr 0.8fr", borderBottom: `1px solid ${LINE}` }}>
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{u.email}</div>
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{u.name}</div>
                <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>{u.role}</div>
                <div className="text-right">
                  {u.role === "hr_admin" ? (
                    <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: GOLD, border: `1px solid ${GOLD}`, background: "rgba(182,126,46,0.1)" }} className="px-2 py-1 rounded uppercase tracking-wide">
                      Protected
                    </span>
                  ) : (
                    <button onClick={() => toggleActive(u)} disabled={loading} style={{ fontFamily: F_MONO, fontSize: 11, color: u.active ? RUST : SAGE, border: `1px solid ${u.active ? RUST : SAGE}`, opacity: loading ? 0.6 : 1 }} className="px-2 py-1 rounded uppercase tracking-wide">
                      {u.active ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {users.length === 0 && !loading && (
              <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="px-3 py-4">No users found.</div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}
