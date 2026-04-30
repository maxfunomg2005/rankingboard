import React, { useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [phone, setPhone] = useState(user?.phone || "");
  const save = async () => {
    const { data } = await api.put("/me", { phone });
    setUser(data);
    toast.success("Profile updated");
  };
  return (
    <div className="space-y-8">
      <h1 className="font-heading font-black text-navy text-4xl lg:text-5xl tracking-tighter">Profile</h1>
      <Card className="p-6 lg:p-8">
        <div className="flex items-start gap-6">
          <Avatar className="w-24 h-24"><AvatarImage src={user?.picture} /><AvatarFallback className="bg-navy text-gold text-2xl">{user?.name?.[0]}</AvatarFallback></Avatar>
          <div className="flex-1 grid sm:grid-cols-2 gap-4">
            <div><Label>Full name</Label><Input value={user?.name || ""} readOnly /></div>
            <div><Label>Email</Label><Input value={user?.email || ""} readOnly /></div>
            <div><Label>Student ID</Label><Input value={user?.student_id || "—"} readOnly /></div>
            <div><Label>Faculty</Label><Input value={user?.faculty || "—"} readOnly /></div>
            <div><Label>Year</Label><Input value={user?.year_of_study || "—"} readOnly /></div>
            <div><Label>Phone</Label><Input data-testid="phone-input" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+1 555 0100" /></div>
          </div>
        </div>
        <div className="flex justify-end mt-6"><Button onClick={save} className="bg-navy hover:bg-[#1e3a5f] text-white" data-testid="save-profile-btn">Save</Button></div>
      </Card>
    </div>
  );
}
