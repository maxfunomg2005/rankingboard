import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function SuperUsers() {
  const [users, setUsers] = useState([]);
  const load = async () => { const { data } = await api.get("/superadmin/users"); setUsers(data); };
  useEffect(() => { load(); }, []);
  const setRole = async (uid, role) => { await api.post(`/superadmin/users/${uid}/role`, { role }); toast.success("Role updated"); load(); };
  const toggle = async (uid) => { await api.post(`/superadmin/users/${uid}/toggle`); load(); };
  return (
    <div className="space-y-6">
      <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">User Management</h1>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr className="text-left"><th className="p-3 label-uppercase">Name</th><th className="p-3 label-uppercase">Email</th><th className="p-3 label-uppercase">Role</th><th className="p-3 label-uppercase">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.user_id} className="border-b last:border-b-0">
                <td className="p-3 font-medium text-navy">{u.name}</td>
                <td className="p-3 text-slate-500">{u.email}</td>
                <td className="p-3">
                  <Select value={u.role} onValueChange={(v) => setRole(u.user_id, v)}>
                    <SelectTrigger className="w-36" data-testid={`role-${u.user_id}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="student">Student</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="superadmin">Super Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </td>
                <td className="p-3"><span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${u.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{u.is_active ? "active" : "inactive"}</span></td>
                <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => toggle(u.user_id)}>{u.is_active ? "Deactivate" : "Activate"}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
