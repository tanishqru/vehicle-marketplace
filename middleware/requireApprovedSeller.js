module.exports = function requireApprovedSeller(req, res, next) {
  if (!req.user || req.user.role !== 'seller') {
    req.session.flash = { type: 'error', message: 'You do not have access to that page.' };
    return res.redirect('/');
  }
  if (req.user.seller_status !== 'approved') {
    return res.redirect('/pending-approval');
  }
  next();
};
