import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function budgetColor(pct: number): { bg: string; text: string; bar: string; label: string } {
  if (pct <= 50) return { bg: "bg-emerald-50", text: "text-emerald-700", bar: "bg-emerald-500", label: "On track" };
  if (pct <= 80) return { bg: "bg-yellow-50", text: "text-yellow-700", bar: "bg-yellow-500", label: "Warning" };
  if (pct <= 100) return { bg: "bg-orange-50", text: "text-orange-700", bar: "bg-orange-500", label: "Near limit" };
  return { bg: "bg-red-50", text: "text-red-700", bar: "bg-red-500", label: "Exceeded" };
}

export const fmtMoney = (n: number, cur = "INR") =>
  new Intl.NumberFormat(cur === "INR" ? "en-IN" : undefined, {
    style: "currency",
    currency: cur,
    maximumFractionDigits: 2,
  }).format(n || 0);

const toLocalISO = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const monthRange = (d: Date | string = new Date()) => {
  const base = typeof d === "string" ? new Date(d + (d.length === 7 ? "-01" : "")) : d;
  const start = new Date(base.getFullYear(), base.getMonth(), 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return { start: toLocalISO(start), end: toLocalISO(end) };
};

export const CURRENCIES = [
  { code: "INR", label: "₹ Indian Rupee (INR)" },
  { code: "USD", label: "$ US Dollar (USD)" },
  { code: "EUR", label: "€ Euro (EUR)" },
  { code: "GBP", label: "£ British Pound (GBP)" },
  { code: "AED", label: "د.إ UAE Dirham (AED)" },
  { code: "SGD", label: "S$ Singapore Dollar (SGD)" },
  { code: "AUD", label: "A$ Australian Dollar (AUD)" },
  { code: "CAD", label: "C$ Canadian Dollar (CAD)" },
  { code: "JPY", label: "¥ Japanese Yen (JPY)" },
];

export function useDefaultCurrency(): string {
  const { data } = useQuery({
    queryKey: ["default-currency"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return "INR";
      const { data } = await supabase.from("profiles").select("default_currency").eq("id", u.user.id).maybeSingle();
      return data?.default_currency ?? "INR";
    },
    staleTime: 60_000,
  });
  return data ?? "INR";
}
