import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { AdminUsersPanel } from "@/features/library/AdminUsersPanel";
import { F_SANS, F_SERIF, GOLD, INK, MUTE } from "@/lib/constants";

export function AdminTab() {
  return (
    <div className="space-y-5 fade-in-up">
      <Panel style={{ padding: 22 }}>
        <Eyebrow color={GOLD}>Administration</Eyebrow>
        <div style={{ fontFamily: F_SERIF, fontSize: 24, color: INK }} className="mt-1">
          User management and governance controls
        </div>
        <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-2">
          This section is restricted to HR admins. Manage user accounts and credentials separately from operational data tabs.
        </div>
      </Panel>

      <AdminUsersPanel />
    </div>
  );
}
