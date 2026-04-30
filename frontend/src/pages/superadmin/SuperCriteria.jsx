import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function SuperCriteria() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/criteria").then(r => setData(r.data)); }, []);
  const setPts = (cat, type, val) => {
    setData(d => ({ ...d, [cat]: { ...d[cat], types: { ...d[cat].types, [type]: { ...d[cat].types[type], pts: Number(val) } } } }));
  };
  const setMax = (cat, val) => setData(d => ({ ...d, [cat]: { ...d[cat], max: Number(val) } }));
  const save = async () => { await api.put("/criteria", data); toast.success("Criteria updated"); };
  if (!data) return null;
  return (
    <div className="space-y-6">
      <div>
        <div className="label-uppercase">Super Admin</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Scoring Criteria</h1>
      </div>
      {["social", "sports", "courses"].map(cat => (
        <Card key={cat} className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="font-heading font-bold text-navy text-2xl capitalize">{cat}</div>
            <div className="flex items-center gap-2"><span className="label-uppercase">Max</span><Input type="number" value={data[cat].max} onChange={e => setMax(cat, e.target.value)} className="w-20" /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {Object.entries(data[cat].types).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded">
                <div className="flex-1 text-sm text-navy">{v.label}</div>
                <Input type="number" value={v.pts} onChange={e => setPts(cat, k, e.target.value)} className="w-20" />
              </div>
            ))}
          </div>
        </Card>
      ))}
      <div className="flex justify-end"><Button onClick={save} className="bg-navy hover:bg-[#1e3a5f] text-white" data-testid="save-criteria-btn">Save Criteria</Button></div>
    </div>
  );
}
