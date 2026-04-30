import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export default function SuperAnnouncements() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", body: "", is_urgent: false, expires_at: "" });
  const load = async () => { const { data } = await api.get("/announcements"); setItems(data); };
  useEffect(() => { load(); }, []);
  const create = async () => {
    if (!form.title || !form.body) return toast.error("Title and body required");
    const payload = { ...form };
    if (payload.expires_at) payload.expires_at = new Date(payload.expires_at).toISOString();
    else payload.expires_at = null;
    await api.post("/superadmin/announcements", payload);
    setForm({ title: "", body: "", is_urgent: false, expires_at: "" });
    toast.success("Announcement posted"); load();
  };
  const del = async (id) => { await api.delete(`/superadmin/announcements/${id}`); load(); };
  return (
    <div className="space-y-6">
      <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Announcements</h1>
      <Card className="p-6 space-y-4">
        <Input placeholder="Title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} data-testid="ann-title" />
        <Textarea placeholder="Body" rows={3} value={form.body} onChange={e => setForm({...form, body: e.target.value})} data-testid="ann-body" />
        <div className="flex items-center gap-4">
          <Input type="datetime-local" value={form.expires_at} onChange={e => setForm({...form, expires_at: e.target.value})} className="w-64" />
          <div className="flex items-center gap-2"><Switch checked={form.is_urgent} onCheckedChange={(v) => setForm({...form, is_urgent: v})} data-testid="urgent-switch" /><span className="text-sm">Mark as urgent</span></div>
          <Button onClick={create} className="bg-navy hover:bg-[#1e3a5f] text-white ml-auto" data-testid="post-ann-btn">Post</Button>
        </div>
      </Card>
      <div className="space-y-3">
        {items.map(a => (
          <Card key={a.id} className={`p-5 ${a.is_urgent ? "border-gold bg-amber-50/40" : ""}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-heading font-bold text-navy text-xl">{a.title} {a.is_urgent && <span className="text-gold text-xs">URGENT</span>}</div>
                <div className="text-slate-600 mt-1">{a.body}</div>
                <div className="text-xs text-slate-400 mt-2">Posted {new Date(a.created_at).toLocaleString()}{a.expires_at && ` · Expires ${new Date(a.expires_at).toLocaleDateString()}`}</div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => del(a.id)} className="text-red-600">Delete</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
