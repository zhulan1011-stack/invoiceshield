import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
data = (root/'manual-test/demo-data.json').read_text()
css = (root/'web/styles.css').read_text()
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>InvoiceShield — Manual Test Demo</title>
<style>{css}
.testbox{{max-width:560px;margin:0 auto;padding:0 16px}}
.testbox div{{background:#17263f;border:1px solid #2b4a7a;border-radius:14px;padding:14px;line-height:1.55}}
.testbox b{{color:#7dd3fc}}
</style></head><body>
<header><div class="brand">🛡️ InvoiceShield</div>
<p class="tag">Risk-gated invoice escrow on Stellar. Every verdict explained, every escrow time-locked by the network.</p>
<div class="legend"><span class="chip accept">ACCEPT</span><span class="chip haircut">HAIRCUT</span><span class="chip convert">CONVERT</span><span class="chip reject">REJECT</span></div></header>
<section class="testbox"><div><b>Manual test:</b> scroll 4 kartu, tap “Why this verdict?” lalu “Simulate escrow terms”. Kartu REJECT harus terkunci. Ini simulasi testnet/demo — tidak ada dana, wallet, atau transaksi.</div></section>
<main id="list"></main>
<footer><p>Demo data is fictional. Escrow simulation is unsigned and never submitted. Classic path: Stellar claimable balances with time predicates. Soroban contract source included for dispute/arbiter logic.</p></footer>
<script>
const data = {data};
const $=(s,el=document)=>el.querySelector(s);
const money=n=>"$"+n.toLocaleString("en-US");
$("#list").innerHTML=data.map(({{invoice:inv,assessment:a}},i)=>`
<article class="card" id="card-${{i}}">
<div class="row"><h2>${{inv.payerName}}</h2><span class="chip ${{a.verdict.toLowerCase()}}">${{a.verdict}}</span></div>
<div class="muted">${{inv.id}} · supplier ${{inv.supplierName}} · due in ${{inv.dueInDays}}d</div>
<div class="row" style="margin-top:10px"><div class="amount">${{money(inv.amountUsd)}}</div><div class="score">risk score <b>${{a.score}}</b>/100</div></div>
<div class="bar"><i style="width:${{a.score}}%"></i></div>
${{a.hardGate?`<p class="muted">⛔ Hard gate: ${{a.hardGate}}</p>`:""}}
<div class="terms">
<div><b>${{Math.round(a.terms.advanceRate*100)}}%</b><span>advance</span></div>
<div><b>${{a.terms.feeBps}} bps</b><span>fee</span></div>
<div><b>${{a.terms.lockDays}}d</b><span>escrow lock</span></div>
<div><b>${{a.terms.upfrontPct}}%</b><span>payer upfront</span></div>
<div><b>${{a.terms.tranches||"—"}}</b><span>tranches</span></div>
<div><b>${{a.terms.haircutPct}}%</b><span>haircut</span></div></div>
<details><summary>Why this verdict? (factor breakdown)</summary>
${{a.factors.map(f=>`<div class="factor"><span>${{f.factor}}</span><b>${{f.points}}/${{f.maxPoints}}</b><span class="note">${{f.note}}</span></div>`).join("")}}
</details>
<button data-i="${{i}}" ${{a.verdict==="REJECT"?"disabled":""}}>${{a.verdict==="REJECT"?"Escrow blocked — REJECT":"Simulate escrow terms"}}</button>
<div id="plan-${{i}}"></div></article>`).join("");
document.querySelectorAll("button[data-i]").forEach(btn=>btn.addEventListener("click",()=>{{
 const {{invoice:inv,assessment:a}}=data[Number(btn.dataset.i)];
 const day=86400000, now=Date.now();
 const out={{plan:{{amount:(inv.amountUsd*a.terms.advanceRate).toFixed(7),assetCode:"XLM",beneficiary:"GDEMO_BENEFICIARY",funder:"GDEMO_FUNDER",beneficiaryClaimAfter:new Date(now+a.terms.beneficiaryClaimAfterDays*day).toISOString(),funderReclaimAfter:new Date(now+a.terms.funderReclaimAfterDays*day).toISOString(),verdict:a.verdict}},note:"Simulation only — unsigned, not submitted."}};
 $(`#plan-${{btn.dataset.i}}`).innerHTML=`<p class="plan">${{JSON.stringify(out,null,2)}}</p>`;
}}));
const q=new URLSearchParams(location.search);
if(q.has("open")){{const d=document.querySelector(`#card-${{q.get("open")}} details`); if(d)d.open=true;}}
if(q.has("simulate")){{const b=document.querySelector(`button[data-i="${{q.get("simulate")}}"]`); if(b&&!b.disabled)b.click();}}
if(q.has("focus")){{document.querySelectorAll("header,.testbox,footer").forEach(e=>e.style.display="none");document.querySelectorAll(".card").forEach((e,i)=>{{if(String(i)!==q.get("focus"))e.style.display="none";}});}}
</script></body></html>'''
out=root/'manual-test/invoiceshield-manual-test.html'
out.write_text(html)
print(out, len(html))
