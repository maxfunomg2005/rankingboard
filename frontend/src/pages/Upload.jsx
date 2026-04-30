import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Medal, BookOpen, UploadCloud, FileText, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const CATS = [
  { key: "social", label: "Social Activity", icon: Trophy, max: 25, desc: "Articles, competitions, leadership, volunteering" },
  { key: "sports", label: "Sports Achievement", icon: Medal, max: 20, desc: "Championships, team membership, sports awards" },
  { key: "courses", label: "Online Courses", icon: BookOpen, max: 15, desc: "Certifications, MOOCs, bootcamps, workshops" },
];

export default function Upload() {
  const nav = useNavigate();
  const [criteria, setCriteria] = useState(null);
  const [cat, setCat] = useState(null);
  const [form, setForm] = useState({ achievement_type: "", title: "", organization: "", date_achieved: "", description: "" });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { api.get("/criteria").then(r => setCriteria(r.data)); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please attach a certificate file");
    if (!form.achievement_type || !form.title || !form.organization || !form.date_achieved) return toast.error("Fill all required fields");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("category", cat);
      Object.entries(form).forEach(([k,v]) => fd.append(k, v));
      fd.append("file", file);
      await api.post("/submissions", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Submission received! Awaiting admin review.");
      nav("/submissions");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to submit");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="label-uppercase">Add to Your Score</div>
        <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter" data-testid="upload-page-title">Upload Achievement</h1>
        <p className="text-slate-600 mt-1">Academic points are auto-synced from the grade system. Choose a category to begin.</p>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {CATS.map((c) => (
          <Card key={c.key} onClick={() => { setCat(c.key); setForm({ achievement_type: "", title: "", organization: "", date_achieved: "", description: "" }); }}
            data-testid={`category-${c.key}`}
            className={`p-6 cursor-pointer transition hover:-translate-y-1 ${cat === c.key ? "border-navy ring-2 ring-navy" : ""}`}>
            <c.icon className="w-7 h-7 text-gold mb-3" />
            <div className="font-heading font-bold text-navy text-xl">{c.label}</div>
            <div className="text-xs text-slate-500 mt-1">{c.desc}</div>
            <div className="label-uppercase mt-4 text-gold">Max {c.max} pts</div>
          </Card>
        ))}
      </div>

      {cat && criteria && (
        <Card className="p-6 lg:p-8">
          <form onSubmit={handleSubmit} className="grid lg:grid-cols-2 gap-6">
            <div>
              <Label>Achievement type *</Label>
              <Select value={form.achievement_type} onValueChange={(v) => setForm({...form, achievement_type: v})}>
                <SelectTrigger data-testid="achievement-type"><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(criteria[cat].types).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label} (+{v.pts})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Title *</Label>
              <Input data-testid="title-input" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g. AWS Cloud Practitioner Certification" />
            </div>
            <div>
              <Label>Issuing organization *</Label>
              <Input data-testid="org-input" value={form.organization} onChange={e => setForm({...form, organization: e.target.value})} />
            </div>
            <div>
              <Label>Date achieved *</Label>
              <Input data-testid="date-input" type="date" value={form.date_achieved} onChange={e => setForm({...form, date_achieved: e.target.value})} />
            </div>
            <div className="lg:col-span-2">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={3} />
            </div>
            <div className="lg:col-span-2">
              <Label>Certificate file *</Label>
              <label className="block mt-1 border-2 border-dashed border-slate-300 rounded-md p-8 text-center hover:border-navy cursor-pointer transition" data-testid="file-drop">
                <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setFile(e.target.files[0])} />
                {!file ? (
                  <div>
                    <UploadCloud className="w-10 h-10 mx-auto text-slate-400 mb-2" />
                    <div className="font-medium text-navy">Click or drag to upload</div>
                    <div className="text-xs text-slate-500 mt-1">PDF, JPG, PNG · max 10MB</div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-left">
                    <div className="flex items-center gap-3">
                      <FileText className="w-6 h-6 text-navy" />
                      <div>
                        <div className="font-medium text-navy">{file.name}</div>
                        <div className="text-xs text-slate-500">{(file.size/1024).toFixed(0)} KB</div>
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={(e) => { e.preventDefault(); setFile(null); }}><X className="w-4 h-4" /></Button>
                  </div>
                )}
              </label>
            </div>
            <div className="lg:col-span-2 flex justify-end">
              <Button type="submit" disabled={submitting} className="bg-navy hover:bg-[#1e3a5f] text-white" data-testid="submit-btn">
                {submitting ? "Submitting..." : "Submit for Review"}
              </Button>
            </div>
          </form>

          <div className="mt-10 pt-6 border-t">
            <div className="label-uppercase mb-3">Points Guide</div>
            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              {Object.entries(criteria[cat].types).map(([k,v]) => (
                <div key={k} className="flex justify-between p-2 bg-slate-50 rounded">
                  <span>{v.label}</span><span className="font-bold text-gold">+{v.pts}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
