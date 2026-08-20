const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');

const leadsRef = db.collection('upgrade_leads');

// Denormalized fields are passed in directly rather than looked up here,
// since the caller (buyerRoutes.js's /trade-up/interested handler) already
// has the buyer + both vehicles loaded and server-recomputed at hand — no
// need for extra Firestore reads to duplicate data it's already holding.
async function create(fields) {
  const docRef = await leadsRef.add({
    buyer_id: fields.buyerId,
    buyer_name: fields.buyerName,
    buyer_email: fields.buyerEmail,
    owned_purchase_id: fields.ownedPurchaseId,
    owned_vehicle_id: fields.ownedVehicleId,
    owned_make: fields.ownedMake,
    owned_model: fields.ownedModel,
    owned_year: fields.ownedYear,
    viewed_vehicle_id: fields.viewedVehicleId,
    viewed_make: fields.viewedMake,
    viewed_model: fields.viewedModel,
    viewed_year: fields.viewedYear,
    viewed_price: fields.viewedPrice,
    trade_in_credit: fields.tradeInCredit,
    extra_principal: fields.extraPrincipal,
    new_monthly_emi: fields.newMonthlyEmi,
    new_tenure_months: fields.newTenureMonths,
    extension_months: fields.extensionMonths,
    created_at: fields.createdAt ? new Date(fields.createdAt) : FieldValue.serverTimestamp(),
  });
  return { id: docRef.id };
}

async function listAll() {
  const snap = await leadsRef.get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function countAll() {
  const snap = await leadsRef.count().get();
  return snap.data().count;
}

module.exports = { create, listAll, countAll };
