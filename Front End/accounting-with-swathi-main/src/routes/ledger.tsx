import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { fmtMoney, budgetColor, monthRange, useDefaultCurrency } from "@/lib/budget";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/ledger")({ component: () => <AppLayout><Ledger /></AppLayout> });

function Ledger() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const cur = useDefaultCurrency();

  const { data } = useQuery({
    queryKey: ["ledger"],
    queryFn: async () => {
      const [exp, cats] = await Promise.all([
        supabase.from("expenses").select("*").order("date", { ascending: false }),
        supabase.from("categories").select("*"),
      ]);
      return { expenses: exp.data ?? [], categories: cats.data ?? [] };
    },
  });

  const expenses = data?.expenses ?? [];
  const categories = data?.categories ?? [];

  const { start, end } = monthRange();
  const usageByCat = useMemo(() => {
    const m = new Map<string, number>();
    expenses
      .filter((e) => e.date >= start && e.date <= end)
      .forEach((e) => {
        if (!e.category_id) return;
        m.set(e.category_id, (m.get(e.category_id) ?? 0) + Number(e.amount));
      });
    return m;
  }, [expenses, start, end]);

  const filtered = expenses.filter((e) => {
    if (filterCat !== "all" && e.category_id !== filterCat) return false;
    if (search && !`${e.vendor} ${e.description ?? ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const updateCat = async (id: string, category_id: string) => {
    const { error } = await supabase.from("expenses").update({ category_id, manual_override: true }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Category updated");
      qc.invalidateQueries({ queryKey: ["ledger"] });
    }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Deleted");
      qc.invalidateQueries({ queryKey: ["ledger"] });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input placeholder="Search vendor or description…" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden border-0 p-0 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">GST</th>
                <th className="px-4 py-3">Conf.</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((e) => {
                const cat = categories.find((c) => c.id === e.category_id);
                const spent = cat ? usageByCat.get(cat.id) ?? 0 : 0;
                const pct = cat?.monthly_limit ? (spent / Number(cat.monthly_limit)) * 100 : 0;
                const color = cat ? budgetColor(pct) : null;
                return (
                  <tr key={e.id} className={color?.bg ?? ""}>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{e.date}</td>
                    <td className="px-4 py-3 font-medium">{e.vendor}</td>
                    <td className="px-4 py-3">
                      <Select value={e.category_id ?? ""} onValueChange={(v) => updateCat(e.id, v)}>
                        <SelectTrigger className="h-8 w-40"><SelectValue placeholder="—" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{fmtMoney(Number(e.amount), cur)}</td>
                    <td className="px-4 py-3">{e.gst_applicable ? <Badge variant="secondary">GST</Badge> : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {e.confidence !== null ? `${Math.round(Number(e.confidence) * 100)}%` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="icon" onClick={() => remove(e.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No expenses yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
