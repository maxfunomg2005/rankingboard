import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";

export default function Grades() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/grades/mine").then(r => setData(r.data)); }, []);
  if (!data) return <div className="text-slate-500">Loading…</div>;
  return (
    <div className="space-y-8">
      <div>
        <div className="label-uppercase">Auto-synced</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">My Grades</h1>
        <p className="text-slate-600 mt-1">Synced from the university grade system. Contact your academic advisor for corrections.</p>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="p-6 bg-navy text-white border-0">
          <div className="label-uppercase text-white/40">GPA</div>
          <div className="font-heading font-black text-6xl text-gold mt-1" data-testid="gpa-value">{data.gpa.toFixed(2)}</div>
          <div className="text-white/60 text-sm">{data.semester?.name}</div>
        </Card>
        <Card className="p-6">
          <div className="label-uppercase">Academic Points</div>
          <div className="font-heading font-black text-6xl text-navy mt-1">{data.academic_pts}<span className="text-slate-400 text-lg"> /40</span></div>
          <div className="text-xs text-slate-500 mt-2">GPA 4.0 → 40 · 3.5–3.9 → 30 · 3.0–3.4 → 20 · &lt; 3.0 → 10</div>
        </Card>
        <Card className="p-6">
          <div className="label-uppercase">Subjects</div>
          <div className="font-heading font-black text-6xl text-navy mt-1">{data.grades.length}</div>
          <div className="text-xs text-slate-500 mt-2">enrolled this semester</div>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr className="text-left">
              <th className="p-3 label-uppercase">Subject</th>
              <th className="p-3 label-uppercase text-right">Credits</th>
              <th className="p-3 label-uppercase text-right">Grade</th>
              <th className="p-3 label-uppercase text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {data.grades.map(g => (
              <tr key={g.id} className="border-b last:border-b-0">
                <td className="p-3 font-medium text-navy">{g.subject_name}</td>
                <td className="p-3 text-right">{g.credit_hours}</td>
                <td className="p-3 text-right font-bold text-navy">{g.grade_letter}</td>
                <td className="p-3 text-right text-gold font-bold">{g.grade_points.toFixed(1)}</td>
              </tr>
            ))}
            {data.grades.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No grades synced yet. Ask your admin to run a grade sync.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
