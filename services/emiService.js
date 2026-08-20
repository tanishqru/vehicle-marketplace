const RATE_ANNUAL = 0.10;

// Simple-interest EMI: total payable = principal + principal*rate*(tenure/12), spread evenly.
function computeMonthlyEmi(principal, tenureMonths, rateAnnual = RATE_ANNUAL) {
  if (!tenureMonths || tenureMonths <= 0) return 0;
  const safePrincipal = Math.max(0, principal);
  const totalInterest = safePrincipal * rateAnnual * (tenureMonths / 12);
  const totalPayable = safePrincipal + totalInterest;
  return Math.round(totalPayable / tenureMonths);
}

module.exports = { computeMonthlyEmi, RATE_ANNUAL };
