import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    (async () => {
      const hash = window.location.hash || "";
      const sid = new URLSearchParams(hash.replace("#", "")).get("session_id");
      if (!sid) { navigate("/login"); return; }
      try {
        const res = await api.post("/auth/session", { session_id: sid });
        setUser(res.data.user);
        window.history.replaceState({}, "", "/");
        navigate("/", { replace: true, state: { user: res.data.user } });
      } catch (err) {
        console.error("Session exchange failed:", err);
        navigate("/login");
      }
    })();
  }, [navigate, setUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-navy font-heading text-2xl">Signing you in…</div>
    </div>
  );
}
