const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');
const vehicleModel = require('./vehicleModel');
const userModel = require('./userModel');

const inquiriesRef = db.collection('inquiries');

async function create({ vehicleId, buyerId, message }) {
  // seller_id is denormalized from the vehicle — inquiries don't otherwise
  // carry it, and listBySeller() needs to filter by it directly.
  const [vehicle, buyer] = await Promise.all([
    vehicleModel.findById(vehicleId),
    userModel.findById(buyerId),
  ]);

  const docRef = await inquiriesRef.add({
    vehicle_id: vehicleId,
    buyer_id: buyerId,
    seller_id: vehicle.seller_id,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    buyer_name: buyer.name,
    buyer_email: buyer.email,
    message,
    status: 'new',
    created_at: FieldValue.serverTimestamp(),
  });
  return { id: docRef.id };
}

async function listBySeller(sellerId) {
  const snap = await inquiriesRef.where('seller_id', '==', sellerId).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function listByVehicle(vehicleId) {
  const snap = await inquiriesRef.where('vehicle_id', '==', vehicleId).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

module.exports = { create, listBySeller, listByVehicle };
