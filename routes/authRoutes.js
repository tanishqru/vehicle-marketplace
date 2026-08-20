const express = require('express');
const authService = require('../services/authService');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/login', { title: 'Log in' });
});

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await authService.login(email, password);
  if (!user) {
    req.session.flash = { type: 'error', message: 'Incorrect email or password.' };
    return res.redirect('/login');
  }
  req.session.userId = user.id;
  if (user.role === 'seller' && user.seller_status !== 'approved') {
    return res.redirect('/pending-approval');
  }
  res.redirect(user.role === 'admin' ? '/admin/dashboard' : user.role === 'seller' ? '/seller/dashboard' : '/');
}));

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

router.get('/register/buyer', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/registerBuyer', { title: 'Sign up' });
});

router.post('/register/buyer', asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  try {
    const user = await authService.registerBuyer({ name, email, password, phone });
    req.session.userId = user.id;
    req.session.flash = { type: 'success', message: `Welcome, ${user.name}!` };
    res.redirect('/');
  } catch (err) {
    req.session.flash = { type: 'error', message: err.message };
    res.redirect('/register/buyer');
  }
}));

router.get('/register/seller', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/registerSeller', { title: 'Sell on AutoTrade' });
});

router.post('/register/seller', asyncHandler(async (req, res) => {
  const { name, email, password, phone, dealerName, bio, location } = req.body;
  try {
    const user = await authService.registerSeller({ name, email, password, phone, dealerName, bio, location });
    req.session.userId = user.id;
    req.session.flash = { type: 'success', message: 'Application submitted — awaiting approval.' };
    res.redirect('/pending-approval');
  } catch (err) {
    req.session.flash = { type: 'error', message: err.message };
    res.redirect('/register/seller');
  }
}));

router.get('/pending-approval', requireAuth, (req, res) => {
  if (req.user.role !== 'seller') return res.redirect('/');
  res.render('auth/pendingApproval', { title: 'Pending approval' });
});

module.exports = router;
