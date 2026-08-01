import { useState } from "react";
import { AlertTriangle, Plus, Trash2, X } from "lucide-react";
import type { LicenseRecord } from "@/types/payroll";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { F_MONO, F_SANS, GOLD, INK, LINE, MUTE, RUST, TEAL } from "@/lib/constants";
import { licenseStatus } from "@/lib/payroll/licenses";

interface LicensesTabProps {
  licenses: LicenseRecord[];
  onSave: (list: LicenseRecord[]) => void;
}

const EMPTY_FORM = { employeeId: "", employeeName: "", type: "", issueDate: "", expiryDate: "" };

export function LicensesTab({ licenses, onSave }: LicensesTabProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);

  const add = () => {
    if (!form.employeeName || !form.type || !form.expiryDate) return;
    const rec: LicenseRecord = { key: `L${Date.now()}`, ...form };
    onSave([...licenses, rec]);
    setForm(EMPTY_FORM);
    setShowForm(false);
  };
  const remove = (key: string) => onSave(licenses.filter((l) => l.key !== key));

  const sorted = [...licenses].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  const expiring = sorted.filter((l) => licenseStatus(l.expiryDate).status !== "valid");

  return (
    <div>
      {expiring.length > 0 && (
        <Panel style={{ padding: 16, background: "#FFFBF3" }} className="mb-6 flex items-start gap-3">
          <AlertTriangle size={18} color={GOLD} style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: "#4A453B" }}>
            {expiring.length} license{expiring.length === 1 ? "" : "s"} expired or expiring within 60 days &mdash; renew
            before scheduling affected staff for duty where certification is required.
          </div>
        </Panel>
      )}

      <div className="flex items-center justify-between mb-4">
        <Eyebrow>
          {licenses.length} record{licenses.length === 1 ? "" : "s"}
        </Eyebrow>
        <button
          onClick={() => setShowForm((s) => !s)}
          style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#FBF9F4" }}
          className="flex items-center gap-2 px-3.5 py-2 rounded uppercase tracking-wide"
        >
          {showForm ? <X size={13} /> : <Plus size={13} />} {showForm ? "Cancel" : "Add record"}
        </button>
      </div>

      {showForm && (
        <Panel style={{ padding: 20 }} className="mb-6">
          <div className="grid md:grid-cols-2 gap-3">
            <input
              placeholder="Employee ID"
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }}
              className="px-3 py-2 rounded"
            />
            <input
              placeholder="Employee name"
              value={form.employeeName}
              onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
              style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }}
              className="px-3 py-2 rounded"
            />
            <input
              placeholder="License / certification type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }}
              className="px-3 py-2 rounded md:col-span-2"
            />
            <label style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="flex flex-col gap-1">
              Issue date
              <input
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }}
                className="px-3 py-2 rounded"
              />
            </label>
            <label style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="flex flex-col gap-1">
              Expiry date
              <input
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                style={{ fontFamily: F_SANS, fontSize: 13, border: `1px solid ${LINE}` }}
                className="px-3 py-2 rounded"
              />
            </label>
          </div>
          <button
            onClick={add}
            style={{ fontFamily: F_MONO, fontSize: 12, color: TEAL, border: `1px solid ${TEAL}` }}
            className="mt-4 px-3.5 py-2 rounded uppercase tracking-wide"
          >
            Save record
          </button>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <div className="hidden md:block">
          <div className="overflow-x-auto">
            <div className="min-w-[940px]">
              <div
                className="grid px-4 py-2.5 gap-3"
                style={{ gridTemplateColumns: "1.4fr 1.4fr 1fr 1fr 1fr auto", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.08em", color: MUTE }}
              >
                <div className="uppercase">Employee</div>
                <div className="uppercase">Certification</div>
                <div className="uppercase">Issued</div>
                <div className="uppercase">Expires</div>
                <div className="uppercase">Status</div>
                <div />
              </div>
              {sorted.length === 0 ? (
                <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="px-4 py-8 text-center">
                  No license records yet.
                </div>
              ) : (
                sorted.map((l) => {
                  const st = licenseStatus(l.expiryDate);
                  return (
                    <div
                      key={l.key}
                      style={{ borderBottom: `1px solid ${LINE}`, gridTemplateColumns: "1.4fr 1.4fr 1fr 1fr 1fr auto" }}
                      className="grid items-center px-4 py-3 gap-3"
                    >
                      <div>
                        <div style={{ fontFamily: F_SANS, fontSize: 13.5, color: INK }}>{l.employeeName}</div>
                        <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }}>{l.employeeId}</div>
                      </div>
                      <div style={{ fontFamily: F_SANS, fontSize: 13, color: "#4A453B" }}>{l.type}</div>
                      <div style={{ fontFamily: F_MONO, fontSize: 12, color: "#4A453B" }}>{l.issueDate || "—"}</div>
                      <div style={{ fontFamily: F_MONO, fontSize: 12, color: "#4A453B" }}>{l.expiryDate}</div>
                      <div>
                        <span style={{ background: st.bg, color: st.color, fontFamily: F_MONO, fontSize: 11 }} className="px-2 py-1 rounded uppercase tracking-wide">
                          {st.label}
                        </span>
                      </div>
                      <button onClick={() => remove(l.key)} style={{ color: RUST }} className="p-1.5 rounded hover:bg-black/5">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="md:hidden">
          {sorted.length === 0 ? (
            <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="px-4 py-8 text-center">
              No license records yet.
            </div>
          ) : (
            sorted.map((l) => {
              const st = licenseStatus(l.expiryDate);
              return (
                <div key={l.key} className="px-4 py-3" style={{ borderBottom: `1px solid ${LINE}` }}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div style={{ fontFamily: F_SANS, fontSize: 13.5, color: INK }}>{l.employeeName}</div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }}>{l.employeeId}</div>
                    </div>
                    <button onClick={() => remove(l.key)} style={{ color: RUST }} className="p-1.5 rounded hover:bg-black/5">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: "#4A453B" }} className="mt-1">{l.type}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2" style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>
                    <span>Issued: {l.issueDate || "—"}</span>
                    <span>Expires: {l.expiryDate}</span>
                    <span style={{ background: st.bg, color: st.color }} className="px-2 py-1 rounded uppercase tracking-wide">{st.label}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Panel>
    </div>
  );
}
