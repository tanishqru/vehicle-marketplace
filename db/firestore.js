const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');

if (!getApps().length) {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'autotrade-marketplace';

  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    // Production (Vercel): explicit service account, since Vercel isn't a
    // GCP environment with implicit credentials the way Cloud Functions is.
    const json = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8');
    initializeApp({ credential: cert(JSON.parse(json)), projectId });
  } else {
    // Local dev against the Firestore emulator (FIRESTORE_EMULATOR_HOST set):
    // no real credentials needed, the Admin SDK auto-detects the emulator.
    initializeApp({ projectId });
  }
}

const db = getFirestore();

module.exports = { db, FieldValue, Timestamp };
