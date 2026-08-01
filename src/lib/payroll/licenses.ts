import type { LicenseStatus } from "@/types/payroll";
import { GOLD, RUST, RUST_SOFT, SAGE, SAGE_SOFT } from "@/lib/constants";

/** Classifies a certification/license by its expiry date: expired,
 *  expiring within 60 days, or valid. */
export function licenseStatus(expiryDate: string): LicenseStatus {
  const today = new Date();
  const exp = new Date(expiryDate);
  const days = Math.round((exp.getTime() - today.getTime()) / 86400000);

  if (days < 0) return { status: "expired", days, color: RUST, bg: RUST_SOFT, label: "Expired" };
  if (days <= 60) return { status: "expiring", days, color: GOLD, bg: "#FBF3E2", label: `Expires in ${days}d` };
  return { status: "valid", days, color: SAGE, bg: SAGE_SOFT, label: "Valid" };
}
