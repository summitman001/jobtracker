"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type StatusChartDatum = { label: string; count: number };

const ROW_HEIGHT = 34;

export function StatusChart({ data }: { data: StatusChartDatum[] }) {
  return (
    <>
      <div role="img" aria-label="Başvuruların duruma göre dağılımı (ayrıntılı tablo aşağıda)" style={{ height: data.length * ROW_HEIGHT + 8 }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: data.length * ROW_HEIGHT }}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }} barCategoryGap={8}>
            <XAxis type="number" hide allowDecimals={false} domain={[0, "dataMax"]} />
            <YAxis type="category" dataKey="label" width={128} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
              contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
              formatter={(value) => [`${value} başvuru`, ""]}
              separator=""
            />
            <Bar dataKey="count" fill="var(--primary)" radius={[0, 4, 4, 0]} barSize={14} isAnimationActive={false}>
              <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Duruma göre başvuru sayısı</caption>
        <thead>
          <tr>
            <th>Durum</th>
            <th>Sayı</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
