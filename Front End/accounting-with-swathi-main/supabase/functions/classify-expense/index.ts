const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") || "YOUR_LOVABLE_API_KEY";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Body {
  text?: string;
  vendor?: string;
  amount?: number;
  currency?: string;
  description?: string;
  categories?: string[];
  file?: { name: string; mime: string; data: string }; // base64
}

async function extractFromFile(file: { name: string; mime: string; data: string }): Promise<string> {
  const bin = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
  const name = file.name.toLowerCase();
  const mime = (file.mime || "").toLowerCase();

  if (mime.includes("pdf") || name.endsWith(".pdf")) {
    const { extractText, getDocumentProxy } = await import("https://esm.sh/unpdf@0.12.1");
    const pdf = await getDocumentProxy(bin);
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text).slice(0, 40000);
  }
  if (name.endsWith(".docx") || mime.includes("officedocument.wordprocessingml")) {
    const mammoth = (await import("https://esm.sh/mammoth@1.8.0")).default;
    const { value } = await mammoth.extractRawText({ arrayBuffer: bin.buffer });
    return String(value).slice(0, 40000);
  }
  if (name.endsWith(".txt") || mime.startsWith("text/")) {
    return new TextDecoder().decode(bin).slice(0, 40000);
  }
  throw new Error(`Unsupported file type: ${file.mime || file.name}. Use PDF, DOCX, or TXT.`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = (await req.json()) as Body;
    const cats = body.categories?.length
      ? body.categories
      : ["Travel", "Meals", "Software", "Office", "Utilities", "Marketing", "Professional Services", "Other"];

    let extracted = body.text ?? "";
    if (body.file?.data) {
      extracted = await extractFromFile(body.file);
    }

    const userPrompt = extracted
      ? `Extract structured expense data from this bill/receipt text. Categories: ${cats.join(", ")}.\n\nBILL TEXT:\n${extracted}`
      : `Classify this expense.\nVendor: ${body.vendor}\nAmount: ${body.amount} ${body.currency}\nDescription: ${body.description ?? ""}\nCategories: ${cats.join(", ")}`;

    const tools = [
      {
        type: "function",
        function: {
          name: "classify_expense",
          description: "Return structured accounting classification",
          parameters: {
            type: "object",
            properties: {
              vendor: { type: "string" },
              amount: { type: "number" },
              currency: { type: "string", description: "ISO currency code" },
              description: { type: "string" },
              date: { type: "string", description: "YYYY-MM-DD" },
              category: { type: "string", enum: cats },
              gst_applicable: { type: "boolean" },
              vendor_nationality: { type: "string", description: "Country code or name" },
              confidence: { type: "number", description: "0-1" },
            },
            required: ["category", "gst_applicable", "vendor_nationality", "confidence"],
          },
        },
      },
    ];

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "You are an expert accounting AI. Extract and classify expenses precisely." },
          { role: "user", content: userPrompt },
        ],
        tools,
        tool_choice: { type: "function", function: { name: "classify_expense" } },
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      return new Response(JSON.stringify({ error: t }), {
        status: resp.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const args = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    const parsed = args ? JSON.parse(args) : {};

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e instanceof Error ? e.message : e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
