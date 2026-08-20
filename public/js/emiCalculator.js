// Mirrors services/emiService.js computeMonthlyEmi() for a live client-side preview only.
// The server always recomputes and stores the authoritative numbers.
(function () {
  const RATE_ANNUAL = 0.10;

  function computeMonthlyEmi(principal, tenureMonths) {
    if (!tenureMonths || tenureMonths <= 0) return 0;
    const safePrincipal = Math.max(0, principal);
    const totalInterest = safePrincipal * RATE_ANNUAL * (tenureMonths / 12);
    const totalPayable = safePrincipal + totalInterest;
    return Math.round(totalPayable / tenureMonths);
  }

  function formatINR(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  const form = document.getElementById('purchaseForm');
  if (!form) return;

  const price = Number(form.dataset.price);
  const typeRadios = form.querySelectorAll('input[name="purchase_type"]');
  const downPct = document.getElementById('downPaymentPct');
  const tenure = document.getElementById('tenureMonths');
  const emiFields = document.getElementById('emiFields');
  const preview = document.getElementById('emiPreview');

  function update() {
    const type = form.querySelector('input[name="purchase_type"]:checked').value;
    emiFields.style.display = type === 'emi' ? '' : 'none';
    if (type !== 'emi') return;
    const pct = Number(downPct.value) || 0;
    const months = Number(tenure.value) || 0;
    const down = price * (pct / 100);
    const principal = price - down;
    const emi = computeMonthlyEmi(principal, months);
    preview.textContent = 'Down payment ' + formatINR(down) + ' · Est. EMI ' + formatINR(emi) + '/mo for ' + months + ' months';
  }

  typeRadios.forEach((r) => r.addEventListener('change', update));
  downPct.addEventListener('input', update);
  tenure.addEventListener('change', update);
  update();
})();
