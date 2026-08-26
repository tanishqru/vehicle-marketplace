const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');
const vehicleModel = require('./vehicleModel');
const userModel = require('./userModel');

const purchasesRef = db.collection('purchases');

async function create(fields) {
  const [vehicle, buyer] = await Promise.all([
    vehicleModel.findById(fields.vehicleId),
    userModel.findById(fields.buyerId),
  ]);

  const docRef = await purchasesRef.add({
    vehicle_id: fields.vehicleId,
    buyer_id: fields.buyerId,
    purchase_type: fields.purchaseType,
    price_at_purchase: fields.priceAtPurchase,
    down_payment: fields.downPayment ?? null,
    down_payment_pct: fields.downPaymentPct ?? null,
    tenure_months: fields.tenureMonths ?? null,
    interest_rate_annual: fields.interestRateAnnual ?? null,
    monthly_emi: fields.monthlyEmi ?? null,
    remaining_months: fields.remainingMonths ?? null,
    status: fields.status || (fields.purchaseType === 'outright' ? 'completed' : 'active'),
    // Denormalized — Firestore has no joins, so garage/admin views and the
    // ad engine's trade-up lookup read these straight off the purchase doc.
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    category: vehicle.category,
    color_seed: vehicle.color_seed,
    current_price: vehicle.price,
    buyer_name: buyer.name,
    buyer_email: buyer.email,
    created_at: fields.createdAt ? new Date(fields.createdAt) : FieldValue.serverTimestamp(),
  });
  return findById(docRef.id);
}

async function findById(id) {
  const doc = await purchasesRef.doc(id).get();
  return docToObject(doc);
}

// Returns rows shaped exactly like the old SQL join (v_id/v_category/v_make/
// v_model/v_year/v_price/v_status/v_color_seed prefixes) so adEngine.js,
// which destructures those exact field names, needs no changes beyond
// becoming async — deliberately avoids the highest silent-bug risk in this
// migration (a mistyped field rename there wouldn't throw, it would just
// make the trade-up ad silently never fire).
async function findActiveEmiByBuyer(buyerId) {
  const snap = await purchasesRef
    .where('buyer_id', '==', buyerId)
    .where('status', '==', 'active')
    .where('purchase_type', '==', 'emi')
    .get();

  const rows = sortByCreatedAtDesc(snap.docs.map(docToObject));
  return rows.map((p) => ({
    ...p,
    v_id: p.vehicle_id,
    v_category: p.category,
    v_make: p.make,
    v_model: p.model,
    v_year: p.year,
    v_price: p.current_price,
    v_status: 'active',
    v_color_seed: p.color_seed,
  }));
}

async function findByBuyer(buyerId) {
  const snap = await purchasesRef.where('buyer_id', '==', buyerId).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function listAll() {
  const snap = await purchasesRef.get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function countActiveEmi() {
  const snap = await purchasesRef.where('status', '==', 'active').where('purchase_type', '==', 'emi').count().get();
  return snap.data().count;
}

async function countAll() {
  const snap = await purchasesRef.count().get();
  return snap.data().count;
}

// Admin time-simulation action: advances every active EMI purchase by one
// month. No global "current month" state is kept — each purchase's own
// remaining_months is its complete state, and completing a purchase (status
// -> 'completed') naturally excludes it from findActiveEmiByBuyer()'s query
// on every subsequent call, so nothing can be double-decremented.
async function advanceSimulatedMonth() {
  const snap = await purchasesRef.where('status', '==', 'active').where('purchase_type', '==', 'emi').get();
  if (snap.empty) return { advanced: 0, completed: 0 };

  const batch = db.batch();
  let completed = 0;
  snap.docs.forEach((doc) => {
    const remaining = doc.data().remaining_months - 1;
    const fields = { remaining_months: remaining };
    if (remaining <= 0) {
      fields.status = 'completed';
      completed += 1;
    }
    batch.update(doc.ref, fields);
  });
  await batch.commit();
  return { advanced: snap.docs.length, completed };
}

module.exports = {
  create, findById, findActiveEmiByBuyer, findByBuyer, listAll, countActiveEmi, countAll, advanceSimulatedMonth,
};
