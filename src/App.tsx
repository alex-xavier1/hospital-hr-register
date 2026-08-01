import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/layout/Header";
import { TabNav, type TabKey } from "@/components/layout/TabNav";
import { useHrRegister } from "@/hooks/useHrRegister";
import { useAuth } from "@/hooks/useAuth";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { F_MONO, F_SANS, MUTE, PAPER } from "@/lib/constants";
import { HomeTab } from "@/features/home/HomeTab";
import { AdminTab } from "@/features/admin/AdminTab";
import { LibraryTab } from "@/features/library/LibraryTab";
import { AttendanceTab } from "@/features/attendance/AttendanceTab";
import { ReconcileTab } from "@/features/reconcile/ReconcileTab";
import { TrendsTab } from "@/features/trends/TrendsTab";
import { AnomaliesTab } from "@/features/anomalies/AnomaliesTab";
import { PayslipsTab } from "@/features/payslips/PayslipsTab";
import { LicensesTab } from "@/features/licenses/LicensesTab";
import { SettingsTab, type SettingsSectionKey } from "@/features/settings/SettingsTab";

function isTabKey(value: string): value is TabKey {
  return ["home", "library", "attendance", "reconcile", "trends", "anomalies", "payslips", "licenses", "admin", "settings"].includes(value);
}

function isSettingsSection(value: string): value is SettingsSectionKey {
  return ["profile", "security", "role-permissions", "employees"].includes(value);
}

function getRouteFromLocation(): { tab: TabKey; section: SettingsSectionKey } {
  const parts = window.location.pathname
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);

  const pathTab = parts[0] || "";
  const pathSection = parts[1] || "";

  if (isTabKey(pathTab)) {
    return {
      tab: pathTab,
      section: pathTab === "settings" && isSettingsSection(pathSection) ? pathSection : "profile",
    };
  }

  // Backward compatibility for legacy links like ?tab=settings&section=security.
  const q = new URLSearchParams(window.location.search);
  const raw = String(q.get("tab") || "").trim();
  const rawSection = String(q.get("section") || "").trim();
  return {
    tab: isTabKey(raw) ? raw : "home",
    section: isSettingsSection(rawSection) ? rawSection : "profile",
  };
}

export default function App() {
  const auth = useAuth();
  const {
    ready,
    months,
    order,
    licenses,
    headerAliases,
    unmappedHeaders,
    observedHeaders,
    uploadedFiles,
    busy,
    error,
    liveNotice,
    addMonths,
    deleteMonth,
    removeUploadedFile,
    loadSampleData,
    reprocessUploads,
    addHeaderAlias,
    saveLicenses,
    hasData,
  } = useHrRegister();
  const [tab, setTab] = useState<TabKey>(() => getRouteFromLocation().tab);
  const [settingsSection, setSettingsSection] = useState<SettingsSectionKey>(() => getRouteFromLocation().section);
  const prevAuthRef = useRef<boolean | null>(null);

  useEffect(() => {
    const onPop = () => {
      const route = getRouteFromLocation();
      setTab(route.tab);
      setSettingsSection(route.section);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (tab === "settings") {
      url.pathname = `/settings/${settingsSection}`;
    } else if (tab === "home") {
      url.pathname = "/home";
    } else {
      url.pathname = `/${tab}`;
    }
    url.searchParams.delete("tab");
    url.searchParams.delete("section");
    window.history.replaceState({}, "", url.toString());
  }, [tab, settingsSection]);

  useEffect(() => {
    if (!auth.ready) return;
    const prev = prevAuthRef.current;
    const next = Boolean(auth.user);
    if (prev === false && next === true) {
      setTab("home");
      setSettingsSection("profile");
    }
    prevAuthRef.current = next;
  }, [auth.ready, auth.user]);

  useEffect(() => {
    if (!auth.user) return;
    if (auth.user.role !== "hr_admin" && tab === "admin") {
      setTab("home");
      return;
    }
    if (auth.user.role !== "hr_admin" && (settingsSection === "role-permissions" || settingsSection === "employees")) {
      setSettingsSection("profile");
    }
  }, [auth.user, settingsSection, tab]);

  if (!auth.ready) {
    return (
      <div
        style={{ background: PAPER, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_SANS, color: MUTE }}
      >
        Loading secure session&hellip;
      </div>
    );
  }

  if (!auth.user) {
    return <LoginScreen onLogin={auth.login} onSignup={auth.signup} error={auth.error} />;
  }

  if (!ready) {
    return (
      <div
        style={{ background: PAPER, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_SANS, color: MUTE }}
      >
        Loading&hellip;
      </div>
    );
  }

  return (
    <div style={{ background: "transparent", minHeight: "100vh" }} className="w-full">
      <Header userName={auth.user.name} role={auth.user.role} avatarUrl={auth.user.avatarUrl} onLogout={auth.logout} />
      <TabNav active={tab} onChange={setTab} role={auth.user.role} />
      {liveNotice && (
        <div
          style={{
            position: "fixed",
            top: 20,
            right: 16,
            zIndex: 50,
            background: "linear-gradient(135deg, #084B57, #0D7A77)",
            color: "#EFFFFF",
            fontFamily: F_MONO,
            fontSize: 12,
            letterSpacing: "0.04em",
            padding: "10px 14px",
            borderRadius: 12,
            border: "1px solid rgba(234,247,246,0.35)",
            boxShadow: "0 12px 24px rgba(8, 75, 87, 0.35)",
          }}
        >
          SYNC | {liveNotice}
        </div>
      )}

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <div key={tab} className="screen-enter mt-6">
          {tab === "home" && auth.user && (
            <HomeTab
              userName={auth.user.name}
              role={auth.user.role}
              monthsCount={order.length}
              uploadedFilesCount={uploadedFiles.length}
              months={months}
              order={order}
              licenses={licenses}
              unmappedHeaderCount={unmappedHeaders.length}
              onOpenLibrary={() => setTab("library")}
              onOpenSettings={() => {
                setTab("settings");
                setSettingsSection("profile");
              }}
            />
          )}
          {tab === "library" && (
            <LibraryTab
              order={order}
              onAdd={addMonths}
              onDelete={deleteMonth}
              onRemoveUploadedFile={removeUploadedFile}
              onSample={loadSampleData}
              onReprocess={reprocessUploads}
              onAddHeaderAlias={addHeaderAlias}
              headerAliases={headerAliases}
              unmappedHeaders={unmappedHeaders}
              observedHeaders={observedHeaders}
              uploadedFiles={uploadedFiles}
              role={auth.user.role}
              canOperate={auth.user.role === "hr_admin" || auth.user.role === "payroll_operator"}
              isAdmin={auth.user.role === "hr_admin"}
              hasSample={hasData}
              busy={busy}
              error={error}
            />
          )}
          {tab === "attendance" && <AttendanceTab months={months} order={order} />}
          {tab === "reconcile" && <ReconcileTab months={months} order={order} />}
          {tab === "trends" && <TrendsTab months={months} order={order} />}
          {tab === "anomalies" && <AnomaliesTab months={months} order={order} />}
          {tab === "payslips" && <PayslipsTab months={months} order={order} />}
          {tab === "licenses" && <LicensesTab licenses={licenses} onSave={saveLicenses} />}
          {tab === "admin" && auth.user.role === "hr_admin" && <AdminTab />}
          {tab === "settings" && auth.user && (
            <SettingsTab
              user={auth.user}
              activeSection={settingsSection}
              onSectionChange={setSettingsSection}
              onUserUpdated={auth.applyUser}
            />
          )}
        </div>
      </div>
    </div>
  );
}
