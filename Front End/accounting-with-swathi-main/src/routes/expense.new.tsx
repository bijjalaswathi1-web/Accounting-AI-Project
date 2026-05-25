import { createFileRoute, useRouter } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Loader2, Upload } from "lucide-react";
import { CURRENCIES, useDefaultCurrency } from "@/lib/budget";
import { toast } from "sonner";

export const Route = createFileRoute("/expense/new")({
  component: () => <AppLayout><NewExpense /></AppLayout>,
});

function NewExpense() {
  const router = useRouter();
  const defaultCur = useDefaultCurrency();
  const [billText, setBillText] = useState("");
  const [classifying, setClassifying] = useState(false);

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(defaultCur);
  const [vendor, setVendor] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState<string>("");
  const [gst, setGst] = useState(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [aiSuggested, setAiSuggested] = useState<string>("");

  useEffect(() => { if (defaultCur) setCurrency((c) => c || defaultCur); }, [defaultCur]);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await supabase.from("categories").select("*").order("name")).data ?? [],
  });

  const classify = async (mode: "text" | "fields" | "file", file?: File) => {
    setClassifying(true);
    try {
      const cats = (categories ?? []).map((c) => c.name);
      let body: any;
      if (mode === "file" && file) {
        const buf = await file.arrayBuffer();
        let bin = "";
        const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const base64 = btoa(bin);
        body = { file: { name: file.name, mime: file.type, data: base64 }, categories: cats };
      } else if (mode === "text") {
        body = { text: billText, categories: cats };
      } else {
        body = { vendor, amount: Number(amount), currency, description, categories: cats };
      }
      const { data, error } = await supabase.functions.invoke("classify-expense", { body });
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      if (data.amount) setAmount(String(data.amount));
      if (data.currency) setCurrency(data.currency);
      if (data.vendor) setVendor(data.vendor);
      if (data.description) setDescription(data.description);
      if (data.date) setDate(data.date);
      setGst(!!data.gst_applicable);
      
      setConfidence(typeof data.confidence === "number" ? data.confidence : null);
      if (data.category) {
        setAiSuggested(data.category);
        const match = (categories ?? []).find((c) => c.name.toLowerCase() === String(data.category).toLowerCase());
        if (match) setCategoryId(match.id);
      }
      toast.success("AI classification complete");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to classify");
    } finally {
      setClassifying(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("expenses").insert({
      user_id: u.user.id,
      amount: Number(amount),
      currency,
      vendor,
      description,
      date,
      category_id: categoryId || null,
      gst_applicable: gst,
      confidence,
      ai_suggested_category: aiSuggested || null,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Expense saved");
      router.navigate({ to: "/ledger" });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" /> Paste bill text
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            rows={8}
            placeholder="Paste a receipt, invoice, or email. The AI will extract vendor, amount, GST, and category."
            value={billText}
            onChange={(e) => setBillText(e.target.value)}
          />
          <Button onClick={() => classify("text")} disabled={!billText || classifying} className="w-full">
            {classifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Extract & classify
          </Button>
          <div className="relative my-2 text-center text-xs text-muted-foreground">
            <span className="bg-card px-2 relative z-10">or upload a bill</span>
            <div className="absolute inset-x-0 top-1/2 h-px bg-border -z-0" />
          </div>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-sm text-muted-foreground hover:bg-muted/50">
            <Upload className="h-5 w-5" />
            <span>Upload PDF, DOCX or TXT bill</span>
            <input
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              disabled={classifying}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) classify("file", f);
                e.target.value = "";
              }}
            />
          </label>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Expense details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-2">
                <Label>Amount</Label>
                <Input type="number" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Vendor</Label>
              <Input required value={vendor} onChange={(e) => setVendor(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {(categories ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label className="text-sm">GST applicable</Label>
              <Switch checked={gst} onCheckedChange={setGst} />
            </div>

            {(aiSuggested || confidence !== null) && (
              <div className="rounded-lg bg-primary/5 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">AI suggestion</span>
                  {confidence !== null && (
                    <Badge variant="secondary">Confidence {(confidence * 100).toFixed(0)}%</Badge>
                  )}
                </div>
                {aiSuggested && <div className="mt-1 font-medium">{aiSuggested}</div>}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => classify("fields")} disabled={!vendor || classifying}>
                {classifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Re-classify
              </Button>
              <Button type="submit" className="flex-1">Save expense</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
