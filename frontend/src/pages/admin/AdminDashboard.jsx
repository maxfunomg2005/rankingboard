import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/admin/dashboard").then(r => setData(r.data)); }, []);
  if (!data) return <div className="text-slate-500">Loading…</div>;
  const s = data.stats;
  return (
    <div className="space-y-8 stagger-in">
      <div>
        <div className="label-uppercase">Admin Console</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Overview</h1>
        <p className="text-slate-600 mt-1">{data.semester?.name}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Total Students", s.total_students, "text-navy"],
          ["Pending", s.pending, "text-amber-600"],
          ["Approved (week)", s.approved_week, "text-emerald-600"],
          ["Rejected (week)", s.rejected_week, "text-red-600"],
        ].map(([l, v, c]) => (
          <Card key={l} className="p-5">
            <div className="label-uppercase">{l}</div>
            <div className={`font-heading font-black text-5xl mt-1 ${c}`}>{v}</div>
          </Card>
        ))}
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="font-heading font-bold text-navy text-2xl">Recent Submissions</div>
            <Link to="/admin/submissions"><Button variant="ghost" className="text-navy">Review all →</Button></Link>
          </div>
          <div className="space-y-2">
            {data.recent.map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 bg-slate-50 rounded">
                <div>
                  <div className="font-medium text-navy text-sm">{r.title}</div>
                  <div className="text-xs text-slate-500">{r.student?.name} · {r.category}</div>
                </div>
                <span className="text-[10px] uppercase font-bold text-slate-500">{r.status}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <div className="font-heading font-bold text-navy text-2xl mb-4">Top 10 Now</div>
          <div className="space-y-1">
            {data.top.map((t, i) => (
              <div key={t.student_id} className="flex items-center justify-between text-sm py-1.5">
                <div className="flex items-center gap-2"><span className="font-bold text-navy w-6">#{i+1}</span><span>{t.student?.name}</span></div>
                <span className="font-bold text-gold">{t.total_pts.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
