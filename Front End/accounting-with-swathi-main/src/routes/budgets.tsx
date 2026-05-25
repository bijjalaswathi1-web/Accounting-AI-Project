import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { fmtMoney, budgetColor, monthRange, useDefaultCurrency } from "@/lib/budget";
import { Plus, Trash2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

export const Route = createFileRoute("/budgets")({ component: () => <AppLayout><Budgets /></AppLayout> });

function Budgets() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const { start, end } = monthRange();
  const cur = useDefaultCurrency();

  const { data } = useQuery({
    queryKey: ["budgets"],
    queryFn: async () => {
      const [cats, exp] = await Promise.all([
        supabase.from("categories").select("*").order("name"),
        supabase.from("expenses").select("amount,category_id").gte("date", start).lte("date", end),
      ]);
      return { categories: cats.data ?? [], expenses: exp.data ?? [] };
    },
  });

  const cats = data?.categories ?? [];
  const exp = data?.expenses ?? [];
  const spentBy = (id: string) => exp.filter((e) => e.category_id === id).reduce((s, e) => s + Number(e.amount), 0);

  const addCat = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("categories").insert({
      user_id: u.user.id,
      name,
      monthly_limit: Number(limit) || 0,
    });
    if (error) toast.error(error.message);
    else {
      setName(""); setLimit("");
      qc.invalidateQueries({ queryKey: ["budgets"] });
    }
  };

  const updateLimit = async (id: string, v: string) => {
    await supabase.from("categories").update({ monthly_limit: Number(v) || 0 }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["budgets"] });
  };

  const remove = async (id: string) => {
    await supabase.from("categories").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["budgets"] });
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Add category</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addCat} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label>Name</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Travel" />
            </div>
            <div className="flex-1 space-y-2">
              <Label>Monthly limit</Label>
              <Input type="number" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0.00" />
            </div>
            <Button type="submit"><Plus className="mr-2 h-4 w-4" />Add</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {cats.map((c) => {
          const spent = spentBy(c.id);
          const limit = Number(c.monthly_limit) || 0;
          const pct = limit ? (spent / limit) * 100 : 0;
          const color = budgetColor(pct);
          const remaining = Math.max(limit - spent, 0);
          const over = Math.max(spent - limit, 0);
          const chartData = limit
            ? over > 0
              ? [
                  { name: "Limit", value: limit, fill: "hsl(var(--muted-foreground) / 0.3)" },
                  { name: "Over", value: over, fill: "hsl(0 84% 60%)" },
                ]
              : [
                  { name: "Spent", value: spent, fill: c.color || "hsl(var(--primary))" },
                  { name: "Remaining", value: remaining, fill: "hsl(var(--muted))" },
                ]
            : [{ name: "Spent", value: spent || 1, fill: c.color || "hsl(var(--primary))" }];
          return (
            <Card key={c.id} className={`border-0 shadow-sm ${color.bg}`}>
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className={`text-xs ${color.text}`}>{color.label} · {pct.toFixed(0)}%</div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => remove(c.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Limit</span>
                  <Input
                    type="number"
                    defaultValue={c.monthly_limit}
                    onBlur={(e) => updateLimit(c.id, e.target.value)}
                    className="h-8 w-32"
                  />
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                        {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmtMoney(Number(v), cur)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-center text-sm">
                  <span className="font-medium">{fmtMoney(spent, cur)}</span>
                  <span className="text-muted-foreground"> of {fmtMoney(limit, cur)}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {cats.length === 0 && (
          <p className="text-sm text-muted-foreground md:col-span-2">No categories yet — add your first one above.</p>
        )}
      </div>
    </div>
  );
}
