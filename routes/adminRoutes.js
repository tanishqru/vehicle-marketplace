const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const userModel = require('../models/userModel');
const vehicleModel = require('../models/vehicleModel');
const purchaseModel = require('../models/purchaseModel');
const upgradeLeadModel = require('../models/upgradeLeadModel');
const analyticsService = require('../services/analyticsService');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const adminOnly = [requireAuth, requireRole('admin')];

router.get('/admin/dashboard', ...adminOnly, asyncHandler(async (req, res) => {
  res.render('admin/dashboard', { title: 'Admin Dashboard', stats: await analyticsService.dashboardCounts() });
}));

router.get('/admin/sellers', ...adminOnly, asyncHandler(async (req, res) => {
  const sellers = await userModel.listByRole('seller');
  res.render('admin/sellers', { title: 'Seller approvals', sellers });
}));

router.post('/admin/sellers/:id/approve', ...adminOnly, asyncHandler(async (req, res) => {
  await userModel.setSellerStatus(req.params.id, 'approved');
  req.session.flash = { type: 'success', message: 'Seller approved.' };
  res.redirect('/admin/sellers');
}));

router.post('/admin/sellers/:id/reject', ...adminOnly, asyncHandler(async (req, res) => {
  await userModel.setSellerStatus(req.params.id, 'rejected');
  req.session.flash = { type: 'success', message: 'Seller rejected.' };
  res.redirect('/admin/sellers');
}));

router.get('/admin/users', ...adminOnly, asyncHandler(async (req, res) => {
  res.render('admin/users', { title: 'Users', users: await userModel.listAll() });
}));

router.get('/admin/listings', ...adminOnly, asyncHandler(async (req, res) => {
  res.render('admin/listings', { title: 'Listings', vehicles: await vehicleModel.listAll() });
}));

router.post('/admin/listings/:id/remove', ...adminOnly, asyncHandler(async (req, res) => {
  await vehicleModel.setStatus(req.params.id, 'removed');
  req.session.flash = { type: 'success', message: 'Listing removed.' };
  res.redirect('/admin/listings');
}));

router.get('/admin/transactions', ...adminOnly, asyncHandler(async (req, res) => {
  res.render('admin/transactions', { title: 'Transactions', purchases: await purchaseModel.listAll() });
}));

router.get('/admin/upgrade-leads', ...adminOnly, asyncHandler(async (req, res) => {
  res.render('admin/upgradeLeads', { title: 'Trade-up leads', leads: await upgradeLeadModel.listAll() });
}));

router.post('/admin/simulate/advance-month', ...adminOnly, asyncHandler(async (req, res) => {
  const { advanced, completed } = await purchaseModel.advanceSimulatedMonth();
  req.session.flash = {
    type: 'success',
    message: advanced === 0
      ? 'No active EMI purchases to advance.'
      : `Advanced ${advanced} active EMI purchase${advanced === 1 ? '' : 's'} by one month${completed ? ` (${completed} completed)` : ''}.`,
  };
  res.redirect('/admin/dashboard');
}));

module.exports = router;
