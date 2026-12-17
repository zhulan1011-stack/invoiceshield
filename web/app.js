const $ = (selector, el = document) => el.querySelector(selector);
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));
const verdictCopy = {
  ACCEPT: ["Low payer risk", "Strong payment history supports a large advance. Every point is explained below."],
  HAIRCUT: ["Moderate payer risk", "Financing stays available, but the advance is reduced and the lock is longer."],
  CONVERT: ["Weak but viable", "Instead of declining, the deal is converted: payer upfront plus tranched escrow."],
  REJECT: ["Escrow blocked", "A hard gate or weak score stops financing before any escrow is created."],
};
const ringColor = { ACCEPT: "#12b76a", HAIRCUT: "#f79009", CONVERT: "#f79009", REJECT: "#f04438" };
let assessments = [];
let selected = 0;

function topFactors(assessment) {
  return [...assessment.factors]
    .sort((a, b) => (b.points / b.maxPoints) - (a.points / a.maxPoints))
    .slice(0, 3);
}

function renderSelector() {
  $("#selector").innerHTML = assessments.map(({ assessment }, i) => `
    <button type="button" role="tab" data-index="${i}" aria-selected="${i === selected}">
      <b>${esc(assessment.verdict)}</b><span>${assessment.score.toFixed(1)}</span>
    </button>`).join("");
  document.querySelectorAll("#selector button").forEach((button) => {
    button.addEventListener("click", () => {
      selected = Number(button.dataset.index);
      renderSelector();
      renderAssessment();
    });
  });
}

function renderAssessment() {
  const { invoice: inv, assessment: a } = assessments[selected];
  const [riskTitle, riskText] = verdictCopy[a.verdict];
  const advance = inv.amountUsd * a.terms.advanceRate;
  const fee = (a.terms.feeBps / 100).toFixed(2) + "%";
  $("#assessment").innerHTML = `
    <article class="card">
      <div class="row">
        <div><div class="payer">${esc(inv.payerName)}</div>
        <div class="sub">Supplier: ${esc(inv.supplierName)}<br>${esc(inv.id)} · Due in ${inv.dueInDays} days</div></div>
        <span class="verdict ${a.verdict.toLowerCase()}">${a.verdict}</span>
      </div>
      <div class="amount">${money(inv.amountUsd)}</div>
      <div class="caption">Invoice value</div>
      <div class="score-row">
        <div class="ring" style="background:conic-gradient(${ringColor[a.verdict]} 0 ${a.score}%,#dbeafe ${a.score}% 100%)" aria-label="Risk score ${a.score} out of 100"><div>${Math.round(a.score)}</div></div>
        <div><b>${riskTitle} · ${a.score.toFixed(2)}/100</b><p>${riskText}</p></div>
      </div>
      ${a.hardGate ? `<p class="hard-gate"><strong>Hard gate:</strong> ${esc(a.hardGate)}</p>` : ""}
      <div class="terms">
        <div class="term"><b>${Math.round(a.terms.advanceRate * 100)}%</b><span>advance<br>${a.verdict === "REJECT" ? "$0" : money(advance)}</span></div>
        <div class="term"><b>${fee}</b><span>fee</span></div>
        <div class="term"><b>${a.terms.lockDays}d</b><span>escrow lock</span></div>
        <div class="term"><b>${a.terms.upfrontPct}%</b><span>payer upfront</span></div>
        <div class="term"><b>${a.terms.tranches || "—"}</b><span>tranches</span></div>
        <div class="term"><b>${a.terms.haircutPct}%</b><span>haircut</span></div>
      </div>
      <div class="why" aria-label="Strongest risk factors">
        ${topFactors(a).map((f) => `<div class="why-row"><span>${esc(f.factor)}</span><b>${f.points} / ${f.maxPoints}</b></div>`).join("")}
      </div>
      <details>
        <summary>Why this verdict? All 10 factors</summary>
        ${a.factors.map((f) => `<div class="factor"><span>${esc(f.factor)}</span><b>${f.points}/${f.maxPoints}</b><span class="note">${esc(f.note)}</span></div>`).join("")}
      </details>
      <button id="review-terms" class="cta" type="button" ${a.verdict === "REJECT" ? "disabled" : ""}>
        ${a.verdict === "REJECT" ? "Escrow blocked — REJECT" : "Review escrow terms"}
      </button>
      <a class="secondary" href="#proof">Verify testnet proof</a>
      <div id="plan" aria-live="polite"></div>
    </article>`;

  const button = $("#review-terms");
  if (button && !button.disabled) button.addEventListener("click", reviewTerms);
}

function localPlan(inv, a) {
  const day = 86400000;
  const now = Date.now();
  return {
    amount: inv.amountUsd * a.terms.advanceRate,
    beneficiaryClaimAfter: new Date(now + a.terms.beneficiaryClaimAfterDays * day).toISOString(),
    funderReclaimAfter: new Date(now + a.terms.funderReclaimAfterDays * day).toISOString(),
    verdict: a.verdict,
  };
}

async function reviewTerms() {
  const { invoice: inv, assessment: a } = assessments[selected];
  const button = $("#review-terms");
  button.disabled = true;
  button.textContent = "Preparing terms…";
  let plan = localPlan(inv, a);
  if (!window.INVOICESHIELD_DEMO_DATA) {
    try {
      const response = await fetch("/api/escrow/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId: inv.id }),
      });
      if (!response.ok) throw new Error("plan request failed");
      const out = await response.json();
      plan = {
        amount: Number(out.plan.amount),
        beneficiaryClaimAfter: out.plan.beneficiaryClaimAfter,
        funderReclaimAfter: out.plan.funderReclaimAfter,
        verdict: out.plan.verdict,
      };
    } catch {
      // The readable local simulation remains available if the API is offline.
    }
  }
  const date = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  $("#plan").innerHTML = `
    <div class="plan">
      <h3>Escrow terms — ${esc(plan.verdict)}</h3>
      <dl>
        <dt>Advance locked</dt><dd>${money(plan.amount)}</dd>
        <dt>Beneficiary can claim</dt><dd>${date(plan.beneficiaryClaimAfter)}</dd>
        <dt>Funder can reclaim</dt><dd>${date(plan.funderReclaimAfter)}</dd>
        <dt>Payer upfront</dt><dd>${a.terms.upfrontPct}%</dd>
        <dt>Tranches</dt><dd>${a.terms.tranches}</dd>
      </dl>
      <p>Simulation only — unsigned and not submitted from this page. The deployed testnet contract and transactions below are the on-chain proof.</p>
    </div>`;
  button.disabled = false;
  button.textContent = "Review escrow terms";
  $("#plan").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function load() {
  assessments = window.INVOICESHIELD_DEMO_DATA || await (await fetch("/api/demo")).json();
  const params = new URLSearchParams(location.search);
  const requested = Number(params.get("case"));
  if (Number.isInteger(requested) && assessments[requested]) selected = requested;
  renderSelector();
  renderAssessment();
  if (params.get("terms") === "1") await reviewTerms();
  if (params.get("proof") === "1") $("#proof").scrollIntoView();
}

load().catch((error) => {
  $("#assessment").innerHTML = `<p class="loading">Could not load assessments. ${esc(error.message || error)}</p>`;
});
