const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const sellerProfileModel = require('../models/sellerProfileModel');

const SALT_ROUNDS = 10;

async function registerBuyer({ name, email, password, phone }) {
  const passwordHash = bcrypt.hashSync(password, SALT_ROUNDS);
  return userModel.create({ role: 'buyer', name, email, passwordHash, phone });
}

async function registerSeller({ name, email, password, phone, dealerName, bio, location }) {
  const passwordHash = bcrypt.hashSync(password, SALT_ROUNDS);
  const user = await userModel.create({
    role: 'seller', name, email, passwordHash, phone, sellerStatus: 'pending',
  });
  await sellerProfileModel.create({ userId: user.id, dealerName, bio, location });
  return user;
}

async function login(email, password) {
  const user = await userModel.findByEmail(email);
  if (!user) return null;
  const ok = bcrypt.compareSync(password, user.password_hash);
  return ok ? user : null;
}

module.exports = { registerBuyer, registerSeller, login };
