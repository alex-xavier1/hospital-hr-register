import { PF_RATE, PF_WAGE_CEILING } from "@/lib/constants";

export interface AttendanceInputs {
  basic: number;
  hra: number;
  da: number;
  allow: number;
  totalDays: number;
  lopDays: number;
  otHours: number;
}

export interface AttendanceComputed {
  presentDays: number;
  otAmount: number;
  gross: number;
  pf: number;
  tax: number;
  otherDed: number;
  deductions: number;
  net: number;
}

/** Turns Basic/HRA/DA/Allowances + attendance (total/LOP days, OT hours)
 *  into a full payslip: LOP is deducted pro-rata from Basic+DA, OT is paid
 *  at (Basic / 208 standard monthly hours) per hour, PF is 12% of Basic
 *  capped at the statutory wage ceiling, and a flat 5% tax applies above
 *  a ₹60,000 gross threshold (a simplified placeholder — swap in your
 *  hospital's actual slab logic here). */
export function computeFromAttendance(input: AttendanceInputs): AttendanceComputed {
  const { basic, hra, da, allow, totalDays, lopDays, otHours } = input;
  const presentDays = totalDays - lopDays;
  const perDay = (basic + da) / totalDays;
  const otAmount = otHours ? Math.round(otHours * (basic / 208)) : 0;
  const grossFull = basic + hra + da + allow;
  const lopDeduction = Math.round(perDay * lopDays);
  const gross = grossFull - lopDeduction + otAmount;

  const pf = Math.round(Math.min(basic, PF_WAGE_CEILING) * PF_RATE);
  const tax = gross > 60000 ? Math.round(gross * 0.05) : 0;
  const otherDed = 500;
  const deductions = pf + tax + otherDed;
  const net = gross - deductions;

  return { presentDays, otAmount, gross, pf, tax, otherDed, deductions, net };
}
