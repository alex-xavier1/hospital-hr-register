import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthData } from "@/types/payroll";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { F_MONO, F_SANS, GOLD, LINE, MUTE, TEAL } from "@/lib/constants";
import { fmt } from "@/lib/format";

interface TrendsTabProps {
  months: MonthData;
  order: string[];
}

export function TrendsTab({ months, order }: TrendsTabProps) {
  const data = order.map((label) => {
    const rows = months[label];
    return { month: label.split(" ")[0], net: rows.reduce((s, r) => s + r.net, 0), headcount: rows.length };
  });

  if (order.length < 2) {
    return (
      <Panel style={{ padding: 32 }} className="text-center">
        <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Upload at least two months to see trends.</div>
      </Panel>
    );
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Panel style={{ padding: 20 }}>
        <Eyebrow>Net payroll cost over time</Eyebrow>
        <div style={{ height: 260 }} className="mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="month" tick={{ fontFamily: F_MONO, fontSize: 11, fill: MUTE }} axisLine={{ stroke: LINE }} tickLine={false} />
              <YAxis
                tick={{ fontFamily: F_MONO, fontSize: 10, fill: MUTE }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontFamily: F_SANS, fontSize: 12, borderRadius: 4, border: `1px solid ${LINE}` }} />
              <Line type="monotone" dataKey="net" stroke={TEAL} strokeWidth={2.5} dot={{ fill: TEAL, r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <Panel style={{ padding: 20 }}>
        <Eyebrow>Headcount over time</Eyebrow>
        <div style={{ height: 260 }} className="mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="month" tick={{ fontFamily: F_MONO, fontSize: 11, fill: MUTE }} axisLine={{ stroke: LINE }} tickLine={false} />
              <YAxis tick={{ fontFamily: F_MONO, fontSize: 10, fill: MUTE }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ fontFamily: F_SANS, fontSize: 12, borderRadius: 4, border: `1px solid ${LINE}` }} />
              <Bar dataKey="headcount" fill={GOLD} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
