import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const load = async () => { const { data } = await api.get("/admin/students"); setStudents(data); };
  useEffect(() => { load(); }, []);
  const toggle = async (uid) => { await api.post(`/admin/students/${uid}/toggle`); toast.success("Updated"); load(); };
  const filtered = students.filter(s => !search || (s.name + s.student_id).toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Students</h1>
        <Input placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} className="w-64" />
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr className="text-left">
              <th className="p-3 label-uppercase">Name</th>
              <th className="p-3 label-uppercase">ID</th>
              <th className="p-3 label-uppercase">Faculty</th>
              <th className="p-3 label-uppercase">Year</th>
              <th className="p-3 label-uppercase text-right">Rank</th>
              <th className="p-3 label-uppercase text-right">Score</th>
              <th className="p-3 label-uppercase">Status</th>
              <th className="p-3 label-uppercase"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(s => (
              <tr key={s.user_id} className="border-b last:border-b-0">
                <td className="p-3 font-medium text-navy">{s.name}</td>
                <td className="p-3 text-slate-500">{s.student_id}</td>
                <td className="p-3 text-slate-600">{s.faculty}</td>
                <td className="p-3 text-slate-600">{s.year_of_study}</td>
                <td className="p-3 text-right font-bold text-navy">#{s.rank || "—"}</td>
                <td className="p-3 text-right text-gold font-bold">{s.total_pts?.toFixed(1)}</td>
                <td className="p-3"><span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${s.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{s.is_active ? "active" : "inactive"}</span></td>
                <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => toggle(s.user_id)}>{s.is_active ? "Deactivate" : "Activate"}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
