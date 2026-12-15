import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { assessAll, assessInvoice } from "./risk-engine.js";
import { SEEDED_INVOICES } from "./seeded.js";
import { planEscrow } from "./escrow.js";
import { fetchHorizonSignals } from "./horizon.js";

const WEB = join(process.cwd(), "web");
const MIME: Record<string, string> = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
};
const port = Number(process.env.PORT ?? 4173);

const json = (res: any, code: number, body: unknown) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  try {
    if (url.pathname === "/api/demo") {
      const assessments = assessAll(SEEDED_INVOICES);
      return json(res, 200, SEEDED_INVOICES.map((invoice, i) => ({
        invoice, assessment: assessments[i],
      })));
    }
    if (url.pathname === "/api/assess" && req.method === "POST") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      return json(res, 200, assessInvoice(JSON.parse(raw)));
    }
    if (url.pathname === "/api/escrow/plan" && req.method === "POST") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const { invoiceId, funder, beneficiary } = JSON.parse(raw);
      const inv = SEEDED_INVOICES.find((i) => i.id === invoiceId);
      if (!inv) return json(res, 404, { error: "unknown invoice" });
      const plan = planEscrow(assessInvoice(inv), inv.amountUsd,
        funder ?? "GDEMO_FUNDER", beneficiary ?? "GDEMO_BENEFICIARY");
      return json(res, 200, { plan, note: "Simulation only — unsigned, not submitted." });
    }
    if (url.pathname.startsWith("/api/horizon/")) {
      const id = url.pathname.split("/").pop()!;
      return json(res, 200, await fetchHorizonSignals(id));
    }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (file.includes("..")) return json(res, 400, { error: "bad path" });
    const body = await readFile(join(WEB, file));
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "text/plain" });
    res.end(body);
  } catch (e: any) {
    json(res, e?.code === "ENOENT" ? 404 : 400, { error: String(e?.message ?? e) });
  }
}).listen(port, () => console.log(`InvoiceShield demo http://localhost:${port}`));
