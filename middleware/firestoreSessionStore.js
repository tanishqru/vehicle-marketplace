const session = require('express-session');
const { db, Timestamp } = require('../db/firestore');

// Sessions keyed by sid directly as the doc ID — express-session's sid is
// already an opaque random string, a perfect Firestore key.
const sessionsRef = db.collection('sessions');

function expiryFor(sessionData) {
  const maxAge = sessionData.cookie && sessionData.cookie.maxAge;
  const millis = Date.now() + (typeof maxAge === 'number' ? maxAge : 1000 * 60 * 60 * 24);
  return Timestamp.fromMillis(millis);
}

class FirestoreSessionStore extends session.Store {
  async get(sid, callback) {
    try {
      const doc = await sessionsRef.doc(sid).get();
      if (!doc.exists) return callback(null, null);
      const { sess, expires_at } = doc.data();
      if (expires_at.toMillis() < Date.now()) return callback(null, null);
      callback(null, JSON.parse(sess));
    } catch (err) {
      callback(err);
    }
  }

  async set(sid, sessionData, callback) {
    try {
      await sessionsRef.doc(sid).set({
        sess: JSON.stringify(sessionData),
        expires_at: expiryFor(sessionData),
      });
      callback(null);
    } catch (err) {
      callback(err);
    }
  }

  async destroy(sid, callback) {
    try {
      await sessionsRef.doc(sid).delete();
      callback(null);
    } catch (err) {
      callback(err);
    }
  }

  async touch(sid, sessionData, callback) {
    try {
      await sessionsRef.doc(sid).set({ expires_at: expiryFor(sessionData) }, { merge: true });
      callback(null);
    } catch (err) {
      callback(err);
    }
  }
}

module.exports = FirestoreSessionStore;
