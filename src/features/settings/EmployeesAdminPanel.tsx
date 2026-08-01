import { useEffect, useMemo, useState } from "react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Panel } from "@/components/ui/Panel";
import {
  fetchEmployeeHistoryApi,
  fetchEmployeesApi,
  getEmployeePolicyApi,
  recomputeEmployeeActiveApi,
  updateEmployeeApi,
  updateEmployeePolicyApi,
  type EmployeeHistoryRecord,
  type EmployeeMasterRecord,
} from "@/lib/api";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, RUST, SAGE, TEAL } from "@/lib/constants";

function fmtNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return "-";
  return Number(value).toLocaleString("en-IN");
}

export function EmployeesAdminPanel() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [employees, setEmployees] = useState<EmployeeMasterRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [history, setHistory] = useState<EmployeeHistoryRecord[]>([]);
  const [policyWindow, setPolicyWindow] = useState(2);
  const [historyPageSize, setHistoryPageSize] = useState(25);

  const [editName, setEditName] = useState("");
  const [editDept, setEditDept] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editActive, setEditActive] = useState(true);

  const selected = useMemo(
    () => employees.find((e) => e.employee_id === selectedId) || null,
    [employees, selectedId]
  );

  const applySelectedToForm = (e: EmployeeMasterRecord | null) => {
    if (!e) {
      setEditName("");
      setEditDept("");
      setEditRole("");
      setEditActive(true);
      return;
    }
    setEditName(e.name || "");
    setEditDept(e.dept || "");
    setEditRole(e.role || "");
    setEditActive(Boolean(e.active));
  };

  const loadEmployees = async (query = q, pageNumber = page, perPage = pageSize, active = activeFilter) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchEmployeesApi({
        q: query.trim(),
        page: pageNumber,
        limit: perPage,
        active: active === "all" ? undefined : active === "active",
      });
      setEmployees(result.items);
      setTotalEmployees(result.total || 0);
      const nextSelected = result.items.find((x) => x.employee_id === selectedId) || result.items[0] || null;
      setSelectedId(nextSelected?.employee_id || "");
      applySelectedToForm(nextSelected);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load employee records");
    } finally {
      setLoading(false);
    }
  };

  const loadPolicy = async () => {
    try {
      const policy = await getEmployeePolicyApi();
      setPolicyWindow(policy.monthsWindow || 2);
    } catch {
      // Keep default value and avoid blocking the rest of the panel.
    }
  };

  const loadHistory = async (employeeId: string, limit = historyPageSize) => {
    if (!employeeId) {
      setHistory([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchEmployeeHistoryApi(employeeId, limit);
      setHistory(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load employee timeline");
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees("", 1, pageSize, activeFilter);
    loadPolicy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadEmployees(q, page, pageSize, activeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, activeFilter]);

  useEffect(() => {
    if (!selected) {
      setHistory([]);
      return;
    }
    applySelectedToForm(selected);
    loadHistory(selected.employee_id, historyPageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, historyPageSize]);

  const saveMaster = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateEmployeeApi(selected.employee_id, {
        name: editName.trim(),
        dept: editDept.trim(),
        role: editRole.trim(),
        active: editActive,
      });
      setEmployees((prev) => prev.map((p) => (p.employee_id === updated.employee_id ? updated : p)));
      setNotice(`Updated employee ${updated.employee_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update employee");
    } finally {
      setSaving(false);
    }
  };

  const savePolicy = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await updateEmployeePolicyApi(policyWindow);
      setPolicyWindow(result.monthsWindow);
      setNotice(
        `Inactivity rule updated to ${result.monthsWindow} month(s). Changed: ${result.summary.changed}, Active: ${result.summary.activeCount}, Inactive: ${result.summary.inactiveCount}`
      );
      await loadEmployees(q, page, pageSize, activeFilter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update inactivity rule");
    } finally {
      setSaving(false);
    }
  };

  const runRecompute = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await recomputeEmployeeActiveApi();
      setNotice(
        `Recomputed active status. Changed: ${result.summary.changed}, Active: ${result.summary.activeCount}, Inactive: ${result.summary.inactiveCount}`
      );
      await loadEmployees(q, page, pageSize, activeFilter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not recompute active status");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Panel style={{ padding: 24 }}>
        <Eyebrow color={GOLD}>Employee master</Eyebrow>
        <div style={{ fontFamily: F_SERIF, fontSize: 22, color: INK }} className="mt-1">Employee directory and timeline</div>
        <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-2 mb-4">
          Search employee records, maintain core profile fields, and inspect month-by-month payroll snapshots.
        </div>

        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5 mb-4">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">Join/Exit activity policy</div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-2">
            Employee is marked inactive if absent from the latest N uploaded months.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={24}
              value={policyWindow}
              onChange={(e) => setPolicyWindow(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
              className="px-3 py-2 rounded"
              style={{ width: 90, border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
            />
            <button
              onClick={savePolicy}
              disabled={saving}
              className="px-3 py-2 rounded uppercase tracking-wide"
              style={{ fontFamily: F_MONO, fontSize: 11, background: TEAL, color: "#fff", opacity: saving ? 0.6 : 1 }}
            >
              Save rule
            </button>
            <button
              onClick={runRecompute}
              disabled={saving}
              className="px-3 py-2 rounded uppercase tracking-wide"
              style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${TEAL}`, color: TEAL, opacity: saving ? 0.6 : 1 }}
            >
              Recompute now
            </button>
          </div>
        </div>

        {error && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: RUST }} className="mb-3">{error}</div>}
        {notice && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: SAGE }} className="mb-3">{notice}</div>}

        <div className="flex flex-wrap gap-2 mb-4">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by employee id, name, or dept"
            className="px-3 py-2 rounded-xl min-w-[280px]"
            style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13.5 }}
          />
          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl"
            style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
          >
            <option value="all">All status</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
          <select
            value={String(pageSize)}
            onChange={(e) => {
              setPageSize(Number(e.target.value) || 25);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl"
            style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
          >
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>Show {n}</option>
            ))}
          </select>
          <button
            onClick={() => {
              setPage(1);
              loadEmployees(q, 1, pageSize, activeFilter);
            }}
            disabled={loading}
            className="px-3 py-2 rounded-xl uppercase tracking-wide"
            style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#fff", opacity: loading ? 0.6 : 1 }}
          >
            Search
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>
            Showing {employees.length ? (page - 1) * pageSize + 1 : 0}-{Math.min((page - 1) * pageSize + employees.length, totalEmployees)} of {totalEmployees}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              style={{ fontFamily: F_MONO, fontSize: 11.5, border: `1px solid ${LINE}`, color: MUTE, opacity: page <= 1 ? 0.45 : 1 }}
              className="px-2.5 py-1.5 rounded uppercase tracking-wide"
            >
              Prev
            </button>
            <span style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>
              Page {page} / {Math.max(1, Math.ceil(totalEmployees / pageSize))}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(Math.max(1, Math.ceil(totalEmployees / pageSize)), p + 1))}
              disabled={page >= Math.max(1, Math.ceil(totalEmployees / pageSize))}
              style={{ fontFamily: F_MONO, fontSize: 11.5, border: `1px solid ${LINE}`, color: MUTE, opacity: page >= Math.max(1, Math.ceil(totalEmployees / pageSize)) ? 0.45 : 1 }}
              className="px-2.5 py-1.5 rounded uppercase tracking-wide"
            >
              Next
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-4">
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
            <div className="grid px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr 1fr 0.8fr", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>
              <div className="uppercase">Employee ID</div>
              <div className="uppercase">Name</div>
              <div className="uppercase">Dept</div>
              <div className="uppercase text-right">Status</div>
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              {employees.map((e) => {
                const active = selectedId === e.employee_id;
                return (
                  <button
                    key={e.employee_id}
                    onClick={() => setSelectedId(e.employee_id)}
                    className="grid w-full px-3 py-2.5 text-left"
                    style={{
                      gridTemplateColumns: "1fr 1fr 1fr 0.8fr",
                      borderBottom: `1px solid ${LINE}`,
                      background: active ? "#F1FAF8" : "#fff",
                    }}
                  >
                    <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: INK }}>{e.employee_id}</div>
                    <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{e.name || "-"}</div>
                    <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>{e.dept || "-"}</div>
                    <div className="text-right" style={{ fontFamily: F_MONO, fontSize: 10.5, color: e.active ? SAGE : RUST }}>
                      {e.active ? "active" : "inactive"}
                    </div>
                  </button>
                );
              })}
              {!employees.length && !loading && (
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="px-3 py-4">No employee records found.</div>
              )}
            </div>
          </div>

          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">Edit selected employee</div>
            {!selected && (
              <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>Select an employee from the list.</div>
            )}
            {selected && (
              <div className="space-y-2.5">
                <div style={{ fontFamily: F_MONO, fontSize: 11, color: INK }}>ID: {selected.employee_id}</div>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" className="w-full px-3 py-2 rounded" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13 }} />
                <input value={editDept} onChange={(e) => setEditDept(e.target.value)} placeholder="Department" className="w-full px-3 py-2 rounded" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13 }} />
                <input value={editRole} onChange={(e) => setEditRole(e.target.value)} placeholder="Role/Designation" className="w-full px-3 py-2 rounded" style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 13 }} />
                <label className="inline-flex items-center gap-2" style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>
                  <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} /> Active
                </label>
                <button
                  onClick={saveMaster}
                  disabled={saving}
                  className="px-3 py-2 rounded uppercase tracking-wide"
                  style={{ fontFamily: F_MONO, fontSize: 12, background: TEAL, color: "#fff", opacity: saving ? 0.6 : 1 }}
                >
                  Save employee
                </button>
              </div>
            )}
          </div>
        </div>
      </Panel>

      <Panel style={{ padding: 20 }}>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Employee timeline</div>
          <select
            value={String(historyPageSize)}
            onChange={(e) => setHistoryPageSize(Number(e.target.value) || 25)}
            className="px-3 py-1.5 rounded"
            style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 11.5 }}
          >
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>Latest {n}</option>
            ))}
          </select>
        </div>
        {!selected && <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>Choose an employee to view timeline.</div>}
        {selected && (
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
            <div className="grid px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr 0.8fr 0.8fr 1fr", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>
              <div className="uppercase">Month</div>
              <div className="uppercase">Dept / Role</div>
              <div className="uppercase text-right">Net</div>
              <div className="uppercase text-right">Present</div>
              <div className="uppercase">Status</div>
            </div>
            <div className="max-h-[340px] overflow-y-auto">
              {history.map((h) => (
                <div key={`${h.employee_id}-${h.month_label}`} className="grid px-3 py-2.5" style={{ gridTemplateColumns: "1fr 1fr 0.8fr 0.8fr 1fr", borderBottom: `1px solid ${LINE}` }}>
                  <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: INK }}>{h.month_label}</div>
                  <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{h.dept || "-"} / {h.role || "-"}</div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: INK, textAlign: "right" }}>{fmtNumber(h.net)}</div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: INK, textAlign: "right" }}>{fmtNumber(h.present_days)}</div>
                  <div style={{ fontFamily: F_MONO, fontSize: 11, color: h.payment_status ? SAGE : MUTE }}>{h.payment_status || "unknown"}</div>
                </div>
              ))}
              {!history.length && !loading && (
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="px-3 py-4">No timeline records available for this employee yet.</div>
              )}
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
