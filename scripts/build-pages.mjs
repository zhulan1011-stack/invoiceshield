import { readFile, writeFile } from "node:fs/promises";
import { assessAll } from "../dist/risk-engine.js";
import { SEEDED_INVOICES } from "../dist/seeded.js";

const root = new URL("../", import.meta.url);
const [html, css, js] = await Promise.all([
  readFile(new URL("web/index.html", root), "utf8"),
  readFile(new URL("web/styles.css", root), "utf8"),
  readFile(new URL("web/app.js", root), "utf8"),
]);
const assessments = assessAll(SEEDED_INVOICES);
const data = SEEDED_INVOICES.map((invoice, i) => ({ invoice, assessment: assessments[i] }));
const page = html
  .replace('<link rel="stylesheet" href="styles.css">', `<style>\n${css}\n</style>`)
  .replace(
    '<script src="app.js"></script>',
    `<script>window.INVOICESHIELD_DEMO_DATA=${JSON.stringify(data, null, 2)};</script>\n<script>\n${js}\n</script>`,
  );
await writeFile(new URL("docs/index.html", root), page);
console.log(`Wrote docs/index.html (${page.length} bytes, ${data.length} assessments)`);
