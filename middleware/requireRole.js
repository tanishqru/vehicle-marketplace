module.exports = function requireRole(role) {
  return function (req, res, next) {
    if (!req.user || req.user.role !== role) {
      req.session.flash = { type: 'error', message: 'You do not have access to that page.' };
      return res.redirect('/');
    }
    next();
  };
};
