import React, { useEffect, useState } from "react";
import { api, BACKEND_URL } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export default function AdminSubmissions() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState({ status: "pending", category: "all", search: "" });
  const [active, setActive] = useState(null);
  const [pts, setPts] = useState(0);
  const [reason, setReason] = useState("");

  const load = async () => {
    const { data } = await api.get("/admin/submissions", { params: filter });
    setItems(data);
  };
  useEffect(() => { load(); }, [filter]);

  const open = (s) => { setActive(s); setPts(s.suggested_pts); setReason(""); };
  const approve = async () => {
    try {
      await api.post(`/admin/submissions/${active.id}/approve`, { points_awarded: Number(pts) });
      toast.success("Approved");
      setActive(null); load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };
  const reject = async () => {
    if (!reason.trim()) return toast.error("Reason required");
    try {
      await api.post(`/admin/submissions/${active.id}/reject`, { reason });
      toast.success("Rejected");
      setActive(null); load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  return (
    <div className="space-y-6 stagger-in">
      <div>
        <div className="label-uppercase">Admin Task</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Review Submissions</h1>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tabs value={filter.status} onValueChange={(v) => setFilter({...filter, status: v})}>
          <TabsList>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="approved">Approved</TabsTrigger>
            <TabsTrigger value="rejected">Rejected</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={filter.category} onValueChange={v => setFilter({...filter, category: v})}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="social">Social</SelectItem>
            <SelectItem value="sports">Sports</SelectItem>
            <SelectItem value="courses">Courses</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="Search by name or ID" value={filter.search} onChange={e => setFilter({...filter, search: e.target.value})} className="w-64" data-testid="admin-search" />
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr className="text-left">
              <th className="p-3 label-uppercase">Student</th>
              <th className="p-3 label-uppercase">Title</th>
              <th className="p-3 label-uppercase">Category</th>
              <th className="p-3 label-uppercase">Date</th>
              <th className="p-3 label-uppercase">Status</th>
              <th className="p-3 label-uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map(s => (
              <tr key={s.id} className="border-b last:border-b-0 hover:bg-slate-50" data-testid={`admin-sub-${s.id}`}>
                <td className="p-3"><div className="font-medium text-navy">{s.student?.name}</div><div className="text-xs text-slate-500">{s.student?.student_id} · {s.student?.faculty}</div></td>
                <td className="p-3 text-navy">{s.title}</td>
                <td className="p-3 capitalize text-slate-600">{s.category}</td>
                <td className="p-3 text-slate-500">{new Date(s.date_achieved).toLocaleDateString()}</td>
                <td className="p-3"><span className={`px-2 py-0.5 text-[10px] uppercase font-bold rounded-full ${s.status==='approved'?'bg-emerald-100 text-emerald-700':s.status==='rejected'?'bg-red-100 text-red-700':'bg-amber-100 text-amber-700'}`}>{s.status}</span></td>
                <td className="p-3 text-right"><Button variant="outline" size="sm" onClick={() => open(s)} data-testid={`review-${s.id}`}>Review</Button></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={6} className="p-10 text-center text-slate-500">No submissions match the filter</td></tr>}
          </tbody>
        </table>
      </Card>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-2xl">
          {active && (
            <>
              <DialogHeader><DialogTitle className="font-heading">{active.title}</DialogTitle></DialogHeader>
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div><span className="text-slate-500">Student:</span> <b>{active.student?.name}</b></div>
                <div><span className="text-slate-500">ID:</span> {active.student?.student_id}</div>
                <div><span className="text-slate-500">Faculty:</span> {active.student?.faculty}</div>
                <div><span className="text-slate-500">Category:</span> <b className="capitalize">{active.category}</b></div>
                <div><span className="text-slate-500">Type:</span> {active.achievement_type}</div>
                <div><span className="text-slate-500">Org:</span> {active.organization}</div>
                <div><span className="text-slate-500">Date:</span> {new Date(active.date_achieved).toLocaleDateString()}</div>
                <div><span className="text-slate-500">Suggested:</span> <b className="text-gold">+{active.suggested_pts} pts</b></div>
              </div>
              {active.description && <div className="text-sm bg-slate-50 p-3 rounded">{active.description}</div>}
              {active.file_path && (
                <div className="border rounded p-2">
                  {active.file_type?.startsWith("image/") ? (
                    <img src={`${BACKEND_URL}/api/files/${active.file_path}`} alt="cert" className="max-h-64 mx-auto" />
                  ) : (
                    <a href={`${BACKEND_URL}/api/files/${active.file_path}`} target="_blank" rel="noreferrer" className="text-navy underline">View file: {active.file_name}</a>
                  )}
                </div>
              )}
              <div>
                <label className="label-uppercase">Points to award</label>
                <Input type="number" value={pts} onChange={e => setPts(e.target.value)} data-testid="award-pts" />
              </div>
              <div>
                <label className="label-uppercase">Rejection reason (required to reject)</label>
                <Textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} data-testid="reject-reason" />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setActive(null)}>Cancel</Button>
                <Button variant="destructive" onClick={reject} data-testid="reject-btn">Reject</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={approve} data-testid="approve-btn">Approve</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
