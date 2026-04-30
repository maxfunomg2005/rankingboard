import React, { useEffect, useState } from "react";
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { Bell, Trophy, LogOut, Home, Upload, FileText, Award, User, GraduationCap, Settings, Users, ClipboardList, LineChart, Megaphone, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";

const studentNav = [
  { to: "/", icon: Home, label: "Dashboard", end: true },
  { to: "/leaderboard", icon: Trophy, label: "Leaderboard" },
  { to: "/upload", icon: Upload, label: "Upload" },
  { to: "/submissions", icon: FileText, label: "Submissions" },
  { to: "/grades", icon: GraduationCap, label: "Grades" },
  { to: "/profile", icon: User, label: "Profile" },
];

const adminNav = [
  { to: "/admin", icon: Home, label: "Admin Home", end: true },
  { to: "/admin/submissions", icon: ClipboardList, label: "Review" },
  { to: "/admin/students", icon: Users, label: "Students" },
  { to: "/admin/grade-sync", icon: RefreshCw, label: "Grade Sync" },
  { to: "/admin/reports", icon: LineChart, label: "Reports" },
];

const superNav = [
  { to: "/superadmin/criteria", icon: Settings, label: "Criteria" },
  { to: "/superadmin/users", icon: Users, label: "Users" },
  { to: "/superadmin/announcements", icon: Megaphone, label: "Announcements" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const location = useLocation();

  const fetchNotifs = async () => {
    try {
      const { data } = await api.get("/notifications");
      setUnread(data.unread);
      setNotifs(data.items.slice(0, 6));
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  };
  useEffect(() => {
    fetchNotifs();
    api.get("/announcements")
      .then(r => setAnnouncements(r.data))
      .catch(err => console.error("Failed to fetch announcements:", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const markAllRead = async () => {
    try {
      await api.post("/notifications/read-all");
      fetchNotifs();
    } catch (err) {
      console.error("Failed to mark notifications read:", err);
    }
  };

  const nav = user?.role === "student" ? studentNav : adminNav;
  const urgentAnn = announcements.find(a => a.is_urgent);

  return (
    <div className="min-h-screen bg-white">
      {urgentAnn && (
        <div className="bg-gold text-navy px-4 py-2.5 text-center text-sm font-medium" data-testid="urgent-banner">
          <span className="font-bold">📣 {urgentAnn.title}</span> — {urgentAnn.body}
        </div>
      )}
      <header className="glass-header sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-navy flex items-center justify-center">
              <Trophy className="w-4 h-4 text-gold" />
            </div>
            <div className="hidden sm:block">
              <div className="font-heading font-bold text-navy leading-none">Rector Stipend</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Portal</div>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1">
            {nav.map(({ to, icon: Icon, label, end }) => (
              <NavLink key={to} to={to} end={end}
                data-testid={`nav-${label.toLowerCase().replace(/\s/g, "-")}`}
                className={({ isActive }) => `flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium transition ${isActive ? "bg-navy text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                <Icon className="w-4 h-4" />{label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" data-testid="notifications-bell">
                  <Bell className="w-5 h-5 text-navy" />
                  {unread > 0 && (
                    <span className="absolute top-1 right-1 bg-gold text-navy text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">{unread}</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-96 p-0" align="end">
                <div className="p-4 flex items-center justify-between border-b">
                  <div className="font-heading font-bold text-navy">Notifications</div>
                  <Button variant="ghost" size="sm" onClick={markAllRead} data-testid="mark-read-btn">Mark all read</Button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifs.length === 0 && <div className="p-6 text-center text-slate-500 text-sm">No notifications</div>}
                  {notifs.map(n => (
                    <div key={n.id} className={`p-4 border-b last:border-b-0 text-sm ${!n.is_read ? "bg-amber-50/50" : ""}`}>
                      <div className="text-navy font-medium">{n.message}</div>
                      <div className="text-xs text-slate-500 mt-1">{new Date(n.created_at).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <button className="flex items-center gap-2 hover:bg-slate-100 rounded-md p-1 pr-3" data-testid="user-menu">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={user?.picture} />
                    <AvatarFallback className="bg-navy text-gold text-xs">{user?.name?.[0]}</AvatarFallback>
                  </Avatar>
                  <div className="hidden md:block text-left">
                    <div className="text-sm font-medium text-navy leading-none">{user?.name?.split(" ")[0]}</div>
                    <div className="text-[10px] uppercase tracking-widest text-slate-500 mt-0.5">{user?.role}</div>
                  </div>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-0" align="end">
                <div className="p-4 border-b">
                  <div className="font-medium text-navy">{user?.name}</div>
                  <div className="text-xs text-slate-500">{user?.email}</div>
                  <Badge className="mt-2 bg-navy text-gold hover:bg-navy">{user?.role}</Badge>
                </div>
                {user?.role === "superadmin" && (
                  <div className="p-2 border-b">
                    <div className="label-uppercase px-2 mb-1">Super Admin</div>
                    {superNav.map(s => (
                      <NavLink key={s.to} to={s.to} className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-slate-100 rounded">
                        <s.icon className="w-4 h-4" />{s.label}
                      </NavLink>
                    ))}
                  </div>
                )}
                {(user?.role === "admin" || user?.role === "superadmin") && (
                  <NavLink to="/" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-100">
                    <Home className="w-4 h-4" /> Student View
                  </NavLink>
                )}
                <button onClick={logout} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-100 w-full text-left text-red-600" data-testid="logout-btn">
                  <LogOut className="w-4 h-4" /> Sign out
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <nav className="lg:hidden border-t border-slate-200 overflow-x-auto">
          <div className="flex items-center px-4 py-2 gap-1">
            {nav.map(({ to, icon: Icon, label, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${isActive ? "bg-navy text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                <Icon className="w-3.5 h-3.5" />{label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
