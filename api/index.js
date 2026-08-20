// Vercel serverless entrypoint: wraps the same Express app used by server.js
// for local dev. Vercel auto-detects any file under api/ exporting a
// (req, res) => ... compatible handler, and an Express app satisfies that
// signature directly.
module.exports = require('../app');
