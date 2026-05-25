import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CURRENCIES } from "@/lib/budget";


export const Route = createFileRoute("/settings")({ component: () => <AppLayout><Settings /></AppLayout> });

function Settings() {
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      return data;
    },
  });
  const { data: firms } = useQuery({
    queryKey: ["firms-settings"],
    queryFn: async () => (await supabase.from("firms").select("*").order("name")).data ?? [],
  });

  const [currency, setCurrency] = useState("USD");
  const [name, setName] = useState("");
  const [firmName, setFirmName] = useState("");

  useEffect(() => {
    if (profile) {
      setCurrency(profile.default_currency ?? "USD");
      setName(profile.full_name ?? "");
    }
  }, [profile]);

  const saveProfile = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("profiles").update({
      default_currency: currency.toUpperCase(),
      full_name: name,
      updated_at: new Date().toISOString(),
    }).eq("id", u.user.id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: ["default-currency"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Saved");
    }
  };

  const addFirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("firms").insert({ user_id: u.user.id, name: firmName });
    if (error) toast.error(error.message);
    else {
      setFirmName("");
      qc.invalidateQueries({ queryKey: ["firms-settings"] });
    }
  };

  const removeFirm = async (id: string) => {
    await supabase.from("firms").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["firms-settings"] });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Profile & defaults</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>Full name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Default currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={saveProfile}>Save</Button>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Firms</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={addFirm} className="flex gap-2">
            <Input placeholder="New firm name" value={firmName} onChange={(e) => setFirmName(e.target.value)} required />
            <Button type="submit"><Plus className="h-4 w-4" /></Button>
          </form>
          <div className="space-y-2">
            {(firms ?? []).map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span className="font-medium">{f.name}</span>
                <Button variant="ghost" size="icon" onClick={() => removeFirm(f.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {(firms ?? []).length === 0 && <p className="text-sm text-muted-foreground">No firms yet.</p>}
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm lg:col-span-2">
        <CardHeader><CardTitle className="text-base">Integrations</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {["QuickBooks", "Xero", "Stripe", "Gmail Receipts"].map((i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <div className="font-medium">{i}</div>
                  <div className="text-xs text-muted-foreground">Coming soon</div>
                </div>
                <Button variant="outline" disabled>Connect</Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
