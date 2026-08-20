const userModel = require('../models/userModel');

module.exports = async function attachUser(req, res, next) {
  if (req.session && req.session.userId) {
    const user = await userModel.findById(req.session.userId);
    if (user) {
      req.user = user;
    } else {
      req.session.userId = null;
    }
  }
  res.locals.currentUser = req.user || null;
  next();
};
