import React, { useEffect, useState, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation, Navigate, useNavigate } from "react-router-dom";
import axios from "axios";
import { Toaster } from "@/components/ui/sonner";
import "@/App.css";

import AuthProvider, { useAuth } from "@/auth/AuthProvider";
import AuthCallback from "@/auth/AuthCallback";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Leaderboard from "@/pages/Leaderboard";
import Upload from "@/pages/Upload";
import Submissions from "@/pages/Submissions";
import Grades from "@/pages/Grades";
import Profile from "@/pages/Profile";
import Notifications from "@/pages/Notifications";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminSubmissions from "@/pages/admin/AdminSubmissions";
import AdminStudents from "@/pages/admin/AdminStudents";
import AdminGradeSync from "@/pages/admin/AdminGradeSync";
import AdminReports from "@/pages/admin/AdminReports";
import SuperCriteria from "@/pages/superadmin/SuperCriteria";
import SuperUsers from "@/pages/superadmin/SuperUsers";
import SuperAnnouncements from "@/pages/superadmin/SuperAnnouncements";

axios.defaults.withCredentials = true;

const ADMIN_ROLES = ["admin", "superadmin"];
const SUPER_ROLES = ["superadmin"];

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-navy">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="upload" element={<Upload />} />
        <Route path="submissions" element={<Submissions />} />
        <Route path="grades" element={<Grades />} />
        <Route path="profile" element={<Profile />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="admin" element={<ProtectedRoute roles={ADMIN_ROLES}><AdminDashboard /></ProtectedRoute>} />
        <Route path="admin/submissions" element={<ProtectedRoute roles={ADMIN_ROLES}><AdminSubmissions /></ProtectedRoute>} />
        <Route path="admin/students" element={<ProtectedRoute roles={ADMIN_ROLES}><AdminStudents /></ProtectedRoute>} />
        <Route path="admin/grade-sync" element={<ProtectedRoute roles={ADMIN_ROLES}><AdminGradeSync /></ProtectedRoute>} />
        <Route path="admin/reports" element={<ProtectedRoute roles={ADMIN_ROLES}><AdminReports /></ProtectedRoute>} />
        <Route path="superadmin/criteria" element={<ProtectedRoute roles={SUPER_ROLES}><SuperCriteria /></ProtectedRoute>} />
        <Route path="superadmin/users" element={<ProtectedRoute roles={SUPER_ROLES}><SuperUsers /></ProtectedRoute>} />
        <Route path="superadmin/announcements" element={<ProtectedRoute roles={SUPER_ROLES}><SuperAnnouncements /></ProtectedRoute>} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </BrowserRouter>
  );
}
