const purchaseModel = require('../models/purchaseModel');
const vehicleModel = require('../models/vehicleModel');
const { computeMonthlyEmi, RATE_ANNUAL } = require('./emiService');

const EXTENSION_MONTHS = 6;

// The one place that decides what "ad" a buyer sees when they open a vehicle's detail page.
async function buildAdForVehicleView(viewedVehicle, currentUser) {
  if (!currentUser || currentUser.role !== 'buyer') {
    return buildGenericAd(viewedVehicle, { loggedIn: false });
  }

  const activeEmi = await purchaseModel.findActiveEmiByBuyer(currentUser.id);
  const candidate = activeEmi.find(
    (p) => p.v_category === viewedVehicle.category && p.v_id !== viewedVehicle.id
  );

  if (!candidate) {
    return buildGenericAd(viewedVehicle, { loggedIn: true });
  }

  return buildTradeUpOffer(candidate, viewedVehicle);
}

// candidate is a purchase row (joined with its vehicle, prefixed v_*) from findActiveEmiByBuyer.
function buildTradeUpOffer(ownedPurchase, viewedVehicle) {
  const principal = ownedPurchase.price_at_purchase - ownedPurchase.down_payment;
  const monthsPaid = ownedPurchase.tenure_months - ownedPurchase.remaining_months;
  const principalPaid = principal * (monthsPaid / ownedPurchase.tenure_months);
  const equity = ownedPurchase.down_payment + principalPaid;

  const depreciated = ownedPurchase.price_at_purchase * Math.max(0.5, 1 - 0.01 * monthsPaid);
  const tradeInCredit = Math.round(Math.min(equity, depreciated));

  const extraPrincipal = Math.max(0, viewedVehicle.price - tradeInCredit);
  const newTenureMonths = ownedPurchase.remaining_months + EXTENSION_MONTHS;
  const newMonthlyEmi = computeMonthlyEmi(extraPrincipal, newTenureMonths, RATE_ANNUAL);
  const emiIncrease = newMonthlyEmi - ownedPurchase.monthly_emi;

  return {
    type: 'trade-up',
    ownedPurchaseId: ownedPurchase.id,
    ownedVehicle: {
      id: ownedPurchase.v_id,
      category: ownedPurchase.v_category,
      make: ownedPurchase.v_make,
      model: ownedPurchase.v_model,
      year: ownedPurchase.v_year,
      colorSeed: ownedPurchase.v_color_seed,
    },
    viewedVehicle,
    tradeInCredit,
    extraPrincipal,
    newTenureMonths,
    extensionMonths: EXTENSION_MONTHS,
    newMonthlyEmi,
    currentMonthlyEmi: ownedPurchase.monthly_emi,
    emiIncrease,
  };
}

async function buildGenericAd(viewedVehicle, { loggedIn }) {
  const teaserEmi = computeMonthlyEmi(viewedVehicle.price * 0.8, 36, RATE_ANNUAL);
  const similar = await vehicleModel.findSimilarActive(viewedVehicle.category, viewedVehicle.id, 3);
  return {
    type: 'generic',
    loggedIn,
    teaserEmi,
    teaserTenureMonths: 36,
    teaserDownPct: 20,
    similar,
  };
}

module.exports = { buildAdForVehicleView, buildTradeUpOffer, buildGenericAd, EXTENSION_MONTHS };
