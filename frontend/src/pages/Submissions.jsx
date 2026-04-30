import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Trophy, Medal, BookOpen, GraduationCap, Plus } from "lucide-react";

const ICON = { social: Trophy, sports: Medal, courses: BookOpen, academic: GraduationCap };
const STATUS = {
  approved: { c: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  pending: { c: "bg-amber-50 text-amber-700 border-amber-200" },
  rejected: { c: "bg-red-50 text-red-700 border-red-200" },
};

export default function Submissions() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const load = async () => {
    const { data } = await api.get("/submissions/mine", { params: filter !== "all" ? { status: filter } : {} });
    setItems(data);
  };
  useEffect(() => { load(); }, [filter]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="label-uppercase">Your portfolio</div>
          <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">My Submissions</h1>
        </div>
        <Link to="/upload"><Button className="bg-navy hover:bg-[#1e3a5f] text-white" data-testid="upload-new-btn"><Plus className="w-4 h-4 mr-2" />Upload</Button></Link>
      </div>
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 && (
          <Card className="p-10 text-center col-span-full">
            <div className="font-heading text-2xl text-navy">No submissions yet</div>
            <p className="text-slate-500 mt-1">Upload your first achievement to start scoring.</p>
            <Link to="/upload"><Button className="mt-4 bg-navy hover:bg-[#1e3a5f] text-white">Upload</Button></Link>
          </Card>
        )}
        {items.map((s) => {
          const Icon = ICON[s.category] || GraduationCap;
          return (
            <Card key={s.id} className="p-5" data-testid={`submission-${s.id}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-9 h-9 rounded-md bg-navy flex items-center justify-center"><Icon className="w-4 h-4 text-gold" /></div>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-widest ${STATUS[s.status]?.c}`}>{s.status}</span>
              </div>
              <div className="font-heading font-bold text-navy text-lg leading-tight">{s.title}</div>
              <div className="text-xs text-slate-500 mt-1">{s.organization}</div>
              <div className="text-xs text-slate-400 mt-1">{new Date(s.date_achieved).toLocaleDateString()}</div>
              <div className="mt-4 pt-4 border-t flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500">{s.status === "approved" ? "Earned" : "Estimated"}</div>
                  <div className="font-heading font-black text-2xl text-gold">+{s.status === "approved" ? s.points_awarded : s.suggested_pts}</div>
                </div>
                <div className="text-[10px] uppercase tracking-widest text-slate-500">{s.category}</div>
              </div>
              {s.status === "rejected" && s.admin_note && (
                <div className="mt-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded p-2"><b>Reason:</b> {s.admin_note}</div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
