import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";

export default function AdminGradeSync() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const load = async () => { const { data } = await api.get("/admin/sync-log"); setLogs(data); };
  useEffect(() => { load(); }, []);
  const run = async () => {
    setLoading(true);
    try { const { data } = await api.post("/admin/grade-sync"); toast.success(`Synced ${data.updated} student records`); load(); }
    catch (e) { toast.error("Sync failed"); }
    finally { setLoading(false); }
  };
  return (
    <div className="space-y-6">
      <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Grade Sync</h1>
      <Card className="p-6 flex items-center justify-between">
        <div>
          <div className="label-uppercase">Last sync</div>
          <div className="font-heading font-bold text-navy text-2xl">{logs[0] ? new Date(logs[0].ran_at).toLocaleString() : "Never"}</div>
        </div>
        <Button onClick={run} disabled={loading} className="bg-gold text-navy hover:bg-amber-500" data-testid="run-sync-btn">
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Syncing…" : "Run Full Sync"}
        </Button>
      </Card>
      <Card>
        <div className="p-4 border-b font-heading font-bold text-navy">Sync History</div>
        {logs.map(l => (
          <div key={l.id} className="p-4 border-b last:border-b-0 flex justify-between text-sm">
            <span>{new Date(l.ran_at).toLocaleString()}</span>
            <span className="text-slate-600">Updated {l.records_updated} records</span>
          </div>
        ))}
        {logs.length === 0 && <div className="p-8 text-center text-slate-500">No sync history yet</div>}
      </Card>
    </div>
  );
}
