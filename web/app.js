const $ = (s, el = document) => el.querySelector(s);
const money = (n) => "$" + n.toLocaleString("en-US");

async function load() {
  const data = await (await fetch("/api/demo")).json();
  $("#list").innerHTML = data.map(({ invoice: inv, assessment: a }, i) => `
    <article class="card">
      <div class="row"><h2>${inv.payerName}</h2>
        <span class="chip ${a.verdict.toLowerCase()}">${a.verdict}</span></div>
      <div class="muted">${inv.id} · supplier ${inv.supplierName} · due in ${inv.dueInDays}d</div>
      <div class="row" style="margin-top:10px">
        <div class="amount">${money(inv.amountUsd)}</div>
        <div class="score">risk score <b>${a.score}</b>/100</div></div>
      <div class="bar"><i style="width:${a.score}%"></i></div>
      ${a.hardGate ? `<p class="muted">⛔ Hard gate: ${a.hardGate}</p>` : ""}
      <div class="terms">
        <div><b>${Math.round(a.terms.advanceRate * 100)}%</b><span>advance</span></div>
        <div><b>${a.terms.feeBps} bps</b><span>fee</span></div>
        <div><b>${a.terms.lockDays}d</b><span>escrow lock</span></div>
        <div><b>${a.terms.upfrontPct}%</b><span>payer upfront</span></div>
        <div><b>${a.terms.tranches || "—"}</b><span>tranches</span></div>
        <div><b>${a.terms.haircutPct}%</b><span>haircut</span></div>
      </div>
      <details><summary>Why this verdict? (factor breakdown)</summary>
        ${a.factors.map((f) => `<div class="factor"><span>${f.factor}</span>
          <b>${f.points}/${f.maxPoints}</b><span class="note">${f.note}</span></div>`).join("")}
      </details>
      <button data-i="${i}" ${a.verdict === "REJECT" ? "disabled" : ""}>
        ${a.verdict === "REJECT" ? "Escrow blocked — REJECT" : "Simulate escrow terms"}</button>
      <div id="plan-${i}"></div>
    </article>`).join("");

  document.querySelectorAll("button[data-i]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const inv = data[Number(btn.dataset.i)].invoice;
      const out = await (await fetch("/api/escrow/plan", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId: inv.id }),
      })).json();
      $(`#plan-${btn.dataset.i}`).innerHTML =
        `<p class="plan">${JSON.stringify(out, null, 2)}</p>`;
    }));
}
load().catch((e) => { $("#list").innerHTML = `<p class="muted">Failed: ${e}</p>`; });
