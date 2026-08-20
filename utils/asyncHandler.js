// Express 4 doesn't forward rejected promises from async route handlers to
// error middleware — an unhandled rejection just hangs the request silently.
module.exports = function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
