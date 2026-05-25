import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtMoney, monthRange, budgetColor, useDefaultCurrency } from "@/lib/budget";
import { TrendingUp, AlertTriangle, Receipt } from "lucide-react";

export const Route = createFileRoute("/")({ component: () => <AppLayout><Dashboard /></AppLayout> });

function Dashboard() {
  const { start, end } = monthRange();
  const cur = useDefaultCurrency();

  const { data } = useQuery({
    queryKey: ["dashboard", start],
    queryFn: async () => {
      const [exp, cats] = await Promise.all([
        supabase.from("expenses").select("*").gte("date", start).lte("date", end),
        supabase.from("categories").select("*"),
      ]);
      return { expenses: exp.data ?? [], categories: cats.data ?? [] };
    },
  });

  const expenses = data?.expenses ?? [];
  const categories = data?.categories ?? [];

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  const byCat = categories.map((c) => {
    const spent = expenses.filter((e) => e.category_id === c.id).reduce((s, e) => s + Number(e.amount), 0);
    const pct = c.monthly_limit ? (spent / Number(c.monthly_limit)) * 100 : 0;
    return { ...c, spent, pct };
  });
  const exceeded = byCat.filter((c) => c.pct > 100);

  const stats = [
    { label: "Total expenses (MTD)", value: fmtMoney(total, cur), icon: Receipt, sub: `${expenses.length} transactions` },
    { label: "Budgets exceeded", value: String(exceeded.length), icon: AlertTriangle, sub: `${categories.length} categories tracked` },
    { label: "Avg. transaction", value: fmtMoney(expenses.length ? total / expenses.length : 0, cur), icon: TrendingUp, sub: "This month" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="border-0 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">{s.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Budget usage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {byCat.length === 0 && <p className="text-sm text-muted-foreground">No categories yet. Add some in Budgets.</p>}
            {byCat.map((c) => {
              const color = budgetColor(c.pct);
              return (
                <div key={c.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{c.name}</span>
                    <span className={color.text}>
                      {fmtMoney(c.spent, cur)} / {fmtMoney(Number(c.monthly_limit), cur)} · {c.pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={`h-full ${color.bar}`} style={{ width: `${Math.min(c.pct, 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Recent expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {expenses.slice(0, 6).map((e) => (
                <div key={e.id} className="flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium">{e.vendor}</div>
                    <div className="text-xs text-muted-foreground">{e.date}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{fmtMoney(Number(e.amount), cur)}</div>
                    {e.vendor_nationality && (
                      <div className="text-xs text-muted-foreground">{e.vendor_nationality}</div>
                    )}
                  </div>
                </div>
              ))}
              {expenses.length === 0 && <p className="text-sm text-muted-foreground">No expenses yet.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
