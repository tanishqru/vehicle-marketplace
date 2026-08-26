const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');

// Doc ID = `${buyer_id}_${vehicle_id}` — favorite/unfavorite is a plain
// idempotent set()/delete() by known ID, no query needed for the toggle.
const favoritesRef = db.collection('favorites');

function docId(buyerId, vehicleId) {
  return `${buyerId}_${vehicleId}`;
}

async function add(buyerId, vehicleId, price) {
  await favoritesRef.doc(docId(buyerId, vehicleId)).set({
    buyer_id: buyerId,
    vehicle_id: vehicleId,
    price_at_favorite: price,
    created_at: FieldValue.serverTimestamp(),
  });
}

async function remove(buyerId, vehicleId) {
  await favoritesRef.doc(docId(buyerId, vehicleId)).delete();
}

async function findOne(buyerId, vehicleId) {
  const doc = await favoritesRef.doc(docId(buyerId, vehicleId)).get();
  return docToObject(doc);
}

async function findByBuyer(buyerId) {
  const snap = await favoritesRef.where('buyer_id', '==', buyerId).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

module.exports = { add, remove, findOne, findByBuyer };
