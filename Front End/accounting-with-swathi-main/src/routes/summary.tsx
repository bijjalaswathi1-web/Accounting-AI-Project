import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fmtMoney, monthRange, useDefaultCurrency } from "@/lib/budget";
import { Input } from "@/components/ui/input";
import { Download, FileText, Sparkles, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/summary")({ component: () => <AppLayout><Summary /></AppLayout> });

function Summary() {
  const cur = useDefaultCurrency();
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [month, setMonth] = useState<string>(currentMonth);
  const { start, end } = monthRange(month);
  const [insight, setInsight] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const { data } = useQuery({
    queryKey: ["summary", start],
    queryFn: async () => {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
      sixMonthsAgo.setDate(1);
      const sinceStr = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, "0")}-01`;
      const [exp, cats, hist] = await Promise.all([
        supabase.from("expenses").select("*").gte("date", start).lte("date", end),
        supabase.from("categories").select("*"),
        supabase.from("expenses").select("date,amount").gte("date", sinceStr),
      ]);
      return { expenses: exp.data ?? [], categories: cats.data ?? [], history: hist.data ?? [] };
    },
  });
  const expenses = data?.expenses ?? [];
  const categories = data?.categories ?? [];
  const history = data?.history ?? [];

  const monthlyTotals = (() => {
    const map = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      map.set(d.toISOString().slice(0, 7), 0);
    }
    for (const e of history) {
      const key = String(e.date).slice(0, 7);
      if (map.has(key)) map.set(key, (map.get(key) || 0) + Number(e.amount));
    }
    return Array.from(map.entries()).map(([month, total]) => ({ month, total }));
  })();
  const maxMonthly = Math.max(1, ...monthlyTotals.map((m) => m.total));

  const totalsByCat = categories.map((c) => ({
    name: c.name,
    total: expenses.filter((e) => e.category_id === c.id).reduce((s, e) => s + Number(e.amount), 0),
  })).sort((a, b) => b.total - a.total);

  const topVendors = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.vendor] = (acc[e.vendor] ?? 0) + Number(e.amount);
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const exportCSV = () => {
    const header = "date,vendor,category,amount,currency,gst,nationality\n";
    const rows = expenses.map((e) => {
      const cat = categories.find((c) => c.id === e.category_id)?.name ?? "";
      return [e.date, e.vendor, cat, e.amount, e.currency, e.gst_applicable, e.vendor_nationality ?? ""].join(",");
    }).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `expenses-${start}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const generate = async () => {
    setLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
      sixMonthsAgo.setDate(1);
      const sinceStr = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, "0")}-01`;

      const [{ data: rawExp, error: expErr }, { data: cats }] = await Promise.all([
        supabase
          .from("expenses")
          .select("vendor, amount, category_id, date, description")
          .gte("date", sinceStr)
          .order("date", { ascending: false }),
        supabase.from("categories").select("id, name"),
      ]);
      if (expErr) throw expErr;

      const catMap = new Map((cats ?? []).map((c) => [c.id, c.name]));
      const expenses = (rawExp ?? []).map((e) => ({
        vendor: e.vendor,
        amount: Number(e.amount),
        category: e.category_id ? catMap.get(e.category_id) ?? "Uncategorized" : "Uncategorized",
        date: e.date,
        description: e.description ?? "",
      }));

      console.log("Fetched expenses:", expenses);

      if (expenses.length === 0) {
        toast.error("No expenses found in the last 6 months.");
        setLoading(false);
        return;
      }

      const user_name =
        (u.user?.user_metadata as any)?.full_name ||
        u.user?.email ||
        "User";

      const payload = { user_name, currency: cur, expenses };
      console.log("Final payload before webhook call:", payload);

      const res = await fetch(
        "https://dropper-appeasing-blast.ngrok-free.dev/webhook/generate-summary",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) throw new Error(`Webhook failed (${res.status})`);
      const response = await res.json();
      const reportText: string = response?.reportText ?? "";
      const fileName: string = response?.fileName || `summary-${start}.txt`;
      if (!reportText) throw new Error("Empty report received");

      const blob = new Blob([reportText], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setInsight(reportText);
      toast.success("Summary downloaded");
    } catch (e: any) {
      console.error("Error generating summary:", e);
      toast.error(e?.message ?? "Failed to generate summary");
    } finally {
      setLoading(false);
    }
  };


  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {new Date(start).toLocaleString(undefined, { month: "long", year: "numeric" })}
          </h2>
          <p className="text-sm text-muted-foreground">{expenses.length} transactions · {fmtMoney(total, cur)} total</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            value={month}
            max={currentMonth}
            onChange={(e) => setMonth(e.target.value || currentMonth)}
            className="w-[170px]"
          />
          <Button variant="outline" onClick={exportCSV}><Download className="mr-2 h-4 w-4" />CSV</Button>
          <Button variant="outline" onClick={() => window.print()}><FileText className="mr-2 h-4 w-4" />PDF</Button>
        </div>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Monthly spending (last 6 months)</CardTitle></CardHeader>
        <CardContent>
          <div className="flex h-48 items-end justify-between gap-3">
            {monthlyTotals.map((m) => {
              const h = (m.total / maxMonthly) * 100;
              const label = new Date(m.month + "-01").toLocaleString(undefined, { month: "short" });
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                  <div className="text-xs font-medium tabular-nums">{fmtMoney(m.total, cur)}</div>
                  <div className="flex h-full w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-primary/80 transition-all"
                      style={{ height: `${Math.max(h, 2)}%` }}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-base">Category totals</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {totalsByCat.map((t) => (
                <div key={t.name} className="flex items-center justify-between text-sm">
                  <span>{t.name}</span>
                  <span className="font-semibold">{fmtMoney(t.total, cur)}</span>
                </div>
              ))}
              {totalsByCat.length === 0 && <p className="text-sm text-muted-foreground">No data.</p>}
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-base">Top vendors</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topVendors.map(([v, a]) => (
                <div key={v} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{v}</span>
                  <span>{fmtMoney(a, cur)}</span>
                </div>
              ))}
              {topVendors.length === 0 && <p className="text-sm text-muted-foreground">No data.</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Overview of Your Expenses</CardTitle>
          <Button onClick={generate} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Download Expense Analysis
          </Button>
        </CardHeader>
        <CardContent>
          {insight ? (
            <div className="whitespace-pre-wrap rounded-lg bg-muted/50 p-4 text-sm">{insight}</div>
          ) : (
            <p className="text-sm text-muted-foreground">Click generate to receive AI-powered insights about this month's spending.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
