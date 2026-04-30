import React from "react";
import { Button } from "@/components/ui/button";
import { Trophy, GraduationCap, Medal, BookOpen } from "lucide-react";

export default function Login() {
  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  const handleLogin = () => {
    const redirectUrl = window.location.origin + "/";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-navy text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: "radial-gradient(circle at 20% 20%, #d4a017 0, transparent 40%), radial-gradient(circle at 80% 70%, #1e3a5f 0, transparent 50%)"
        }} />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-gold flex items-center justify-center">
            <Trophy className="w-5 h-5 text-navy" />
          </div>
          <div className="font-heading font-bold tracking-tight text-xl">Rector Stipend Portal</div>
        </div>
        <div className="relative z-10">
          <div className="label-uppercase text-white/50 mb-4">Academic Excellence</div>
          <h1 className="font-heading font-black text-5xl xl:text-6xl leading-[1.02] tracking-tighter">
            Earn your place<br/>in the <span className="text-gold">Hall of Honor</span>.
          </h1>
          <p className="mt-6 text-white/70 max-w-md leading-relaxed">
            Track your scholarly achievements across four pillars — academic, social, sports, and online learning — and claim your monthly rector's stipend.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 max-w-md">
            {[
              {icon: GraduationCap, label: "Academic", max: 40},
              {icon: Trophy, label: "Social", max: 25},
              {icon: Medal, label: "Sports", max: 20},
              {icon: BookOpen, label: "Courses", max: 15},
            ].map((c) => (
              <div key={c.label} className="bg-white/5 border border-white/10 rounded-md p-4">
                <c.icon className="w-5 h-5 text-gold mb-2" />
                <div className="text-xs text-white/60 uppercase tracking-widest">{c.label}</div>
                <div className="font-heading font-bold text-2xl">{c.max}<span className="text-white/40 text-sm"> pts</span></div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative z-10 text-white/40 text-sm">Top 10 receive the monthly stipend · Semester resets</div>
      </div>

      <div className="flex items-center justify-center p-8">
        <div className="max-w-md w-full">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-md bg-navy flex items-center justify-center">
              <Trophy className="w-5 h-5 text-gold" />
            </div>
            <div className="font-heading font-bold text-navy text-xl">Rector Stipend Portal</div>
          </div>
          <div className="label-uppercase mb-3">Sign In</div>
          <h2 className="font-heading font-bold text-navy text-4xl tracking-tighter leading-tight">
            Welcome back, scholar.
          </h2>
          <p className="text-slate-600 mt-3">
            Continue to your dashboard with your university Google account.
          </p>
          <Button
            onClick={handleLogin}
            data-testid="google-login-btn"
            className="mt-8 w-full h-12 bg-navy hover:bg-[#1e3a5f] text-white font-medium rounded-md"
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>
            Sign in with Google
          </Button>
          <div className="mt-10 pt-10 border-t border-slate-200">
            <div className="label-uppercase mb-2">Demo accounts</div>
            <div className="text-sm text-slate-600 space-y-1">
              <div>First Google sign-in automatically becomes <span className="font-semibold text-navy">Super Admin</span>.</div>
              <div>Use the Super Admin panel to promote other users to Admin.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
