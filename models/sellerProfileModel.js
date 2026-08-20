const { db, FieldValue } = require('../db/firestore');

// Doc ID = the owning user's doc ID (strict 1:1) — no query needed at all.
const profilesRef = db.collection('seller_profiles');

async function create({ userId, dealerName, bio, location }) {
  await profilesRef.doc(userId).set({
    dealer_name: dealerName,
    bio: bio || null,
    location: location || null,
    created_at: FieldValue.serverTimestamp(),
  });
  return findByUserId(userId);
}

async function findByUserId(userId) {
  const doc = await profilesRef.doc(userId).get();
  if (!doc.exists) return null;
  const data = doc.data();
  return { ...data, user_id: doc.id, created_at: data.created_at ? data.created_at.toDate() : null };
}

async function update(userId, { dealerName, bio, location }) {
  await profilesRef.doc(userId).set(
    { dealer_name: dealerName, bio: bio || null, location: location || null },
    { merge: true }
  );
  return findByUserId(userId);
}

module.exports = { create, findByUserId, update };
