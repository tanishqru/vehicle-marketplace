const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');
const userModel = require('./userModel');
const sellerProfileModel = require('./sellerProfileModel');

const vehiclesRef = db.collection('vehicles');

async function create({ sellerId, category, make, model, year, kmDriven, fuelType, transmission, condition, price, location, description, colorSeed }) {
  // Snapshot seller/dealer name at creation time — Firestore has no joins, so
  // findById/listActive read these directly off the vehicle doc instead of
  // looking them up live. (Known tradeoff: a later dealer-profile rename
  // won't retroactively update already-listed vehicles.)
  const [seller, profile] = await Promise.all([
    userModel.findById(sellerId),
    sellerProfileModel.findByUserId(sellerId),
  ]);

  const docRef = await vehiclesRef.add({
    seller_id: sellerId,
    seller_name: seller ? seller.name : null,
    dealer_name: profile ? profile.dealer_name : null,
    category,
    make,
    model,
    year,
    km_driven: kmDriven,
    fuel_type: fuelType,
    transmission,
    condition,
    price,
    location,
    description: description || null,
    status: 'active',
    color_seed: colorSeed,
    created_at: FieldValue.serverTimestamp(),
  });
  return findById(docRef.id);
}

async function findById(id) {
  const doc = await vehiclesRef.doc(id).get();
  return docToObject(doc);
}

async function listActive({ category, minPrice, maxPrice, make } = {}) {
  let query = vehiclesRef.where('status', '==', 'active');
  if (category) query = query.where('category', '==', category);

  const snap = await query.get();
  let vehicles = snap.docs.map(docToObject);

  // Everything past the equality filters above happens in Node — a price
  // range + a `make` substring match can't both be expressed in one
  // Firestore query, and Firestore has no LIKE '%x%' at any scale anyway.
  if (minPrice) vehicles = vehicles.filter((v) => v.price >= Number(minPrice));
  if (maxPrice) vehicles = vehicles.filter((v) => v.price <= Number(maxPrice));
  if (make) {
    const needle = make.toLowerCase();
    vehicles = vehicles.filter((v) => v.make.toLowerCase().includes(needle));
  }
  return sortByCreatedAtDesc(vehicles);
}

async function findSimilarActive(category, excludeId, limit) {
  const snap = await vehiclesRef.where('status', '==', 'active').where('category', '==', category).get();
  const vehicles = sortByCreatedAtDesc(snap.docs.map(docToObject)).filter((v) => v.id !== excludeId);
  return vehicles.slice(0, limit);
}

async function listBySeller(sellerId) {
  const snap = await vehiclesRef.where('seller_id', '==', sellerId).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function update(id, fields) {
  await vehiclesRef.doc(id).update({
    category: fields.category,
    make: fields.make,
    model: fields.model,
    year: fields.year,
    km_driven: fields.kmDriven,
    fuel_type: fields.fuelType,
    transmission: fields.transmission,
    condition: fields.condition,
    price: fields.price,
    location: fields.location,
    description: fields.description || null,
  });
  return findById(id);
}

async function setStatus(id, status) {
  await vehiclesRef.doc(id).update({ status });
  return findById(id);
}

async function listAll() {
  const snap = await vehiclesRef.get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function countByStatus(status) {
  const snap = await vehiclesRef.where('status', '==', status).count().get();
  return snap.data().count;
}

module.exports = {
  create, findById, listActive, findSimilarActive, listBySeller, update, setStatus, listAll, countByStatus,
};
