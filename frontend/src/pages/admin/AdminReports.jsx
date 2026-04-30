import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const BAR_RADIUS = [4, 4, 0, 0];

export default function AdminReports() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/admin/reports")
      .then(r => setData(r.data))
      .catch(err => console.error("Failed to load reports:", err));
  }, []);
  if (!data) return <div className="text-slate-500">Loading…</div>;
  const distData = data.distribution.map((v, i) => ({ name: `${i * 10}-${i * 10 + 9}`, count: v }));
  const catData = Object.entries(data.category_avg).map(([k, v]) => ({ name: k, value: v }));
  return (
    <div className="space-y-6">
      <div>
        <div className="label-uppercase">Analytics</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Reports</h1>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="font-heading font-bold text-navy text-xl mb-4">Score Distribution</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={distData}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" fill="#0a1628" radius={BAR_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-6">
          <div className="font-heading font-bold text-navy text-xl mb-4">Category Averages</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={catData}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Bar dataKey="value" fill="#d4a017" radius={BAR_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <div className="font-heading font-bold text-navy text-xl mb-4">Faculty Comparison</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.faculty}>
              <XAxis dataKey="faculty" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Bar dataKey="avg" fill="#1e3a5f" radius={BAR_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card className="p-6">
        <div className="font-heading font-bold text-navy text-xl mb-4">Top Nominees</div>
        <table className="w-full text-sm">
          <thead className="border-b">
            <tr className="text-left">
              <th className="p-2 label-uppercase">#</th>
              <th className="p-2 label-uppercase">Student</th>
              <th className="p-2 label-uppercase text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.top_nominees.map((t, i) => (
              <tr key={t.student_id} className="border-b last:border-b-0">
                <td className="p-2 font-bold">#{i + 1}</td>
                <td className="p-2">{t.student_id}</td>
                <td className="p-2 text-right text-gold font-bold">{t.total_pts.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
