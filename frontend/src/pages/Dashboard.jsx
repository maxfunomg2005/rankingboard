import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Trophy, GraduationCap, Medal, BookOpen, Upload, ArrowUpRight, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const CAT = {
  academic: { label: "Academic", icon: GraduationCap, max: 40, color: "#0a1628" },
  social: { label: "Social", icon: Trophy, max: 25, color: "#1e3a5f" },
  sports: { label: "Sports", icon: Medal, max: 20, color: "#d4a017" },
  courses: { label: "Courses", icon: BookOpen, max: 15, color: "#475569" },
};

function StatusPill({ s }) {
  const map = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
  };
  return <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider ${map[s] || ""}`}>{s}</span>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const role = user?.role;

  useEffect(() => {
    if (role === "student") {
      api.get("/dashboard")
        .then(r => setData(r.data))
        .catch(err => console.error("Failed to fetch dashboard:", err));
    }
  }, [role]);

  const score = data?.score || { total_pts: 0, academic_pts: 0, social_pts: 0, sports_pts: 0, courses_pts: 0, rank: 0, gpa: 0 };
  const growTips = useMemo(() => {
    const tips = Object.entries(CAT)
      .filter(([k]) => k !== "academic")
      .map(([k, c]) => ({ k, c, ratio: (score[`${k}_pts`] || 0) / c.max }))
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 3);
    return tips;
  }, [score]);

  if (role !== "student") {
    return (
      <div>
        <div className="label-uppercase mb-2">Welcome back</div>
        <h1 className="font-heading font-black text-navy text-4xl tracking-tighter mb-6">{user?.name?.split(" ")[0]}</h1>
        <Card className="p-8">
          <div className="font-heading text-2xl text-navy mb-2">You're an {user?.role}</div>
          <p className="text-slate-600 mb-6">Head over to the {user?.role === "superadmin" ? "Super Admin or Admin" : "Admin"} panels.</p>
          <div className="flex gap-3 flex-wrap">
            <Link to="/admin"><Button className="bg-navy hover:bg-[#1e3a5f] text-white">Admin Dashboard</Button></Link>
            {user?.role === "superadmin" && <Link to="/superadmin/criteria"><Button variant="outline" className="border-navy text-navy">Super Admin</Button></Link>}
          </div>
        </Card>
      </div>
    );
  }

  if (!data) return <div className="text-slate-500">Loading…</div>;
  const totalPct = Math.min(100, Math.round((score.total_pts / 100) * 100));

  return (
    <div className="space-y-8 stagger-in">
      {/* Hero */}
      <Card className="bg-navy text-white p-8 lg:p-10 relative overflow-hidden border-0" data-testid="dashboard-hero">
        <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-gold/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-1 shine" />
        <div className="relative">
          <div className="text-gold/80 text-xs uppercase tracking-[0.3em] mb-2">{data.semester?.name}</div>
          <h1 className="font-heading font-black text-4xl lg:text-5xl tracking-tighter">Hello, <span className="text-gold">{user?.name?.split(" ")[0]}</span>.</h1>
          <p className="text-white/60 mt-2 max-w-2xl">Here's where you stand in the race for the rector's stipend this semester.</p>
          <div className="mt-8 grid sm:grid-cols-3 gap-6">
            <div>
              <div className="label-uppercase text-white/40">Current Rank</div>
              <div className="font-heading font-black text-5xl mt-1" data-testid="my-rank">#{score.rank || "—"}</div>
              <div className="text-white/50 text-sm">of {data.total_students} students</div>
            </div>
            <div>
              <div className="label-uppercase text-white/40">Total Score</div>
              <div className="font-heading font-black text-5xl mt-1 text-gold" data-testid="my-total-score">{score.total_pts.toFixed(1)}</div>
              <div className="text-white/50 text-sm">out of 100 points</div>
            </div>
            <div>
              <div className="label-uppercase text-white/40">To Top 10</div>
              <div className="font-heading font-black text-5xl mt-1">{data.points_to_top10 ? `+${data.points_to_top10.toFixed(1)}` : "🏆"}</div>
              <div className="text-white/50 text-sm">{data.points_to_top10 ? "points to nominate" : "You're nominated!"}</div>
            </div>
          </div>
          <div className="mt-8">
            <div className="flex justify-between text-xs text-white/60 mb-2">
              <span>Progress to Top 10 nomination</span>
              <span>{data.top10_threshold} pts threshold</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gold transition-all" style={{ width: `${data.top10_threshold ? Math.min(100, (score.total_pts / data.top10_threshold) * 100) : 0}%` }} />
            </div>
          </div>
        </div>
      </Card>

      {/* Score Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(CAT).map(([k, c]) => {
          const pts = score[`${k}_pts`] || 0;
          const pct = (pts / c.max) * 100;
          const Icon = c.icon;
          return (
            <Card key={k} className="p-5 hover:-translate-y-1 transition" data-testid={`score-card-${k}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-9 h-9 rounded-md flex items-center justify-center" style={{ background: c.color }}>
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <Badge variant="outline" className="text-[10px] tracking-widest">{c.max} max</Badge>
              </div>
              <div className="label-uppercase">{c.label}</div>
              <div className="font-heading font-black text-3xl text-navy mt-1">{pts.toFixed(1)}<span className="text-slate-400 text-base"> / {c.max}</span></div>
              <Progress value={pct} className="mt-3 h-1.5" />
            </Card>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="label-uppercase">Recent Activity</div>
              <div className="font-heading font-bold text-navy text-2xl tracking-tight">Submissions</div>
            </div>
            <Link to="/submissions"><Button variant="ghost" size="sm" className="text-navy">View all <ArrowUpRight className="w-4 h-4 ml-1" /></Button></Link>
          </div>
          <div className="space-y-3">
            {(data.recent_activity || []).length === 0 && <div className="text-center py-8 text-slate-500 text-sm">No submissions yet. <Link to="/upload" className="text-navy underline">Upload one</Link>.</div>}
            {(data.recent_activity || []).map(s => (
              <div key={s.id} className="flex items-center justify-between py-3 border-b last:border-b-0">
                <div>
                  <div className="font-medium text-navy">{s.title}</div>
                  <div className="text-xs text-slate-500">{s.organization} · {new Date(s.created_at).toLocaleDateString()}</div>
                </div>
                <StatusPill s={s.status} />
              </div>
            ))}
          </div>
        </Card>

        {/* Tips */}
        <Card className="p-6 bg-amber-50/40 border-amber-200/60">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-gold" />
            <div className="label-uppercase">Where to grow</div>
          </div>
          <div className="space-y-3 text-sm">
            {growTips.map(({ k, c }) => {
              const remain = c.max - (score[`${k}_pts`] || 0);
              return (
                <div key={k} className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-navy">{c.label}</div>
                    <div className="text-xs text-slate-600">+{remain} pts available</div>
                  </div>
                  <Link to="/upload"><Button size="sm" variant="outline" className="border-navy text-navy">Add</Button></Link>
                </div>
              );
            })}
          </div>
          <Link to="/upload">
            <Button className="w-full mt-5 bg-gold text-navy hover:bg-amber-500" data-testid="quick-upload-btn">
              <Upload className="w-4 h-4 mr-2" />Upload Achievement
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}
