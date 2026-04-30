import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Crown, Trophy, Medal } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Leaderboard() {
  const { user } = useAuth();
  const [data, setData] = useState({ entries: [], semester: null, top_n: 10 });
  const [sort, setSort] = useState("total");
  const [semId, setSemId] = useState("");
  const [semesters, setSemesters] = useState([]);

  const load = async () => {
    const params = { sort };
    if (semId) params.semester_id = semId;
    const { data } = await api.get("/leaderboard", { params });
    setData(data);
  };
  useEffect(() => { load(); }, [sort, semId]);
  useEffect(() => { api.get("/semesters").then(r => setSemesters(r.data)).catch(() => {}); }, []);

  const podium = data.entries.slice(0, 3);
  const rest = data.entries.slice(3);

  return (
    <div className="space-y-8 stagger-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="label-uppercase">Hall of Honor</div>
          <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Leaderboard</h1>
          <p className="text-slate-600 mt-1">Top {data.top_n} students are nominated for the rector stipend.</p>
        </div>
        <div className="flex gap-3">
          <Select value={semId || "active"} onValueChange={(v) => setSemId(v === "active" ? "" : v)}>
            <SelectTrigger className="w-44" data-testid="semester-select"><SelectValue placeholder="Semester" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Current Semester</SelectItem>
              {semesters.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Podium - Asymmetric Bento */}
      {podium.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {podium[0] && (
            <Card className="lg:col-span-6 lg:row-span-2 podium-card podium-rank-1 p-8 lg:p-10 rounded-lg" data-testid="podium-rank-1">
              <div className="flex items-center gap-2 text-gold mb-6"><Crown className="w-5 h-5" /><span className="label-uppercase text-gold/80">Rector's Champion</span></div>
              <div className="flex items-center gap-5">
                <Avatar className="w-20 h-20 gold-ring">
                  <AvatarImage src={podium[0].picture} />
                  <AvatarFallback className="bg-navy-2 text-gold">{podium[0].name?.[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-heading text-3xl lg:text-4xl font-black tracking-tighter">{podium[0].name}</div>
                  <div className="text-white/60 text-sm">{podium[0].faculty}</div>
                </div>
              </div>
              <div className="mt-8">
                <div className="font-heading font-black text-7xl text-gold leading-none">{podium[0].total_pts?.toFixed(1)}</div>
                <div className="text-white/40 text-xs uppercase tracking-widest mt-1">total points</div>
              </div>
              <div className="grid grid-cols-4 gap-2 mt-8">
                {[["Academic", podium[0].academic_pts, 40], ["Social", podium[0].social_pts, 25], ["Sports", podium[0].sports_pts, 20], ["Courses", podium[0].courses_pts, 15]].map(([l,v,m]) => (
                  <div key={l}>
                    <div className="text-[10px] uppercase tracking-widest text-white/40">{l}</div>
                    <div className="font-heading font-bold text-xl text-white">{(v||0).toFixed(0)}<span className="text-white/30 text-xs"> /{m}</span></div>
                    <div className="h-1 bg-white/10 mt-1 rounded-full"><div className="h-full bg-gold rounded-full" style={{width: `${((v||0)/m)*100}%`}} /></div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {podium[1] && (
            <Card className="lg:col-span-6 podium-card p-6 bg-slate-50 border-slate-200" data-testid="podium-rank-2">
              <div className="flex items-center gap-2 mb-4"><Trophy className="w-4 h-4 text-slate-500" /><span className="label-uppercase">Rank 2</span></div>
              <div className="flex items-center gap-4">
                <Avatar className="w-14 h-14"><AvatarImage src={podium[1].picture} /><AvatarFallback>{podium[1].name?.[0]}</AvatarFallback></Avatar>
                <div className="flex-1">
                  <div className="font-heading font-bold text-navy text-xl">{podium[1].name}</div>
                  <div className="text-xs text-slate-500">{podium[1].faculty}</div>
                </div>
                <div className="font-heading font-black text-3xl text-navy">{podium[1].total_pts?.toFixed(0)}</div>
              </div>
            </Card>
          )}
          {podium[2] && (
            <Card className="lg:col-span-6 podium-card p-6 bg-amber-50/40 border-amber-200/60" data-testid="podium-rank-3">
              <div className="flex items-center gap-2 mb-4"><Medal className="w-4 h-4 text-gold" /><span className="label-uppercase">Rank 3</span></div>
              <div className="flex items-center gap-4">
                <Avatar className="w-14 h-14"><AvatarImage src={podium[2].picture} /><AvatarFallback>{podium[2].name?.[0]}</AvatarFallback></Avatar>
                <div className="flex-1">
                  <div className="font-heading font-bold text-navy text-xl">{podium[2].name}</div>
                  <div className="text-xs text-slate-500">{podium[2].faculty}</div>
                </div>
                <div className="font-heading font-black text-3xl text-navy">{podium[2].total_pts?.toFixed(0)}</div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Sort tabs */}
      <Tabs value={sort} onValueChange={setSort}>
        <TabsList data-testid="sort-tabs">
          <TabsTrigger value="total">Total</TabsTrigger>
          <TabsTrigger value="academic">Academic</TabsTrigger>
          <TabsTrigger value="social">Social</TabsTrigger>
          <TabsTrigger value="sports">Sports</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Table */}
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr className="text-left">
              <th className="p-3 label-uppercase w-16">Rank</th>
              <th className="p-3 label-uppercase">Student</th>
              <th className="p-3 label-uppercase text-right">Total</th>
              <th className="p-3 label-uppercase text-right hidden md:table-cell">Acad</th>
              <th className="p-3 label-uppercase text-right hidden md:table-cell">Soc</th>
              <th className="p-3 label-uppercase text-right hidden md:table-cell">Sport</th>
              <th className="p-3 label-uppercase text-right hidden md:table-cell">Crs</th>
            </tr>
          </thead>
          <tbody>
            {rest.map((e) => (
              <tr key={e.user_id} className={`border-b last:border-b-0 hover:bg-slate-50 ${e.is_me ? "bg-amber-50/60 hover:bg-amber-50" : ""} ${e.nominated ? "gold-border-left" : ""}`} data-testid={`leaderboard-row-${e.rank}`}>
                <td className="p-3 font-heading font-bold text-navy">#{e.rank}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <Avatar className="w-7 h-7"><AvatarImage src={e.picture} /><AvatarFallback className="text-[10px]">{e.name?.[0]}</AvatarFallback></Avatar>
                    <div>
                      <div className="font-medium text-navy flex items-center gap-2">
                        {e.name}
                        {e.is_me && <Badge className="bg-gold text-navy hover:bg-gold text-[10px]">YOU</Badge>}
                        {e.nominated && <Badge variant="outline" className="border-gold text-gold text-[10px]">NOMINATED</Badge>}
                      </div>
                      <div className="text-xs text-slate-500">{e.faculty}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-right font-bold text-navy">{e.total_pts !== null ? e.total_pts.toFixed(1) : "—"}</td>
                <td className="p-3 text-right text-slate-600 hidden md:table-cell">{e.academic_pts !== null ? e.academic_pts : "—"}</td>
                <td className="p-3 text-right text-slate-600 hidden md:table-cell">{e.social_pts !== null ? e.social_pts : "—"}</td>
                <td className="p-3 text-right text-slate-600 hidden md:table-cell">{e.sports_pts !== null ? e.sports_pts : "—"}</td>
                <td className="p-3 text-right text-slate-600 hidden md:table-cell">{e.courses_pts !== null ? e.courses_pts : "—"}</td>
              </tr>
            ))}
            {rest.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-500">No more entries</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
