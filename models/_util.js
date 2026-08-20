// Shared helpers for every model — Firestore Timestamp -> native Date at the
// read boundary (so `new Date(doc.created_at)` in views keeps working
// unchanged), and client-side sort-by-createdAt since equality-filter-only
// Firestore queries in this app don't carry an orderBy (see plan: avoid
// speculative composite indexes at this app's scale).

function docToObject(doc) {
  if (!doc.exists) return null;
  const data = doc.data();
  return { id: doc.id, ...data, created_at: data.created_at ? data.created_at.toDate() : null };
}

function sortByCreatedAtDesc(rows) {
  return rows.sort((a, b) => (b.created_at?.getTime?.() || 0) - (a.created_at?.getTime?.() || 0));
}

module.exports = { docToObject, sortByCreatedAtDesc };
