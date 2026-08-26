const purchaseModel = require('../models/purchaseModel');
const vehicleModel = require('../models/vehicleModel');
const favoriteModel = require('../models/favoriteModel');
const { computeMonthlyEmi, RATE_ANNUAL } = require('./emiService');

const EXTENSION_MONTHS = 6;

// The one place that decides what "ad" a buyer sees when they open a vehicle's
// detail page. Three-way priority, first match wins: trade-up (an active EMI
// on a *different* vehicle, same category) beats price-drop (this exact
// vehicle was favorited and its price has since dropped) beats generic.
// The two aren't mutually exclusive in practice — a buyer mid-EMI on one
// vehicle who's also favorited a different, now-cheaper one in the same
// category satisfies both at once, which is an ordinary "shopping to
// upgrade" scenario, not a rare edge case — so the ordering below is load
// bearing, not incidental.
async function buildAdForVehicleView(viewedVehicle, currentUser) {
  if (!currentUser || currentUser.role !== 'buyer') {
    return buildGenericAd(viewedVehicle, { loggedIn: false });
  }

  const activeEmi = await purchaseModel.findActiveEmiByBuyer(currentUser.id);
  const tradeUpCandidate = activeEmi.find(
    (p) => p.v_category === viewedVehicle.category && p.v_id !== viewedVehicle.id
  );
  if (tradeUpCandidate) {
    return buildTradeUpOffer(tradeUpCandidate, viewedVehicle);
  }

  const favorite = await favoriteModel.findOne(currentUser.id, viewedVehicle.id);
  if (favorite && viewedVehicle.price < favorite.price_at_favorite) {
    return buildPriceDropAd(favorite, viewedVehicle);
  }

  return buildGenericAd(viewedVehicle, { loggedIn: true });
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

// favorite.price_at_favorite is a frozen snapshot from the moment the buyer
// favorited this vehicle — never updated on view, only by unfavorite +
// re-favorite. So a second price cut grows the delta automatically on the
// next view (no re-favorite needed), and a price reversal back above the
// snapshot naturally stops satisfying the caller's `<` check with zero
// special-casing here.
function buildPriceDropAd(favorite, viewedVehicle) {
  const priceAtFavorite = favorite.price_at_favorite;
  const currentPrice = viewedVehicle.price;
  const priceDrop = priceAtFavorite - currentPrice;
  const priceDropPct = Math.round((priceDrop / priceAtFavorite) * 100);

  return {
    type: 'price-drop',
    viewedVehicle,
    priceAtFavorite,
    currentPrice,
    priceDrop,
    priceDropPct,
    favoritedAt: favorite.created_at,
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

module.exports = { buildAdForVehicleView, buildTradeUpOffer, buildPriceDropAd, buildGenericAd, EXTENSION_MONTHS };
