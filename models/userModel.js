const { db, FieldValue } = require('../db/firestore');
const { docToObject, sortByCreatedAtDesc } = require('./_util');

// Field names deliberately match the original SQLite column names
// (snake_case) rather than idiomatic Firestore camelCase, so every existing
// view/route/service that reads e.g. `user.seller_status` needs zero changes.
const usersRef = db.collection('users');

async function create({ role, name, email, passwordHash, phone, sellerStatus }) {
  const emailLower = email.toLowerCase();
  const docRef = usersRef.doc(emailLower);
  try {
    // .create() (not .set()) throws ALREADY_EXISTS atomically on a duplicate —
    // this is the uniqueness guarantee SQLite's `email UNIQUE` used to provide.
    await docRef.create({
      role,
      name,
      email: emailLower,
      password_hash: passwordHash,
      phone: phone || null,
      seller_status: sellerStatus || null,
      created_at: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    if (err.code === 6) {
      throw new Error('An account with that email already exists.');
    }
    throw err;
  }
  return findById(emailLower);
}

async function findByEmail(email) {
  return findById(email.toLowerCase());
}

async function findById(id) {
  const doc = await usersRef.doc(id).get();
  return docToObject(doc);
}

async function listAll() {
  const snap = await usersRef.get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function listByRole(role) {
  const snap = await usersRef.where('role', '==', role).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function listSellersByStatus(status) {
  const snap = await usersRef.where('role', '==', 'seller').where('seller_status', '==', status).get();
  return sortByCreatedAtDesc(snap.docs.map(docToObject));
}

async function setSellerStatus(id, status) {
  await usersRef.doc(id).update({ seller_status: status });
  return findById(id);
}

async function countByRole(role) {
  const snap = await usersRef.where('role', '==', role).count().get();
  return snap.data().count;
}

module.exports = {
  create,
  findByEmail,
  findById,
  listAll,
  listByRole,
  listSellersByStatus,
  setSellerStatus,
  countByRole,
};
