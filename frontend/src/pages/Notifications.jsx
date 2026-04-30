import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Notifications() {
  const [items, setItems] = useState([]);
  const load = async () => { const { data } = await api.get("/notifications"); setItems(data.items); };
  useEffect(() => { load(); }, []);
  const markAll = async () => { await api.post("/notifications/read-all"); load(); };
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Notifications</h1>
        <Button variant="outline" onClick={markAll} data-testid="mark-all-read-btn">Mark all read</Button>
      </div>
      <Card>
        {items.length === 0 && <div className="p-10 text-center text-slate-500">No notifications</div>}
        {items.map(n => (
          <div key={n.id} className={`p-4 border-b last:border-b-0 ${!n.is_read ? "bg-amber-50/40" : ""}`}>
            <div className="text-navy">{n.message}</div>
            <div className="text-xs text-slate-500 mt-1">{new Date(n.created_at).toLocaleString()}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}
